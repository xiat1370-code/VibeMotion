import {useState,useRef,useEffect,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronRight,ClipboardPaste,FileCode2,FileUp,FolderOpen,GitBranch,Globe2,LibraryBig,Link2,LoaderCircle,MousePointer2,PencilLine,Plus,ShieldCheck} from 'lucide-react'
import {categories} from '../../packages/registry/search.mjs'
import {Dialog,Select,IconButton,CopyButton,errorText} from './shared'
import {RepoGallery,type Candidate} from './RepoGallery'
import {fromDrop,isSupported,type FileItem,type Incoming} from './Transfer'
import {Param} from './Inspector'
import {Picker,post,defaultParams,Sample,type Draft,type Selection,type Preview} from './Picker'
import {tagsOf,type Entry,type Source} from './collection'
import type {Field,LibraryData,Manifest,Notify,Params,ParamValue} from './types'

type Props={incoming?:Incoming;close:()=>void;synced:()=>Promise<void>;installed:(item:Entry,key?:string)=>Promise<void>;revision?:Entry;folders:string[];notify:Notify;library:LibraryData}
type Method='web'|'github'|'files'|'paste'
type Step='batch'|'start'|'picker'|'files'|'edit'|'review'|'reference'|'package'
type Repo={local?:boolean;slug:string;ref:string;sha:string;license:string;truncated:boolean;files:{name:string;size:number}[]}
type Session={stage:'picker'|'files'|'reference'|'package';id:string;source:Source;view?:Preview;repo?:Repo;licenseText:string;manifest?:Manifest;original?:Record<string,string>;mode?:string}
type Review={key:string;hash:string;source:Source;manifest:Manifest;files:Record<string,string>}
type BatchItem=Candidate&{plan?:Review&{licenseText:string};error?:string;done?:boolean}
type Data={name:string;id:string;version:string;category:string;tags:string;folder:string;notes:string}
type Mapping={label?:string;min?:number;max?:number;default?:ParamValue}
const methods=[['web','网页链接',Globe2],['github','GitHub 仓库',GitBranch],['files','本地文件',FolderOpen],['paste','粘贴代码',ClipboardPaste]] as const
const accept='html,htm,css,svg,js,mjs,zip,json,txt,md'.split(',').map(s=>'.'+s).join(',')
const format=(n:number)=>(n/1024).toFixed(1)+' KiB'
const versionOf=(revision:Entry|undefined,library:LibraryData)=>{
  if(!revision?.ref)return '1.0.0'
  const parts=revision.ref.split('@'),patch=Math.max(...library.presets.filter(m=>m.id===parts[0]).map(m=>+m.version.split('.')[2]))
  const [a,b]=parts[1].split('.')
  return a+'.'+b+'.'+(patch+1)
}
function initial(revision:Entry|undefined,library:LibraryData):Data{
  return {name:revision?.name||'',id:revision?.ref?.split('@')[0]||'',category:revision?.category||'ui',version:versionOf(revision,library),
    tags:revision?.tags.join('，')||'',folder:revision?.folder||'',notes:revision?.notes||''}
}
function FileList({files,chosen,choose,max=26}:{max?:number;files:{name:string;size:number}[];chosen:string[];choose:(names:string[])=>void}){
  const [filter,query]=useState('')
  const list=files.filter(f=>f.name.toLowerCase().includes(filter.toLowerCase()))
  return <div className="file-choices">
    <div className="inline-actions"><input className="text-input" placeholder="筛选文件名或路径" aria-label="筛选源码路径" value={filter} onChange={e=>query(e.target.value)}/>
      <button className="link" onClick={()=>choose([])}>清空</button>
      <button className="link" disabled={list.length>max} onClick={()=>choose(list.map(f=>f.name))}>全选</button></div>
    <div className="file-box">{list.map(({name,size})=><label key={name}>
      <input type="checkbox" aria-label={name} checked={chosen.includes(name)} disabled={!chosen.includes(name)&&chosen.length>=max}
        onChange={e=>choose(e.target.checked?[...chosen,name]:chosen.filter(n=>n!==name))}/>
      <span>{name}</span><small>{format(size)}</small></label>)}
      {!list.length&&<small>没有找到匹配文件。</small>}</div>
    <small>选中 {chosen.length} / {files.length} 个文件。单文件 512 KiB，建议只选相关页面与样式。</small>
  </div>
}
function SourcePanel({source,licenseText}:{source:Source;licenseText:string}){
  return <div className="source-note">
    <b><Link2/>{source.kind} · {source.license}</b><small>{source.label}</small>
    {source.warnings.map((v,i)=><small className="warning" key={i}>{v}</small>)}
    {licenseText?<details><summary>查看来源许可</summary><pre>{licenseText}</pre></details>:<small>未能自动确认许可。仅在有权使用、修改及导出时导入。</small>}
  </div>
}
function CodeFiles({files,notify}:{files:Record<string,string>;notify:Notify}){
  const [name,change]=useState('index.mjs')
  return <div className="code-files">
    <div className="inline-actions"><Select label="审阅文件" options={Object.fromEntries(Object.keys(files).map(k=>[k,k]))} value={name} onChange={change}/>
      <CopyButton label="复制文件" notify={notify} content={files[name]}/></div>
    <pre tabIndex={0}>{files[name]}</pre>
  </div>
}
function Details({data,update,folders,mode='edit'}:{data:Data;update:(data:Data)=>void;folders:string[];mode?:'edit'|'reference'|'package'}){
  const change=(k:keyof Data,v:string)=>update({...data,[k]:v})
  return <div className="meta-grid">
    <label>名称<input className="text-input" aria-label="导入名称" value={data.name} maxLength={50} onChange={e=>change('name',e.target.value)}/></label>
    <label>分类<Select label="导入分类" options={categories} value={data.category} disabled={mode==='package'} onChange={v=>update({...data,category:v,id:data.id?data.id.replace(/^[^.]+/,v):''})}/></label>
    <label>分组<input className="text-input" aria-label="导入分组" list="import-folders" placeholder="可选或新建" value={data.folder} maxLength={48} onChange={e=>change('folder',e.target.value)}/></label>
    <datalist id="import-folders">{folders.map(f=><option key={f}>{f}</option>)}</datalist>
    <label>标签<input className="text-input" aria-label="导入标签" placeholder="用逗号分隔" value={data.tags} onChange={e=>change('tags',e.target.value)}/></label>
    <label className="span-two">备注<textarea aria-label="导入备注" rows={2} maxLength={500} value={data.notes} placeholder="记下用途、出处和授权范围" onChange={e=>change('notes',e.target.value)}/></label>
    {mode==='edit'&&<details className="span-two" open={!!data.id||undefined}>
      <summary>组件 ID 与版本</summary>
      <div className="meta-grid">
        <label>组件 ID<input aria-label="导入组件 ID" className="text-input" maxLength={72} placeholder={data.category+'.自动生成'} value={data.id} onChange={e=>change('id',e.target.value)}/></label>
        <label>版本<input className="text-input" aria-label="导入版本" maxLength={17} value={data.version} onChange={e=>change('version',e.target.value)}/></label>
      </div>
      <small>留空将生成 ID。自定义 ID 可写成 {data.category}.my-motion，发布新版请沿用相同 ID。</small>
    </details>}
  </div>
}
function MappingPanel({draft,mapping,update}:{draft:Draft;mapping:Record<string,Mapping>;update:(m:Record<string,Mapping>)=>void}){
  const [tuning,edit]=useState('')
  function set(k:string,patch:Mapping){update({...mapping,[k]:{...mapping[k],...patch}})}
  function tune(key:string,field:Field,value:Mapping){
    return <div className="meta-grid map-editor">
      <label className="span-two">面板显示名<input aria-label={field.label+' 显示名'} className="text-input" value={value.label??field.label}
        maxLength={36} onChange={e=>set(key,{label:e.target.value})}/></label>
      {field.type==='number'&&(['min','max'] as const).map(k=><label key={k}>{k==='min'?'最小值':'最大值'}
        <input className="text-input" aria-label={field.label+(k==='min'?' 最小值':' 最大值')} type="number"
          defaultValue={value[k]??field[k]} min={field.min} max={field.max} step={field.step} onBlur={e=>set(key,{[k]:e.target.valueAsNumber})}/>
      </label>)}
      <button className="link" onClick={()=>{const next={...mapping};delete next[key];update(next);edit('')}}>还原这一项</button>
    </div>
  }
  return <div className="mapping-panel">
    <div className="inline-actions"><h3>调整默认参数</h3><span className="spacer"/><button className="link" onClick={()=>{update({});edit('')}}>还原全部</button></div>
    <small>点击铅笔修改参数名称和范围。入库后还能调参和添加关键帧。</small>
    {Object.entries(draft.fields).sort(([a],[b])=>Number(b.startsWith('text'))-Number(a.startsWith('text'))).map(([key,f])=>{
      const v=mapping[key]||{}
      return <div className="mapping-control" key={key}>
        <div className="map-row"><span title={v.label||f.label}>{v.label||f.label}</span>
          <Param field={f} value={v.default??f.default} update={value=>set(key,{default:value})}/>
          <IconButton label={'设置 '+f.label} aria-pressed={tuning===key} onClick={()=>edit(tuning===key?'':key)}><PencilLine/></IconButton>
        </div>{tuning===key&&tune(key,f,v)}
      </div>
    })}
  </div>
}
export function ImportDialog({incoming,close,synced,installed,folders,revision,library,notify}:Props){
  const [method,methodOf]=useState<Method>(incoming?.items?'files':/^https?:\/\/(?:www\.)?github\.com\//i.test(incoming?.url||'')?'github':'web'),[step,go]=useState<Step>('start'),[back,remember]=useState<Step>('start')
  const [url,address]=useState(incoming?.url||''),[local,allow]=useState(false),[scripts,execute]=useState(false)
  const [code,paste]=useState(''),[language,syntax]=useState('html'),[files,chooseFiles]=useState<FileItem[]>([]),[names,chooseNames]=useState<string[]>([])
  const [session,setSession]=useState<Session>(),[view,preview]=useState<Preview>(),[selection,select]=useState<Selection>()
  const [selected,choose]=useState<number[]>([]),[draft,setDraft]=useState<Draft>(),[plan,review]=useState<Review>(),[rights,acceptRights]=useState(false)
  const [mapping,map]=useState<Record<string,Mapping>>({}),[data,update]=useState<Data>(()=>initial(revision,library))
  const [busy,pend]=useState(''),[error,fail]=useState(''),[details,inspect]=useState(false),[compare,before]=useState(false)
  const [sourceInfo,info]=useState(false)
  const input=useRef<HTMLInputElement>(null),directory=useRef<HTMLInputElement>(null),current=useRef(''),alive=useRef(true)
  const sessionId=session?.id
  const [manual,switchMode]=useState(false),[reading,work]=useState(false),[group,groupOf]=useState<Candidate[]>([])
  const [batch,results]=useState<BatchItem[]>([]),[which,see]=useState(0),[progress,status]=useState(''),stop=useRef(false)
  const done=batch.filter(b=>b.done).length,ready=batch.filter(b=>b.plan&&!b.done).length
  const [direct,fromGallery]=useState(false)
  const dispose=()=>{
    const id=current.current
    current.current=''
    if(id)void post('close',id).catch(()=>{})
  }
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;dispose()}},[])
  useEffect(()=>{
    if(direct)return
    if(!sessionId||!selected.length||!selection){setDraft(undefined);return}
    let active=true
    setDraft(undefined)
    post<Draft>('draft',sessionId,{selected}).then(d=>{if(active)setDraft(d)}).catch(e=>{if(active)fail(errorText(e))})
    return()=>{active=false}
  },[sessionId,selection,selected,direct])
  const run=async(message:string,fn:()=>Promise<void>)=>{
    if(busy)return
    pend(message);fail('')
    try{await fn()}catch(e){if(alive.current)fail(errorText(e))}finally{if(alive.current)pend('')}
  }
  const switchStep=(s:Step)=>{fail('');go(s)}
  const reset=()=>{
    fromGallery(false);switchMode(false);work(false);groupOf([]);results([]);status('')
    dispose();select(undefined);preview(undefined);choose([]);setDraft(undefined);setSession(undefined);review(undefined)
    map({});acceptRights(false);inspect(false);before(false);update(initial(revision,library));switchStep('start')
  }
  function take(result:Session){
    setSession(result);preview(result.view);info(false)
    if(result.repo)chooseNames(result.repo.files.length===1?[result.repo.files[0].name]:[])
    if(result.manifest){
      const m=result.manifest
      update(d=>({...d,name:m.name.slice(0,50),category:m.category,id:m.id,version:m.version}))
    }else if(!revision)update(d=>({...d,name:(result.view?.title||'我的动效').slice(0,50)}))
    if(result.stage==='reference')remember('start')
    switchStep(result.stage)
  }
  const read=(list:FileList|FileItem[]|null)=>{
    if(!list?.length)return
    const selected=(Array.isArray(list)?list:Array.from(list).map(file=>({file,name:file.webkitRelativePath||file.name,size:file.size}))).filter(f=>isSupported(f.name))
    if(!selected.length){fail('没有可用的源码，请选择 HTML、CSS、JS、SVG 或组件包。');return}
    if(selected.length>800){fail('目录过大，请直接选择包含组件的子文件夹。');return}
    chooseFiles(selected);chooseNames(selected.length<=26||selected.every(f=>!/\.zip$/i.test(f.name))&&selected.reduce((a,f)=>a+f.size,0)<=2500*1024?selected.map(f=>f.name):[]);fail('')
  }
  useEffect(()=>{if(incoming?.items)read(incoming.items)},[incoming])
  const processFiles=async()=>{
    const list=files.filter(f=>names.includes(f.name))
    if(!list.length)throw Error('请选择要导入的文件')
    if(list.some(f=>/\.zip$/i.test(f.name))){
      if(list.length!==1||list[0].size>7.5*1024**2)throw Error('一次只能选一个 ZIP，最大 7.5 MiB')
      const zip=await new Promise<string>((ok,no)=>{
        const r=new FileReader()
        r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>no(Error('ZIP 读取失败'));r.readAsDataURL(list[0].file)
      })
      return {source:'zip',zip}
    }
    if(list.some(f=>f.size>512*1024)||list.reduce((a,f)=>a+f.size,0)>2500*1024)throw Error('请选择更少或更小的文件，总计不超过 2.4 MiB')
    const chosen=await Promise.all(list.map(async f=>({name:f.name,content:await f.file.text()})))
    return {source:'files',files:chosen}
  }
  const start=(type:Method|'demo'=method)=>void run(type==='github'?'正在读取公开仓库':'正在启动隔离预览',async()=>{
    dispose()
    const id=crypto.randomUUID()
    current.current=id
    const options=type==='files'?await processFiles():type==='paste'?{source:type,code,language}:
      type==='demo'?{source:type}:{source:type,url:url.trim(),local,scripts}
    if(current.current!==id||!alive.current)return
    const result=await post<Session>('open',id,options)
    if(current.current===id&&alive.current)take(result)
    else void post('close',id).catch(()=>{})
  })
  const selectGit=()=>void run('正在读取所选源码',async()=>{
    const result=await post<Session>('choose',current.current,{names})
    if(alive.current)take(result)
  })
  const adopt=(item:Candidate)=>void run('正在准备可编辑参数',async()=>{
    const value=await post<{source:Source;licenseText:string;selected:number[];draft:Draft;title:string}>('adopt',current.current,{key:item.key})
    if(!alive.current)return
    setSession(s=>s&&({...s,source:value.source,licenseText:value.licenseText}))
    fromGallery(true);map({});before(false);info(false);choose(value.selected);setDraft(value.draft)
    if(!revision)update(d=>({...d,name:value.title,category:'fx',id:''}))
    switchStep('edit')
  })
  const checkBatch=()=>void run('正在预检',async()=>{
    const id=current.current
    stop.current=false;status('');acceptRights(false);see(0)
    await post('clearBatch',id)
    const list:BatchItem[]=[]
    for(const item of group){
      if(!alive.current||stop.current)break
      status('预检 '+(list.length+1)+' / '+group.length+' · '+item.title)
      try{
        const plan=await post<Review&{licenseText:string}>('batchReview',id,{key:item.key,folder:data.folder})
        list.push({...item,plan})
      }catch(e){list.push({...item,error:errorText(e)})}
    }
    status('')
    if(alive.current&&list.length){results(list);switchStep('batch')}
  })
  const installBatch=()=>void run('正在验证并安装',async()=>{
    stop.current=false
    const list=[...batch]
    let n=0,added=0
    for(const [i,item] of list.entries()){
      if(stop.current||!alive.current)break
      if(!item.plan||item.done)continue
      status('安装 '+(++n)+' / '+ready+' · '+item.title)
      try{
        await post('confirmOne',current.current,{rights,hash:item.plan.hash,key:item.key})
        list[i]={...item,done:true,error:undefined};added++
      }catch(e){list[i]={...item,error:errorText(e)}}
      results([...list])
    }
    status('');acceptRights(false)
    groupOf(group.filter(c=>!list.some(b=>b.key===c.key&&b.done)))
    if(added)await synced()
  })
  const pickTarget=(target?:Selection)=>{
    select(target);map({});before(false)
    if(!target)return
    if(!revision){
      const name=(target.target.text||target.target.label||'网页组件').replace(/[<>]/g,'').slice(0,50)
      const category=target.target.label.startsWith('button')?'ui':target.target.text?'text':'fx'
      update(d=>({...d,id:'',name,category}))
    }
  }
  const options=()=>{
    if(!data.name.trim())throw Error('请填写组件名称')
    const fields=Object.fromEntries(Object.entries(mapping).map(([key,value])=>{
      const f=draft!.fields[key]
      if(value.label!==undefined&&!value.label.trim())throw Error('参数名称不能为空')
      if(f.type==='number'){
        const min=value.min??f.min!,max=value.max??f.max!,def=Number(value.default??f.default)
        if(!(min<max&&min>=f.min!&&max<=f.max!&&def>=min&&def<=max&&Math.abs((def-min)/f.step!-Math.round((def-min)/f.step!))<1e-5))
          throw Error('请检查「'+f.label+'」默认值、步长和范围')
      }
      return [key,value]
    }))
    const {id,...all}=data
    if(step==='reference')return {name:all.name,category:all.category,folder:all.folder,tags:tagsOf(all.tags),notes:all.notes}
    return {...all,id:id.trim()||undefined,tags:tagsOf(all.tags),fields}
  }
  const prepare=()=>void run('正在核对导入清单',async()=>{
    const plan=await post<Review>('review',current.current,{options:options(),selected})
    review(plan);acceptRights(false);inspect(false);remember(step);switchStep('review')
  })
  const saveRef=()=>void run('正在保存参考',async()=>{
    const result=await post<{item:Entry}>('reference',current.current,{options:options()})
    current.current='';await installed(result.item)
  })
  const submit=()=>void run('正在验证运动、参数和透明通道',async()=>{
    const {item,key}=await post<{item:Entry;key:string}>('confirm',current.current,{hash:plan?.hash,rights})
    current.current=''
    await installed(item,key)
  })
  const reference=()=>{remember(step);switchStep('reference')}
  const previous=()=>{
    if(step==='batch'){acceptRights(false);switchStep('files');return}
    if(step==='edit'){
      if(direct){fromGallery(false);setDraft(undefined);choose([]);switchStep('files')}
      else switchStep('picker')
      return
    }
    if(step==='review'||step==='reference'&&back!=='start'){switchStep(back);return}
    reset()
  }
  const jump=()=>switchStep('edit')
  const busyLocked=busy.startsWith('正在验证')||busy==='正在保存参考'
  const canLoad=method==='files'?names.length>0:method==='paste'?!!code.trim():!!url.trim()
  const values:Params=draft?{...defaultParams(draft),...Object.fromEntries(Object.entries(mapping).filter(([,f])=>f.default!=null).map(([k,f])=>[k,f.default!]))}:{}
  const detailsForm=(mode:'edit'|'reference'|'package')=><Details {...{data,update,folders,mode}}/>
  const note=session&&<SourcePanel source={session.source} licenseText={session.licenseText}/>
  const notes=session&&<details className="import-source" open={sourceInfo} onToggle={e=>info(e.currentTarget.open)}><summary>来源与使用许可</summary>{note}</details>
  const title=revision?'导入新版本':'导入组件'
  let content:ReactNode,action:ReactNode
  if(step==='start'){
    content=<div className="import-start">
      <nav className="import-methods">{methods.map(([k,name,I])=><button key={k} aria-pressed={method===k} disabled={!!busy} onClick={()=>{
        methodOf(k);fail('');address('');allow(false);execute(false)
      }}><I/>{name}</button>)}</nav>
      <section className="import-input">
        {method==='web'&&<>
          <h3>网页动效拾取器</h3>
          <p>打开页面，点选喜欢的元素，再挑出想保留的动效。</p>
          <div className="url-input"><Link2/><input aria-label="网页地址" type="url" autoFocus placeholder="https://example.com" value={url} onChange={e=>address(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&canLoad)start()}}/></div>
          <label className="check-line"><input type="checkbox" checked={scripts} onChange={e=>execute(e.target.checked)}/>在隔离浏览器中运行网页脚本</label>
          <small>默认只读取页面和样式。需要脚本才能显示的可信页面，可按需启用。使用独立临时会话，不带登录信息。</small>
          {/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(url.trim())&&<label className="check-line"><input type="checkbox" checked={local} onChange={e=>allow(e.target.checked)}/>这是我运行的本地网页，允许读取该端口的同源内容</label>}
          <button className="pick-demo" disabled={!!busy} onClick={()=>start('demo')}>
            <span className="demo-art" aria-hidden="true"><i/><i/><MousePointer2/></span>
            <span><b>先试用本地练习页</b><small>从 4 个示例里选一个，体验拾取和调参。</small></span><ChevronRight/>
          </button>
        </>}
        {method==='github'&&<>
          <h3>选择开源组件</h3><p>支持公开仓库、目录或文件链接。会自动读取可用源码，合并同名预览，按页展示动效。</p>
          <div className="url-input"><GitBranch/><input type="url" aria-label="GitHub 地址" autoFocus placeholder="https://github.com/owner/repo" value={url} onChange={e=>address(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&canLoad)start()}}/></div>
          <small>使用 GitHub 公开接口并固定到具体提交。不会安装依赖、执行仓库脚本或运行项目。请核对源码许可证。</small>
          <div className="notice"><FileCode2/>优先选择独立的 HTML、CSS、SVG、动画声明或 VibeMotion 六文件包。框架工程和插件可能需要手动适配。</div>
        </>}
        {method==='files'&&<>
          <h3>读取本地文件</h3>
          <p>支持 HTML、CSS、SVG、JS、组件目录和 ZIP。只读取你勾选的文件。</p>
          <input ref={input} type="file" multiple accept={accept} aria-label="本地组件文件" hidden onChange={e=>{read(e.target.files);e.target.value=''}}/>
          <input ref={directory} type="file" multiple {...{webkitdirectory:''}} hidden aria-label="本地组件目录" onChange={e=>{read(e.target.files);e.target.value=''}}/>
          <div className="drop-sources" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();fromDrop(e.dataTransfer).then(v=>read(v.items||[])).catch(e=>fail(errorText(e)))}}>
            <button className="muted-button" onClick={()=>input.current?.click()}><FileUp/>选择文件</button>
            <button className="muted-button" onClick={()=>directory.current?.click()}><FolderOpen/>选择文件夹</button>
            {!files.length&&<small>也可以拖放源码或 ZIP 到这里</small>}
          </div>
          {!!files.length&&<FileList files={files} chosen={names} choose={chooseNames} max={800}/>}
          <small>ZIP 最多 7.5 MiB。组件包包含 manifest.json、index.mjs、example.json、test.json、README.md 和 LICENSE.txt。</small>
        </>}
        {method==='paste'&&<>
          <div className="inline-actions"><h3>粘贴动效代码</h3><span className="spacer"/><Select label="代码类型" value={language} options={{html:'HTML + CSS',css:'CSS',js:'JavaScript',svg:'SVG'}} onChange={syntax}/></div>
          <textarea className="code-paste" aria-label="动效源码" value={code} onChange={e=>paste(e.target.value)} spellCheck={false} placeholder="在这里粘贴一段独立动效代码…" rows={9}/>
          <small>只解析样式、基础矢量图形、Web Animations 与 GSAP 的常量参数。原始脚本、外链、事件处理器不会执行。</small>
        </>}
      </section>
    </div>
    action=<button className="primary" disabled={!canLoad||!!busy} onClick={()=>start()}>{method==='web'?'打开网页':method==='github'?'读取仓库':'解析并预览'}<ArrowRight/></button>
  }else if(step==='files'&&session?.repo){
    const {repo}=session
    content=<div className="import-repo">
      <header className="gallery-heading">
        <div><h3>{repo.slug}</h3><small>{repo.local?'本地文件':'分支 '+repo.ref} · {repo.sha.slice(0,12)} · 许可 {repo.license}</small></div>
        <div className="gallery-mode">
          <button aria-pressed={!manual} disabled={!!busy} onClick={()=>switchMode(false)}>动效预览</button>
          <button aria-pressed={manual} disabled={!!busy||reading} onClick={()=>switchMode(true)}>源码文件</button>
        </div>
      </header>
      {repo.truncated&&<small className="warning">仓库较大，仅展示部分条目。可回退后选择更具体的子目录。</small>}
      <RepoGallery id={session.id} manual={manual} label={repo.files.length+' 个文件'} chosen={group} select={groupOf} edit={adopt} working={work} revision={!!revision}>
        <FileList files={repo.files} chosen={names} choose={chooseNames}/>
      </RepoGallery>
    </div>
    action=manual?<button className="primary" disabled={!names.length||!!busy||reading} onClick={selectGit}>读取所选 {names.length} 项<ArrowRight/></button>:
      revision?<small>点击编辑，作为当前组件的新版本。</small>:<>
        <small>点击画面播放，编辑单项或勾选批量导入（最多 12 项）</small>
        <button className="primary" disabled={!group.length||!!busy||reading} onClick={checkBatch}>检查所选 {group.length} 项<ArrowRight/></button></>
  }else if(step==='batch'&&batch.length){
    const currentItem=batch[which],reviewed=currentItem.plan
    content=<div className="import-review">
      <section className="batch-list">
        <h3>批量导入 · 已加入 {done} / {batch.length} 项</h3>
        <small>逐项核对来源和转换后的源码。未通过预检的项目会跳过。</small>
        {batch.map((b,i)=><button key={b.key} aria-pressed={i===which} onClick={()=>see(i)}>
          <strong>{b.title}</strong><small className={b.error?'warning':''}>{b.done?'已加入个人库':b.error||'预检通过'}</small>
        </button>)}
        {ready>0&&<label className="check-line rights"><input type="checkbox" aria-label="确认批量使用授权" checked={rights} onChange={e=>acceptRights(e.target.checked)}/>
          我已逐项核对来源、许可与待导入内容，拥有使用及修改权限，同意验证并安装选中的版本。</label>}
      </section>
      <section className="review-info">
        <h3>{currentItem.title}</h3>
        {currentItem.error&&<p className="warning">{currentItem.error}</p>}
        {reviewed&&<>
          <SourcePanel source={reviewed.source} licenseText={reviewed.licenseText}/>
          <small>SHA-256 · {reviewed.hash}</small>
          <CodeFiles key={reviewed.hash} files={reviewed.files} notify={notify}/>
        </>}
      </section>
    </div>
    action=<>{!!done&&<button className="muted-button" disabled={!!busy} onClick={close}>完成</button>}
      {ready>0&&<button className="primary" disabled={!rights||!!busy} onClick={installBatch}><Plus/>验证并加入 {ready} 项</button>}</>
  }else if(step==='picker'&&view&&session){
    content=<Picker id={session.id} source={session.source} {...{view,selection,selected,draft}} setView={next=>{
        preview(next)
        if(next.address&&next.address!==session.source.label)
          setSession({...session,source:{...session.source,label:next.address,signature:next.fingerprint||session.source.signature}})
      }} select={pickTarget}
      choose={v=>{choose(v);map({});fail('')}} onError={fail} expand={jump}/>
    action=<><button className="muted-button" onClick={reference}>仅存参考</button>
      <button className="primary" disabled={!draft||!selection||!selected.length} onClick={jump}>编辑所选 {selected.length||''} 项<ArrowRight/></button></>
  }else if(step==='edit'&&session&&draft){
    content=<div className="import-edit">
      <section className="draft-preview">
        <div className="inline-actions"><h3>组件预览</h3><span className="spacer"/>
          <button className="compare-button" aria-pressed={compare} onClick={()=>before(!compare)}>{compare?'返回修改后':'对比原参数'}</button>
        </div>
        <Sample draft={draft} large values={compare?defaultParams(draft):values}/>
        <small>{draft.model.effects.map(e=>e.name).join(' + ')} · {draft.model.seconds}s · 透明画布</small>
        {detailsForm('edit')}{notes}
      </section>
      <MappingPanel draft={draft} mapping={mapping} update={map}/>
    </div>
    action=<button className="primary" onClick={prepare} disabled={!data.name.trim()||!!busy}>检查入库内容<ArrowRight/></button>
  }else if(step==='package'&&session?.manifest){
    content=<div className="import-review">
      <section><h3>{session.manifest.name} · {session.manifest.version}</h3><p>{session.manifest.description}</p>
        <div className="notice"><ShieldCheck/>{session.mode==='vector'?'绘制模板已匹配。':'已转换为受限的画布绘图指令。'}原始模块不会直接加载到工作台。确认后才会在独立环境中测试。</div>
        {detailsForm('package')}{note}<small>原包 SHA-256 · {session.source.signature}</small>
      </section>
      {session.original&&<CodeFiles files={session.original} notify={notify}/>}
    </div>
    action=<><button className="muted-button" onClick={reference}>仅存参考</button><button className="primary" onClick={prepare} disabled={!!busy}>检查入库内容<ArrowRight/></button></>
  }else if(step==='reference'&&session){
    content=<section className="reference-save">
      <h3>保存为动效参考</h3>
      <p>保留链接、元素名称、说明和许可信息。参考条目不能直接预览、调参或导出。</p>
      {note}
      {selection&&<small>{selection.target.label} · {selection.warnings.join(' ')}</small>}
      {detailsForm('reference')}
    </section>
    action=<button className="primary" disabled={!!busy||!data.name.trim()} onClick={saveRef}><LibraryBig/>保存参考</button>
  }else if(step==='review'&&plan&&session){
    content=<div className="import-review">
      <section className="review-info"><h3>{plan.manifest.name}</h3><code>{plan.key}</code>
        <div className="checks-row"><span><Check/> {Object.keys(plan.manifest.parameterSchema).length} 个参数</span>
          <span><Check/> {plan.manifest.supportsAlpha?'支持透明':'不含透明'}</span>
          <span><Check/> {plan.manifest.supportsOfflineRender?'离线渲染':'仅网页'}</span></div>
        <small>{draft?'预检通过，已验证可见运动、参数变化和同帧重现。':'确认后将验证可见运动、参数变化和同帧重现。'}</small>
        <SourcePanel source={plan.source} licenseText={session.licenseText}/>
        <small>安装包 SHA-256 · {plan.hash}</small>
        <label className="check-line rights"><input type="checkbox" aria-label="确认使用授权" checked={rights} onChange={e=>acceptRights(e.target.checked)}/>
          我已核对来源、许可及待导入内容，拥有使用和修改权限，同意验证并安装本版本。</label>
      </section>
      <section className="review-preview">
        {draft&&<div className="inline-actions"><button className="link" aria-pressed={!details} onClick={()=>inspect(false)}>预览</button>
          <button className="link" aria-pressed={details} onClick={()=>inspect(true)}>查看生成源码</button></div>}
        {!details&&draft?<Sample draft={draft} values={values} large/>:<CodeFiles files={plan.files} notify={notify}/>}
      </section>
    </div>
    action=<button className="primary" disabled={!rights||!!busy} onClick={submit}><Plus/>验证并加入个人库</button>
  }
  return <Dialog title={title} close={()=>{if(!busyLocked)close()}} wide>
    <div className={'import-shell step-'+step} aria-busy={!!busy}>
      {content}
      {busy&&<div role="status" className="import-loading"><LoaderCircle className="turn"/><b>{progress||busy}…</b>{progress&&<button className="link" onClick={()=>{stop.current=true;status('当前项完成后停止')}}>停止后续任务</button>}<small>{busyLocked?'验证完成前请保持窗口打开':'可以关闭窗口取消本次读取'}</small></div>}
    </div>
    {error&&<div className="lib-status" role="alert">{error}</div>}
    <footer className="import-footer">
      {step!=='start'?<button className="link" disabled={!!busy} onClick={previous}><ArrowLeft/>上一步</button>:<small><ShieldCheck/>本地处理 · 隔离预览</small>}
      <span className="spacer"/>{action}
    </footer>
  </Dialog>
}
