import {useEffect,useRef,useState} from 'react'
import {Download,PackageOpen,ArrowDownToLine,TriangleAlert,LoaderCircle} from 'lucide-react'
import {Dialog,errorText,fmtSize} from './shared'
import {collection} from './collection'
import type {Scene,Notify} from './types'

export type FileItem={name:string;size:number;file:File}
export type Incoming={items?:FileItem[];url?:string}
export const isSupported=(n:string)=>!/(^|\/)(node_modules|\.git|\.env|\.cache|\.[^/]+)(\/|$)/i.test(n)&&/(?:\.(css|html?|m?js|svg|zip)|(?:^|\/)(?:LICENSE(?:\.\w+)?|COPYING|README\.md|manifest\.json|example\.json|test\.json|package\.json))$/i.test(n)
export async function fromDrop(dt:DataTransfer):Promise<Incoming>{
  const files=Array.from(dt.files),entries=Array.from(dt.items).map(t=>t.webkitGetAsEntry()).filter((t):t is FileSystemEntry=>!!t)
  const url=(dt.getData('text/uri-list').split(/[\r\n]+/).find(line=>line&&!line.startsWith('#'))||dt.getData('text/plain')).trim()
  if(!files.length&&!entries.length){
    if(!/^https?:\/\/[^\s]+$/i.test(url)||url.length>2048)throw Error('请拖入网页或 GitHub 链接')
    return {url}
  }
  const items:FileItem[]=[]
  if(entries.some(f=>f.isDirectory)){
    let count=0
    const read=async(e:FileSystemEntry,prefix:string,level:number)=>{
      if(++count>3500||level>20||items.length>800)throw Error('文件夹过大，请直接拖入动效子目录')
      if(e.name.startsWith('.')||e.name==='node_modules')return
      const name=prefix+e.name
      if(e.isFile&&isSupported(name)){
        const file=await new Promise<File>((ok,no)=>(e as FileSystemFileEntry).file(ok,no))
        items.push({name,size:file.size,file})
      }
      if(e.isDirectory){
        const reader=(e as FileSystemDirectoryEntry).createReader()
        for(;;){
          const batch=await new Promise<FileSystemEntry[]>((ok,no)=>reader.readEntries(ok,no))
          if(!batch.length)break
          for(const child of batch)await read(child,name+'/',level+1)
        }
      }
    }
    for(const entry of entries)await read(entry,'',1)
  }else for(const file of files)items.push({file,name:file.webkitRelativePath||file.name,size:file.size})
  if(!items.length)throw Error('没有可读取的文件，请拖入组件源码或项目包')
  return {items}
}
type DropProps={enabled:boolean;accept:(v:Incoming)=>void;notify:Notify}
export function DropZone({enabled,accept,notify}:DropProps){
  const [visible,show]=useState(false),handler=useRef(accept)
  handler.current=accept
  useEffect(()=>{
    let timer=0,alive=true
    const stop=()=>{clearTimeout(timer);show(false)}
    const match=(e:DragEvent)=>e.dataTransfer&&['Files','text/uri-list','text/plain'].some(k=>e.dataTransfer!.types.includes(k))&&
      !e.dataTransfer.types.includes('application/vibemotion-internal')
    let internal=false
    const local=()=>{internal=true},end=()=>{internal=false;stop()}
    const over=(e:DragEvent)=>{
      if(!match(e)||internal)return
      if(!enabled){if(e.dataTransfer?.types.includes('Files'))e.preventDefault();return}
      if((e.target as HTMLElement)?.closest('textarea,input,[contenteditable=true]')&&!e.dataTransfer?.types.includes('Files'))return
      e.preventDefault();clearTimeout(timer);show(true);timer=window.setTimeout(stop,250)
    }
    const drop=(e:DragEvent)=>{
      stop()
      if(!match(e)||internal||!e.dataTransfer)return
      if(!enabled||e.defaultPrevented){if(e.dataTransfer.types.includes('Files'))e.preventDefault();return}
      if((e.target as HTMLElement)?.closest('textarea,input,[contenteditable=true]')&&!e.dataTransfer.types.includes('Files'))return
      e.preventDefault()
      fromDrop(e.dataTransfer).then(v=>{if(alive)handler.current(v)}).catch(e=>notify(errorText(e),true))
    }
    window.addEventListener('dragstart',local);window.addEventListener('dragend',end)
    window.addEventListener('dragover',over);window.addEventListener('drop',drop)
    return()=>{alive=false;clearTimeout(timer);window.removeEventListener('dragstart',local);window.removeEventListener('dragend',end)
      window.removeEventListener('dragover',over);window.removeEventListener('drop',drop)}
  },[enabled,notify])
  return visible&&enabled?<aside className="studio-drop" role="status"><ArrowDownToLine/><b>松开以检查内容</b>
    <span>网页链接、组件源码、ZIP、图片、GLB 或 VibeMotion 项目包</span></aside>:null
}

