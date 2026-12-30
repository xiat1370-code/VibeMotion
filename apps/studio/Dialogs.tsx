import {useState,useEffect,useRef} from 'react'
import guide from '../../windows/guide.html?raw'
import {isMac,showKeys} from './platform'
import {
  Clapperboard,Film,Image as ImageIcon,FolderOpen,Upload,Download,Plus,Layers,Bookmark,RotateCcw,X,Check,
  CircleAlert,FileJson,CalendarClock,PackageOpen,BookOpen
} from 'lucide-react'
import {workspace,storeProject} from './useDocument'
import type {LibraryData,Manifest,Job,Notify,Scene,Saved,Layer,Target,Draft,Opened} from './types'
import {api,fmtSize,FieldRow,ColorField,NumberField,Select,IconButton,Dialog,errorText,Thumb,
  refKey,download,jobActive,reveal,CopyButton,Toggle} from './shared'
import type {Personal} from './collection'
import {retime} from './animation'
import {estimate,resizeDuration} from '../../packages/renderer/project.mjs'
import {periodOf} from '../../packages/renderer/motion.mjs'
import {triggerLabels} from '../../packages/registry/search.mjs'

const frames=Object.fromEntries([24,25,30,50,60].map(v=>[v,v+' fps']))
const jobLabels:Record<string,string>={queued:'等待中',preparing:'载入组件',rendering:'逐帧渲染',encoding:'完成编码',verifying:'解码校验',
  completed:'已完成',cancelled:'已取消',failed:'失败',cancelling:'正在取消'}