type Package={format:'VibeMotion.Project';project:Scene;versions:Record<string,string>;packages:{ref:string;hash:string;files:Record<string,string>}[]}
type Plan={signature:string;name:string;layers:number;versions:string[];install:string[]}
type Props={scene:Scene;file?:File;close:()=>void;opened:(p:Scene)=>Promise<void>;notify:Notify}
export function Transfer({scene,file,close,opened,notify}:Props){
  const [data,setData]=useState<Package>(),[plan,review]=useState<Plan>(),[err,fail]=useState('')
  const [approved,allow]=useState(false),[busy,setBusy]=useState(false),[ready,confirm]=useState<Scene>()
  useEffect(()=>{
    let live=true
    async function prepare(){
      if(file&&file.size>64*1024**2)throw Error('项目包超过 64 MiB')
      const bundle:Package=file?JSON.parse(await file.text()):await collection('share',{project:scene})
      if(file){
        const plan=await collection<Plan>('openShare',{data:bundle})
        if(live)review(plan)
      }
      if(live)setData(bundle)
    }
    prepare().catch(e=>{if(live)fail(errorText(e))})
    return()=>{live=false}
  },[scene,file])
  const run=async()=>{
    if(!data||busy)return
    fail('');setBusy(true)
    try{
      if(file&&plan){
        const p=ready||(await collection<{project:Scene}>('openShare',{data,approve:plan.signature})).project
        confirm(p);await opened(p)
      }else{
        const a=document.createElement('a')
        const b=new Blob([JSON.stringify(data)],{type:'application/octet-stream'})
        a.href=URL.createObjectURL(b)
        a.download=(data.project.name.replace(/[<>:"/\\|?*]/g,'_').slice(0,70)||'VibeMotion')+'.vibemotion'
        a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
        close();notify('已发起项目包下载，请在下载位置查看')
      }
    }catch(e){fail(errorText(e))}finally{setBusy(false)}
  }
  const assets=data?Object.values(data.project.assets).map(a=>a.name):[]
  const hidden=data?.project.layers.filter(l=>!l.visible).length||0
  const check=!!data&&(data.packages.length>0||assets.length>0)
  return <Dialog title={file?'打开分享项目':'分享当前项目'} close={()=>{if(!busy)close()}} wide>
    <section className="dialog-body transfer-info">
      {data?<><h3><PackageOpen/>{data.project.name}</h3>
        <p>{data.project.layers.length} 个图层{hidden?'（含 '+hidden+' 个隐藏图层）':''} · {data.project.timeline.duration} 秒 · {fmtSize(new Blob([JSON.stringify(data)]).size)}</p>
        <p>{file?'确认后将另存为新项目，原有项目不受影响。':'保存成一个 .vibemotion 文件。对方可以直接拖进工作台。只包含当前画布和所需组件，不含其他项目、收藏或编辑历史。'}</p>
        {hidden>0&&<p className="warning"><TriangleAlert/>隐藏图层的参数和文字也会保留，分享前请检查。</p>}
        <details><summary>组件版本 · {Object.keys(data.versions).length} 个</summary>
          {Object.keys(data.versions).map(k=><p key={k}><code>{k}</code>{plan?.install.includes(k)?' · 待安装':''}</p>)}</details>
        {!!assets.length&&<p>内含素材　{assets.join('、')}</p>}
        {data.packages.map(p=><details key={p.ref}><summary>{p.ref} · 查看许可及绘制源码</summary>
          <pre tabIndex={0}>{p.files['LICENSE.txt']}</pre><pre tabIndex={0}>{p.files['index.mjs']}</pre></details>)}
        {check&&<label className="check-line"><input type="checkbox" aria-label="确认项目授权" checked={approved} onChange={e=>allow(e.target.checked)}/>
          {file?'我已核对内容和许可，同意验证并安装项目所需的组件。':'我已检查素材及组件的使用许可，确认有权分享这些内容。'}</label>}
      </>:!err&&<p role="status">正在检查项目与所需组件…</p>}
      {err&&<p className="error" role="alert">{err}</p>}
    </section>
    <footer><button className="muted-button" disabled={busy} onClick={close}>取消</button>
      <button className="primary" disabled={busy||!data||check&&!approved} onClick={run}>
        {busy?<LoaderCircle className="turn"/>:file?<PackageOpen/>:<Download/>}{file?'另存并打开':'下载项目包'}</button>
    </footer>
  </Dialog>
}