type Basic={scene:Scene;notify:Notify;close:()=>void}
function Dimensions({w,h,onSize}:{w:number;h:number;onSize:(w:number,h:number)=>void}){
  const vert=h>w,square=h===w
  const dims=[['高清 720p',1280,720],['全高清 1080p',1920,1080],['DCI 2K',2048,1080],['QHD 1440p',2560,1440],['超高清 4K',3840,2160]] as const
  const choices:Record<string,string>={}
  for(const [title,x,y] of dims) {
    const key=(vert||square?y:x)+'x'+(vert?x:y)
    choices[key]=(square?y+' 画布':title)+' · '+key.replace('x',' × ')
  }
  const [custom,setCustom]=useState(!choices[w+'x'+h])
  return <>
    <FieldRow title="分辨率">
      <Select label="分辨率" options={{...choices,custom:'自定义尺寸'}} value={custom?'custom':w+'x'+h}
        onChange={v=>{setCustom(v==='custom');if(v!=='custom'){const [a,b]=v.split('x').map(Number);onSize(a,b)}}}/>
    </FieldRow>
    {custom&&<FieldRow title="宽 × 高"><div className="dimension-pair">
      <NumberField label="画布宽度" value={w} min={64} max={4096} onChange={a=>onSize(a,h)}/>×
      <NumberField label="画布高度" value={h} min={64} max={4096} onChange={b=>onSize(w,b)}/>
    </div></FieldRow>}
  </>
}
export function CanvasDialog({scene,close,apply}:Basic&{apply:(p:Scene)=>void}){
  const [{width,height},setSize]=useState(scene.canvasSize)
  const [{duration,fps},setTime]=useState(scene.timeline)
  const [method,methodOf]=useState('loop')
  const old=scene.timeline.duration
  const affected=scene.layers.filter(l=>!l.locked&&l.end>=old-1e-6&&l.end<duration)
  const track=affected.at(-1)
  const valid=width*height<=4096*2304&&!(method==='stretch'&&scene.layers.some(l=>l.end*duration/old>300.00001))
  return <Dialog title="画布与时间" close={close}><div className="dialog-body">
    <Dimensions w={width} h={height} onSize={(width,height)=>setSize({width,height})}/>
    <FieldRow title="时长"><NumberField label="方案时长" value={duration} min={.1} max={300} step={.01} unit="s" onChange={duration=>setTime({duration,fps})}/></FieldRow>
    <FieldRow title="帧率"><Select label="方案帧率" value={String(fps)} options={frames} onChange={v=>setTime({duration,fps:+v})}/></FieldRow>
    <FieldRow title="调整方式"><Select label="时长调整方式" value={method} onChange={methodOf}
      options={{loop:'原速循环',hold:'原速播放后定格',pingpong:'原速往返',trim:'只改画布时长',stretch:'等比变速'}}/></FieldRow>
    <div className="time-demo">
      <b>{old} s → {duration} s</b>
      <span>{method==='stretch'?'全部图层和关键帧等比缩放，速度变为 '+ +(old/duration).toFixed(3)+' 倍。':
        duration<old?'截短可见时间，保留后面的片段与关键帧。重新延长即可找回。':
        method==='trim'||!track?'图层起止时间和速度不变。超出片段的区域留空。':
        affected.length+' 个未锁定的末尾图层将延长。'+(method==='hold'?'动作结束后停在最后一帧。':
        '选中范围最上层每次 '+ +periodOf(track).toFixed(3)+' 秒，共 '+ +((duration-track.start)/periodOf(track)).toFixed(2)+(method==='loop'?' 轮。':' 段，方向交替。'))}</span>
    </div>
    {!valid&&<small className="error" role="alert">{width*height>4096*2304?'画布面积不能超过 4096 × 2304 像素。':'有图层将超过 300 秒，请缩短时长或选择原速。'}</small>}
  </div><footer><button className="muted-button" onClick={close}>取消</button>
    <button className="primary" disabled={!valid} onClick={()=>{const next=resizeDuration(scene,duration,method) as Scene;apply({...next,canvasSize:{width,height},timeline:{...next.timeline,fps}});close()}}>应用设置</button></footer></Dialog>
}
const formats=[
  {id:'prores4444',icon:Film,name:'ProRes 4444',detail:'MOV · 带 Alpha'},
  {id:'png',icon:ImageIcon,name:'PNG 序列',detail:'逐帧 RGBA'},
  {id:'mp4',icon:Clapperboard,name:'H.264',detail:'MP4 · 无 Alpha'}
]
export function ExportDialog({scene,layer,solo,library,close,submitted}:Basic&{library:LibraryData;layer:Layer;solo:boolean;submitted:(job:Job)=>void}){
  const [one,single]=useState(solo),[inside,limit]=useState(false)
  const range=inside?scene.timeline.workArea:undefined
  const [settings,change]=useState({...scene.canvasSize,duration:scene.timeline.duration,durationMode:'loop',fps:scene.timeline.fps,loops:1,format:'prores4444',cpu:false,backgroundColor:scene.backgroundColor})
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const update=(partial:Partial<typeof settings>)=>{change({...settings,...partial});setError('')}
  const {format,width,height,fps,loops,backgroundColor,cpu}=settings
  const duration=range?range[1]-range[0]:settings.duration
  const cost=estimate({...settings,duration})
  const transparent=format!=='mp4'
  const notices=scene.layers.filter(l=>(one?l.uid===layer.uid:l.visible)&&l.start<(range?.[1]??duration)&&l.end>(range?.[0]??0)&&(l.opacity>0||l.tracks?.opacity?.some(k=>Number(k.value)>0))).map(l=>library.presets.find(m=>refKey(m)===refKey(l))!)
  const blocked=duration<.1-1e-8?'请将工作区延长到至少 0.1 秒':width*height>4096*2304?'分辨率超过 4096 × 2304 像素预算':
    !transparent&&(width%2||height%2)?'MP4 的宽和高都需要偶数':cost.totalFrames>36000?'请将总帧数降到 36000 以内':
    cpu&&notices.some(m=>m.renderer!=='canvas2d')?'当前可见图层需要 WebGL 2，请关闭 CPU 兼容模式':
    notices.some(m=>!m.supportsOfflineRender)?'部分可见图层不支持离线输出':
    transparent&&notices.some(m=>!m.supportsAlpha)?'部分可见图层不支持透明输出':
    cost.disk+256*1024**2>library.diskFree?'磁盘空间不足':notices.length===0?'请先显示至少一个图层':''
  const submit=async()=>{
    setBusy(true);setError('')
    try{submitted(await api<Job>('jobs',{project:scene,settings:{...settings,duration:Math.max(.1,duration),layerUid:one?layer.uid:undefined,range}}))}
    catch(e){setError(errorText(e));setBusy(false)}
  }
  return <Dialog title="导出动效" close={close}>
    <div className="dialog-body export-fields">
      <div className="formats">{formats.map(({id,name,icon:I,detail})=>
        <button key={id} className="format" aria-pressed={format===id} onClick={()=>update({format:id})}><I/><b>{name}</b><small>{detail}</small></button>)}</div>
      <FieldRow title="图层范围"><Select label="导出图层" value={one?'one':'all'} onChange={v=>single(v==='one')} options={{all:'全部可见层',one:'仅选中层 · '+(layer.name||library.presets.find(p=>refKey(p)===refKey(layer))?.name)}}/></FieldRow>
      {scene.timeline.workArea&&<FieldRow title="时间范围"><Select label="导出时间范围" value={inside?'range':'all'} onChange={v=>limit(v==='range')} options={{all:'完整时间线',range:'仅工作区 · '+scene.timeline.workArea.map(t=>+t.toFixed(3)).join(' – ')+' s'}}/></FieldRow>}
      <FieldRow title="背景">
        {transparent?<span className="transparency"><i className="swatch board"/>透明 · Straight Alpha</span>:scene.backgroundMode==='image'?
          <span className="transparency">已导入的背景图</span>:<ColorField label="导出背景" value={backgroundColor} onChange={v=>update({backgroundColor:v})}/>}
      </FieldRow>
      {transparent&&scene.backgroundMode!=='transparent'&&<small>透明导出会移除背景。要保留当前底图，请选 H.264。</small>}
      {notices.some(m=>m.requiresBackdrop)&&<div className="notice">{
        transparent?'液态玻璃只保留边缘、高光、纹理和已有下层的折射。透明素材无法预先折射未来底片。':'折射将以导入的背景和下层画面为准。纯色底图缺少可见的折射细节。'}</div>}
      <Dimensions w={width} h={height} onSize={(width,height)=>update({width,height})}/>
      <FieldRow title="帧率"><Select label="导出帧率" value={String(fps)} options={frames} onChange={v=>update({fps:+v})}/></FieldRow>
      {range?<small>从第 {+range[0].toFixed(3)} 秒开始取帧，每轮 {+duration.toFixed(3)} 秒，保持原速。</small>:
      <FieldRow title="每轮时长"><NumberField label="导出时长" value={duration} min={.1} max={300} step={.01} unit="s" onChange={v=>update({duration:v})}/></FieldRow>}
      {!range&&duration!==scene.timeline.duration&&<FieldRow title="时长调整"><Select label="导出时长调整" value={settings.durationMode} onChange={durationMode=>update({durationMode})}
        options={{loop:duration>scene.timeline.duration?'原速循环':'原速截短',hold:'原速定格',pingpong:'原速往返',trim:'只改输出长度',stretch:'等比变速'}}/></FieldRow>}
      <FieldRow title="循环次数"><NumberField label="循环次数" value={loops} min={1} max={100} unit="次" onChange={v=>update({loops:v})}/></FieldRow>
      <FieldRow title="CPU 兼容模式"><Toggle label="CPU 兼容模式" checked={cpu} onChange={v=>update({cpu:v})}/></FieldRow>
      {cpu&&<small>关闭 WebGL。需要 WebGL 的图层会给出不支持提示，请保留原始模式以获得完整效果。</small>}
      {notices.some(m=>m.supportedTriggers.length>1)&&<small>交互效果使用每层的触发曲线，导出时无需移动指针。</small>}
      <div className="cost">
        <b>{cost.totalFrames} 帧 · {+(cost.totalFrames/fps).toFixed(3)} 秒</b>
        <small>帧缓冲估算 {fmtSize(cost.memory)} · 磁盘预算 {fmtSize(cost.disk)}</small>
        <small>{one?'仅选中层':'全部可见层'} · {range?'工作区':'完整范围'} · 保存到 local/exports 的新目录。</small>
      </div>
      {(error||blocked)&&<div role="alert" className="error">{error||blocked}</div>}
    </div>
    <footer><button className="muted-button" onClick={close}>取消</button>
      <button className="primary" disabled={!!blocked||busy} onClick={submit}><Download/>{busy?'正在提交…':'加入导出队列'}</button></footer>
  </Dialog>
}
export function JobsDialog({jobs,close,refresh,notify}:{jobs:Job[];close:()=>void;refresh:()=>void;notify:Notify}){
  const control=async(route:string,id:string)=>{
    try{await api(route,{id});refresh()}
    catch(e){notify(errorText(e),true)}
  }
  return <Dialog title="导出队列" close={close} wide>
    <div className="dialog-body">
      <small>每次只渲染一个任务。关闭此窗口后可继续编辑。</small>
      {!jobs.length&&<div className="empty"><CalendarClock/><b>还没有导出任务</b></div>}
      {jobs.map(j=><article className={'job job-'+j.status} key={j.id}>
        <div className="job-main"><b>{j.name}</b><small>{j.format==='mp4'?'MP4 · 无 Alpha':j.format==='png'?'PNG · RGBA':'MOV · 4444'} · {j.dimensions} · {j.fps} fps</small>
          <span className="spacer"/><span>{jobLabels[j.status]}</span></div>
        <div className="job-progress"><progress max={j.total} value={j.frame}/><small>{j.frame} / {j.total}</small></div>
        {j.error&&<small className="error">{j.error}</small>}
        {j.warnings?.map((w,i)=><small key={i}>{w}</small>)}
        {j.status==='completed'&&<small className="path">{j.file}</small>}
        <div className="job-actions">
          {j.status==='completed'?<>
            <span><Check/> {j.timings?.total.toFixed(1)} s</span><div className="spacer"/>
            <CopyButton label="复制路径" content={j.file||''} notify={notify}/>
            {j.format!=='png'&&<a href={'/api/download?id='+j.id} className="muted-button" download><Download/>下载</a>}
            <button className="muted-button" onClick={()=>reveal(j.output,notify)}><FolderOpen/>打开目录</button>
          </>:jobActive(j.status)?
            <button className="muted-button" disabled={j.status==='cancelling'} onClick={()=>control('cancel',j.id)}><X/>取消任务</button>:
            <button className="muted-button" onClick={()=>control('retry',j.id)}><RotateCcw/>重试</button>}
        </div>
      </article>)}
    </div></Dialog>
}
export function SaveDialog({scene,layer,close,saved,personal}:Basic&{personal:Personal;layer:Layer;saved:(p:Scene,kind:string,sync:boolean,target:Target)=>void}){
  const [kind,setKind]=useState(scene.layers.length===1?'variant':'project')
  const [name,setName]=useState(scene.name)
  const [sync,alsoSave]=useState(false),[folder,setFolder]=useState(''),[persisted,mark]=useState<Target>()
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  const save=async()=>{
    if(!name.trim()||busy)return
    const project={...scene,name:name.trim(),layers:kind==='variant'&&scene.layers.length>1?[{...retime(layer,0,scene.timeline.duration),visible:true,locked:false}]:scene.layers}
    try{
      setBusy(true)
      const target=persisted||await storeProject(project,kind);mark(target)
      if(sync){
        try{await personal.save(project,{meta:{folder}})}
        catch(e){setError('我的项目已保存，个人库未写入。'+errorText(e));setBusy(false);return}
      }
      saved(project,kind,sync,target)
    }catch(e){setError(errorText(e));setBusy(false)}
  }
  return <Dialog title="保存到我的项目" close={close}><div className="dialog-body">
    <FieldRow title="保存类型"><Select disabled={!!persisted} label="保存类型" value={kind} options={{variant:'当前图层变体',project:'完整组合方案'}} onChange={setKind}/></FieldRow>
    <FieldRow title="名称"><input className="text-input" aria-label="保存名称" disabled={!!persisted} autoFocus maxLength={80} value={name}
      onChange={e=>setName(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)save()}}/></FieldRow>
    <FieldRow title="同时存入个人库"><Toggle label="同时存入个人库" checked={sync} onChange={alsoSave}/></FieldRow>
    {sync&&<FieldRow title="分组"><input className="text-input" aria-label="保存分组" list="save-folders" placeholder="可选，输入名称可新建" value={folder} maxLength={48} onChange={e=>setFolder(e.target.value)}/>
      <datalist id="save-folders">{personal.data.folders.map(f=><option key={f}>{f}</option>)}</datalist></FieldRow>}
    <small>“我的项目”保存可继续编辑的工程。勾选个人库后，还能像组件一样复用这个版本。</small>
    {error&&<div className="error" role="alert">{error}</div>}
  </div><footer><button className="muted-button" onClick={close}>取消</button><button className="primary" disabled={busy||!name.trim()} onClick={save}><Bookmark/>确认保存</button></footer></Dialog>
}
export function ProjectsDialog({scene,close,load,library,personal,notify,session,recover,refresh,share,assets}:Basic&{assets:()=>void;share:(file?:File)=>void;personal:Personal;load:(p:Scene,add:boolean,opened?:Opened)=>Promise<void>;library:LibraryData;session:string;recover:(id:string)=>void;refresh:()=>Promise<void>}){
  const [drafts,setDrafts]=useState<Draft[]>([])
  const [history,details]=useState<{id:string;rows:{token:string;name:string;created:string}[]}>()
  useEffect(()=>{workspace<Draft[]>('drafts').then(list=>setDrafts(list.filter(d=>d.id!==session))).catch(e=>setError(errorText(e)))},[session])
  const [items,setItems]=useState<Saved[]|null>(null)
  const [error,setError]=useState('')
  const file=useRef<HTMLInputElement>(null)
  useEffect(()=>{api<Saved[]>('projects').then(setItems).catch(e=>setError(errorText(e)))},[])
  async function open(item:Saved,add=false,token?:string){
    try{
      if(item.editable){
        const state=await workspace<Opened>('open',{id:item.id,token})
        await load(state.project,add,state)
      }else await load(await api<Scene>('project?id='+encodeURIComponent(item.id)),add)
    }catch(e){setError(errorText(e))}
  }
  async function showHistory(id:string){
    try{details(history?.id===id?undefined:{id,rows:await workspace('history',{id})})}
    catch(e){setError(errorText(e))}
  }
  return <Dialog title="我的项目" close={close} wide><div className="dialog-body">
    <div className="row-actions project-transfer"><button className="muted-button" onClick={()=>file.current?.click()}><Upload/>导入项目包或 JSON</button>
      <button className="muted-button" onClick={()=>download(scene)}><FileJson/>导出当前方案</button>
      <button className="muted-button" onClick={assets}><ImageIcon/>项目素材</button>
      <button className="primary" onClick={()=>share()}><PackageOpen/>分享项目包</button></div>
    <input type="file" aria-label="项目文件" ref={file} accept=".json,.vibemotion" hidden onChange={async e=>{
      const f=e.target.files?.[0];e.target.value='';if(!f)return
      if(/\.vibemotion$/i.test(f.name)){share(f);return}
      try{if(f.size>26*1024**2)throw Error('方案超过 26 MiB')
        const project=JSON.parse(await f.text());await load(await api<Scene>('check',{project}),false)}
      catch(e){setError(errorText(e))}
    }}/>
    {error&&<div className="error" role="alert">{error}</div>}
    {drafts.length>0&&<><h2>未完成的草稿</h2>
      {drafts.map(item=><article className="saved-item" key={item.id}>
        <CalendarClock/><div><b title={item.name}>{item.name}</b><small>{new Date(item.updated).toLocaleString('zh-CN')} · {item.time.toFixed(2)} 秒</small></div><div className="spacer"/>
        <button className="link" onClick={async()=>{
          if(!confirm('删除草稿「'+item.name+'」？已保存的项目不受影响。'))return
          try{await workspace('forget',{id:item.id});setDrafts(drafts.filter(d=>d.id!==item.id));await refresh()}catch(e){setError(errorText(e))}
        }}>删除草稿</button><button className="muted-button" onClick={()=>recover(item.id)}>继续编辑</button>
      </article>)}</>}
    <h2>已保存的项目</h2>
    {items?.length===0&&<div className="empty"><Layers/><b>还没有保存的项目</b><small>保存的变体与组合方案将在这里显示。</small></div>}
    {items?.map(item=>{
      const m=library.presets.find(m=>refKey(m)===item.layers?.at(-1))
      return <article className="saved-item" key={item.id}>
        {item.thumb?<span className="user-thumb thumbnail"><img loading="lazy" alt="" src={'/api/cover?id='+encodeURIComponent(item.id)}/></span>:m?<Thumb m={m} hash={library.thumbs[refKey(m)]}/>:<CircleAlert/>}
        <div><b title={item.name}>{item.name}</b><small>{item.error||((item.kind==='variant'?'变体':'方案 · '+item.layers.length+' 层')+' · '+new Date(item.date).toLocaleString('zh-CN'))}</small></div>
        <span className="spacer"/>
        {!item.error&&<IconButton label={'存入个人库 '+item.name} onClick={async()=>{
          try{await personal.save(await api<Scene>('project?id='+encodeURIComponent(item.id)),{origin:item.name});notify('已存入个人库')}
          catch(e){setError(errorText(e))}
        }}><Bookmark/></IconButton>}
        {!item.error&&<IconButton label={(item.kind==='variant'?'叠加变体 ':'叠加方案 ')+item.name} onClick={()=>open(item,true)}><Plus/></IconButton>}
        {!!item.versions&&<button className="link" aria-label={'历史版本 '+item.name+' ('+item.versions+')'} aria-expanded={history?.id===item.id} onClick={()=>showHistory(item.id)}>历史 ({item.versions})</button>}
        {!item.error&&<button className="muted-button" onClick={()=>open(item)}>打开</button>}
        {history?.id===item.id&&<section className="old-versions">
          <small>历史版本以副本打开，不会覆盖当前项目。</small>
          {history.rows.map(row=><button key={row.token} onClick={()=>open(item,false,row.token)}><RotateCcw/>{new Date(row.created).toLocaleString('zh-CN')} · {row.name}</button>)}
        </section>}
      </article>
    })}
  </div></Dialog>
}
export function InfoDialog({m,close}:{m:Manifest;close:()=>void}){
  return <Dialog title={m.name} close={close}>
    <div className="dialog-body"><code>{refKey(m)}</code><p>{m.description}</p>
      <FieldRow title="实现">{m.tags.stack.join(' / ')}</FieldRow>
      <FieldRow title="触发方式">{m.supportedTriggers.map(t=>triggerLabels[t as keyof typeof triggerLabels]).join('、')}</FieldRow>
      <FieldRow title="默认时长">{m.defaultDuration} s · {m.fps} fps</FieldRow>
      <FieldRow title="运行依赖">{Object.entries(m.dependencies).map(([k,v])=>k+' '+v).join('、')||'浏览器原生 API'}</FieldRow>
      <FieldRow title="许可">{m.license}</FieldRow>
      {m.limitations.map(t=><small key={t}>{t}</small>)}
    </div></Dialog>
}
// Bundle the same trusted static manual that ships beside the desktop app.
// Scope its styles to the manual and scroll locally, without frame navigation.
function OfflineManual(){
  const holder=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const el=holder.current!
    const paper=el.shadowRoot||el.attachShadow({mode:'open'})
    const book=new DOMParser().parseFromString(guide,'text/html')
    if(isMac){
      for(const el of book.querySelectorAll<HTMLElement>('[data-mac]'))el.textContent=el.dataset.mac!
      for(const el of book.querySelectorAll('kbd'))el.textContent=showKeys(el.textContent||'')
    }
    const style=document.createElement('style')
    style.textContent=(book.querySelector('style')?.textContent||'')
      .replaceAll(':root',':host').replace(/\bbody\b/g,'.guide-paper')
      +' :host{display:block;overflow:auto;overscroll-behavior:contain} .guide-paper{overflow-wrap:anywhere} section{scroll-margin-top:8px}'
    const content=document.createElement('div')
    content.className='guide-paper'
    content.append(...Array.from(book.body.children))
    for(const a of content.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"]')){
      const id=a.getAttribute('href')!.slice(1)
      a.addEventListener('click',e=>{
        e.preventDefault()
        const section=paper.getElementById(id)
        if(section){
          section.tabIndex=-1
          section.focus({preventScroll:true})
          section.scrollIntoView({block:'start'})
        }
      })
    }
    paper.replaceChildren(style,content)
    return ()=>paper.replaceChildren()
  },[])
  return <div ref={holder} aria-label="离线使用说明" role="region" tabIndex={0} className="manual-frame"/>
}
export function HelpDialog({close}:{close:()=>void}){
  const [showGuide,guideMode]=useState(false)
  if(showGuide)return <Dialog title="使用与内测指南" close={close} wide>
    <OfflineManual/>
    <footer><button className="muted-button" onClick={()=>guideMode(false)}>返回快捷操作</button>
    <button className="primary" onClick={close}>回到工作台</button></footer>
  </Dialog>
  return <Dialog title="快捷操作" close={close}><div className="dialog-body">
    <button className="muted-button full" onClick={()=>guideMode(true)}><BookOpen/>使用指南与内测清单</button>
    {window.vmDesktop&&<button className="muted-button full" onClick={()=>window.vmDesktop?.tools()}>检查导入与导出工具</button>}
    {Object.entries({'搜索组件':'/','播放或暂停':'空格','前后逐帧':'←  →','开关画布辅助线':'G','变换时微移 1 或 10 像素':'方向键 / Shift + 方向键','回到起点':isMac?'Fn + ←':'Home','撤销 / 重做':'Ctrl Z / Ctrl Shift Z','保存项目':'Ctrl S','另存变体或方案':'Ctrl Shift S','关闭面板':'Esc'}).map(([label,key])=><FieldRow key={key} title={label}><kbd>{showKeys(key)}</kbd></FieldRow>)}
    <p>点击卡片预览，用加号叠加。点画布上方的移动图标，即可拖动、缩放和旋转选中的图层。</p>
    <small>在画布比例菜单开启三分线、标尺与安全区。拖动吸附到中心，按住 Alt 可暂时关闭吸附。辅助线和对比提示只在预览中显示。</small>
    <small>把播放头放在起点，点参数左侧的菱形。再拖到另一秒，修改同一参数，工作台会自动补上关键帧。点时间线上的菱形可以调整时间和缓动。</small>
    <small>拖片段移动时间。拖边缘保持原速，Alt 裁剪，Shift 等比变速。导出时可只选工作区。</small>
    <small>导入组件时可以先试用本地练习页。点击按钮，勾选想保留的动作，编辑参数并核对许可后加入个人库。</small>
    <small>管理个人库可整理分组、保存新版和备份。回收站保留版本，已保存的方案仍能打开。</small>
    <small>可拖入链接、文件夹、ZIP、图片、GLB 和项目包。在我的项目中分享当前画布，或管理底图与模型。</small>
    <small>{isMac?'项目在本机保存。Mac 客户端可通过 VibeMotion 菜单打开数据目录、复制 MCP 配置。源码版请查看 docs/AGENT.md。':'所有项目与导出保存在本机。桌面版的「工具」文件夹中有 Agent 使用说明和配置生成工具。'}</small>
  </div></Dialog>
}

