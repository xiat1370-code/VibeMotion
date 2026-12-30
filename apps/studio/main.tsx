import {useState,useEffect,useCallback,useMemo,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {createPortal} from 'react-dom'
import {
  Cable,Undo2,Redo2,FolderOpen,LayoutGrid,Download,Bookmark,Clock3,CircleHelp,
  CircleAlert,Check,SlidersHorizontal,MonitorPlay,LoaderCircle
} from 'lucide-react'
import {fitClip} from '../../packages/renderer/motion.mjs'
import {keyOf,makeLayer,projectOf,resizeDuration} from '../../packages/renderer/project.mjs'
import {latest} from '../../packages/registry/search.mjs'
import {useDock} from './Dock'
import {showKeys} from './platform'
import {LiveDialog,useLive} from './Live'
import {Assets} from './Assets'
import {DropZone,Transfer,type Incoming} from './Transfer'
import {useDocument,workspace,storeProject} from './useDocument'
import {createClock} from './animation'
import {useCollection,collection,type Entry} from './collection'
import {Collection} from './CollectionDialog'
import {ImportDialog} from './ImportDialog'
import {Library} from './Library'
import {Stage,type Playback} from './Stage'
import {Inspector} from './Inspector'
import {CanvasDialog,JobsDialog,ExportDialog,ProjectsDialog,SaveDialog,InfoDialog,HelpDialog} from './Dialogs'
import {api,errorText,Dialog,IconButton,jobActive} from './shared'
import type {Scene,Manifest,LibraryData,Target,Opened,Layer,Job,Mode,Modal,Panel,Notify} from './types'
import '@fontsource-variable/space-grotesk'
import './style.css'
import './responsive.css'
import './edit.css'
import './collection.css'
import './import.css'
import './desktop.css'
import './gallery.css'
import './transfer.css'
import './canvas-tools.css'
import './live.css'
import './parameter-tools.css'

function Logo(){
  return <div className="brand" aria-label="VibeMotion">
    <svg width="34" height="32" viewBox="0 0 37 32" fill="none" aria-hidden="true">
      <path d="M1.2 6.5C.5 5 1.6 3.3 3.2 3.3h4.5c1.3 0 2.3.7 2.9 1.9l6.6 14.2-4 8.8z" fill="#D2C1FF"/>
      <path d="M12 26l9.1-20.7c.5-1.2 1.6-2 3-2H29L18.1 27.8c-1 2.1-4 2.1-5 0z" fill="#A587FF"/>
      <path d="M24.6 20.7l7-15.6c.5-1.1 1.4-1.8 2.7-1.8h2.2L29 20.1c-.5 1.1-1.4 1.8-2.6 1.8h-2.3z" fill="#A587FF"/>
    </svg>VibeMotion
  </div>
}
function App({library:initial}:{library:LibraryData}){
  const [library,setLibrary]=useState(initial),[manageId,setManageId]=useState<string>(),[revision,revise]=useState<Entry>()
  const [clock]=useState(createClock)
  const dock=useDock()
  const showDock=useRef(dock.show);showDock.current=dock.show
  const first=latest(library.presets)[0] as Manifest
  const [toast,show]=useState<{message:string;error:boolean}|null>(null)
  const notify:Notify=useCallback((message,error=false)=>show({message,error}),[])
  const doc=useDocument(useMemo(()=>projectOf(first) as Scene,[first]),clock,notify)
  const {scene,commit,undo,redo,canUndo,canRedo}=doc
  const [selected,choose]=useState(scene.layers[0].uid),[panel,setPanel]=useState<Panel>('params')
  const [modal,setModal]=useState<Modal>(null),[mode,setMode]=useState<Mode>('browse')
  const [intent,request]=useState<Playback>({time:first.preview.time,play:false})
  const [comparing,compare]=useState(false)
  const [solo,setSolo]=useState(false),[reduced,setMotion]=useState(()=>localStorage.getItem('vm.autoplay')==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [jobs,setJobs]=useState<Job[]>([]),[newRegistry,setRegistry]=useState(false)
  const [serverError,setServerError]=useState(false)
  const saveAction=useRef((asCopy:boolean)=>{void asCopy})
  const canUpdate=doc.target&&(doc.target.kind==='project'||scene.layers.length===1)
  saveAction.current=asCopy=>{if(asCopy||!canUpdate)setModal('save');else void doc.quick()}
  const personal=useCollection(notify)
  const manage=(item?:Entry)=>{setManageId(item?.id);setModal('collection')}
  const [incoming,receive]=useState<Incoming>(),[transfer,sendFile]=useState<File>()
  const importer=(item?:Entry,input?:Incoming)=>{receive(input);revise(item);setModal('import')}
  const share=(file?:File)=>{sendFile(file);setModal('transfer')}
  const assets=(file?:File)=>{sendFile(file);setModal('assets')}
  const reload=async()=>{
    const next=await api<LibraryData>('registry')
    if(next.hash!==library.hash)await loadRuntime(next)
    setRegistry(false);setLibrary(next)
    await personal.refresh()
    return next
  }
  const putMotion=useCallback((v:boolean)=>{setMotion(v);localStorage.setItem('vm.autoplay',v?'off':'on')},[])
  const refresh=useCallback(async()=>{
    try{setJobs(await api<Job[]>('jobs'));setServerError(false)}
    catch{setServerError(true)}
  },[])
  const layer=scene.layers.find(l=>l.uid===selected)||scene.layers.at(-1)!
  doc.selection.current=layer.uid
  const m=library.presets.find(p=>keyOf(p)===keyOf(layer))!
  const active=jobs.filter(j=>jobActive(j.status)).length
  const live=useLive({clock,scene,library,layer,commit,notify,undo,redo,canUndo,canRedo,blocked:!!modal||comparing||doc.busy,
    select:id=>{choose(id);setSolo(false);setPanel('params')}})
  const close=()=>setModal(null)
  useEffect(()=>{if(toast&&!toast.error){const handle=setTimeout(()=>show(null),2600);return()=>clearTimeout(handle)}},[toast])
  useEffect(()=>{
    refresh()
    const id=setInterval(()=>{if(!document.hidden)refresh()},active||modal==='jobs'?800:20000)
    return()=>clearInterval(id)
  },[active,modal,refresh])
  useEffect(()=>{
    const check=async()=>{try{const version=await api<{hash:string}>('version');if(version.hash!==library.hash)setRegistry(true)}catch{setServerError(true)}}
    const timer=setInterval(()=>{if(!document.hidden)check()},30000)
    window.addEventListener('focus',check)
    return()=>{window.removeEventListener('focus',check);clearInterval(timer)}
  },[library.hash])
  useEffect(()=>{
    const handler=(e:KeyboardEvent)=>{
      if(document.querySelector('dialog[open]'))return
      const input=(e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]')
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();if(!e.repeat)saveAction.current(e.shiftKey);return}
      if(input)return
      if(e.key==='/'){e.preventDefault();showDock.current('library');setMode('browse');requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.library .search-field input')?.focus())}
      if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
        e.preventDefault()
        if(e.shiftKey||e.key.toLowerCase()==='y')redo();else undo()
      }
      if(e.key==='?')setModal('help')
    }
    window.addEventListener('keydown',handler)
    return()=>window.removeEventListener('keydown',handler)
  },[undo,redo])
  const edit=(change:Partial<Layer>,group?:string)=>{
    if(layer.locked&&change.locked!==false)return
    commit({...scene,layers:scene.layers.map(l=>l.uid===layer.uid?{...l,...change}:l)},group)
  }
  async function activate(m:Manifest){
    const next=projectOf(m) as Scene
    next.layers[0].uid=crypto.randomUUID()
    next.canvasSize=scene.canvasSize
    // A preview gets a clean canvas. A user image never follows a preset click.
    try{
      await doc.switchDoc({project:next,target:null},true)
      choose(next.layers[0].uid);setPanel('params');setSolo(false)
      request({time:reduced?m.preview.time:0,play:!reduced});setMode('stage')
    }catch(e){notify(errorText(e),true)}
  }
  async function returnFromPreview(action:'back'|'replace'|'add'='back',preset?:Manifest){
    try{
      const keep=doc.parked
      if(!keep)return
      const old=keep.doc.scene,index=old.layers.findIndex(l=>l.uid===keep.selection)
      if(action==='add'&&old.layers.length>=16)throw Error('原项目最多可放置 16 个图层')
      if(action==='replace'&&(index<0||old.layers[index].locked))throw Error('请先返回原项目，解锁要替换的图层')
      const incoming=preset?makeLayer(preset,crypto.randomUUID()) as Layer:layer
      if(action!=='back'&&scene.assets.model&&incoming.id==='scene.product-orbit'&&old.assets.model&&old.assets.model.uri!==scene.assets.model.uri)throw Error('原项目已有其他模型。请先在素材管理中移除它。')
      await doc.back()
      setSolo(false);choose(keep.selection);setMode('stage')
      if(action==='back'){request({time:keep.time,play:false});return}
      const prev=old.layers[index]
      const id=action==='add'?crypto.randomUUID():prev.uid
      const start=action==='add'?0:prev.start,end=action==='add'?old.timeline.duration:prev.end
      const fresh={...fitClip(incoming,start,end),uid:id,locked:false,visible:true}
      const layers=action==='add'?old.layers.concat(fresh):old.layers.map((l,i)=>i===index?{...fresh,position:l.position,scale:l.scale,rotation:l.rotation,opacity:l.opacity}:l)
      const assets=scene.assets.model&&incoming.id==='scene.product-orbit'?{...old.assets,model:scene.assets.model}:old.assets
      commit({...old,layers,assets});choose(id);setPanel('layers')
      request({time:start,play:!reduced})
      notify(action==='replace'?'已替换选中层，可撤销':'已叠加到原项目')
    }catch(e){notify(errorText(e),true)}
  }
  function addLayer(m:Manifest,item?:Layer,assets?:Scene['assets']){
    if(scene.layers.length>=16){notify('每个方案最多可放置 16 个图层',true);return}
    const id=crypto.randomUUID()
    const entry={...fitClip(item||makeLayer(m,id),0,scene.timeline.duration),uid:id,locked:false} as Layer
    const next={...scene,layers:[...scene.layers,entry],assets:assets?{...scene.assets,...assets}:scene.assets}
    if(assets?.model&&scene.assets.model&&scene.assets.model.uri!==assets.model.uri){notify('项目已有不同的模型，请先移除原模型再叠加',true);return}
    doc.keepPreview();commit(next);choose(id);setPanel('layers');setSolo(false);close()
    request({time:reduced?scene.timeline.duration*.3:0,play:!reduced});setMode('stage')
    notify('已叠加「'+m.name+'」')
  }
  async function load(p:Scene,add:boolean,opened?:Opened,draftId?:string,currentLibrary=library) {
    const top=p.layers.at(-1)!
    const preset=currentLibrary.presets.find(m=>keyOf(m)===keyOf(top))
    if(!preset)throw Error('当前组件索引已过期，请刷新页面')
    if(add){
      if(scene.layers.length+p.layers.length>16)throw Error('叠加后会超过 16 个图层')
      for(const k of ['model','backdrop'] as const)if(p.assets[k]&&scene.assets[k]&&p.assets[k]?.uri!==scene.assets[k]?.uri)throw Error('素材与当前画布冲突，请单独打开或先移除冲突素材')
      const layers=(resizeDuration(p,scene.timeline.duration).layers as Layer[]).map(l=>({...l,uid:crypto.randomUUID()}))
      doc.keepPreview()
      commit({...scene,layers:scene.layers.concat(layers),assets:{...scene.assets,...p.assets}})
      choose(layers.at(-1)!.uid);setPanel('layers');setSolo(false);close();setMode('stage')
      request({time:reduced?scene.timeline.duration*.3:0,play:!reduced});notify('已叠加 '+layers.length+' 层')
      return
    }
    await doc.switchDoc(opened||{project:p,target:null},false,draftId)
    choose(opened?.selection||top.uid);setPanel(p.layers.length>1?'layers':'params');setSolo(false)
    request({time:opened?.time??p.timeline.duration*.27,play:false});close();setMode('stage');notify('已打开「'+p.name+'」')
  }
  const acceptDrop=(incoming:Incoming)=>{
    const single=incoming.items?.length===1?incoming.items[0]:undefined
    if(single&&/\.(png|jpe?g|webp|glb)$/i.test(single.name)){assets(single.file);return}
    if(single&&/\.vibemotion$/i.test(single.name)){share(single.file);return}
    if(single&&/\.json$/i.test(single.name)&&!/^(manifest|example|test|package)\.json$/i.test(single.name)){
      void (async()=>{
        if(single.size>26*1024**2)throw Error('方案超过 26 MiB')
        const project=JSON.parse(await single.file.text())
        await load(await api<Scene>('check',{project}),false)
      })().catch(e=>notify(errorText(e),true))
      return
    }
    importer(undefined,incoming)
  }
  const acceptProject=async(project:Scene)=>{
    const current=await reload()
    const target=await storeProject(project,'project')
    await load(project,false,{project,target},undefined,current)
  }
  const recover=async(id:string)=>{
    try{const opened=await workspace<Opened>('recover',{id});await load(opened.project,false,opened,id)}
    catch(e){notify(errorText(e),true)}
  }
  const personalOpen=async(e:Entry,add:boolean,rev?:number)=>{
    try{await load(await collection<Scene>('get',{id:e.id,rev}),add)}
    catch(err){notify(errorText(err),true)}
  }
  const installed=async(item:Entry,key?:string)=>{
    const next=await reload()
    personal.show('mine')
    if(key){
      const m=next.presets.find(p=>keyOf(p)===key)
      if(!m)throw Error('入库完成，组件索引需要刷新')
      close();await activate(m);notify('「'+item.name+'」已加入个人库')
    }else{close();setMode('browse');notify('已存为参考，未安装源码')}
  }
  const saved=(p:Scene,kind:string,sync:boolean,target:Target)=>{
    if(kind==='project'||scene.layers.length===1){doc.persisted(p,target,scene);doc.keepPreview()}
    close();notify(sync?'已保存项目并添加到个人库':kind==='variant'?'变体已保存到我的项目':'项目已保存')
  }
  const add=()=>setModal('add')
  const basic={scene,close,notify}
  const info=()=>setModal('info')
  return <div className={'app mode-'+mode+(dock.library?'':' hide-left')+(dock.options?'':' hide-right')} style={dock.css}>
    <DropZone enabled={!modal} accept={acceptDrop} notify={notify}/>
    <header className="topbar">
      <Logo/><span className="vline"/>
      <nav className="main-nav">
        <button aria-pressed={modal!=='projects'} onClick={()=>{dock.show('library');setMode('browse');document.querySelector('.library-scroll')?.scrollTo({top:0})}}><LayoutGrid/>工作台</button>
        <button aria-pressed={modal==='projects'} onClick={()=>setModal('projects')}><FolderOpen/>我的项目</button>
      </nav>
      <div className="spacer"/>
      <button className={'document-title'+(doc.status.includes('失败')?' offline':'')} title={scene.name+' · '+(doc.status||'我的项目')} onClick={()=>setModal('projects')}>
        <b>{scene.name}</b><small>{doc.busy?'保存中…':doc.status||(doc.target?'已保存':'预览')}</small>
      </button><div className="spacer"/>
      {serverError&&<span className="offline">本地服务未连接</span>}
      {newRegistry&&<button className="link" onClick={()=>reload().catch(e=>notify(errorText(e),true))}>同步新组件</button>}
      <div className="undo-redo">
        <IconButton label="撤销" onClick={undo} disabled={!canUndo}><Undo2/></IconButton>
        <IconButton label="重做" onClick={redo} disabled={!canRedo}><Redo2/></IconButton>
      </div>
      <span className="vline"/>
      <IconButton label="Agent 实时控制" className={'live-control'+(live.enabled?' on':'')} aria-pressed={live.enabled} onClick={()=>setModal('agent')}><Cable/>{live.enabled&&<i/>}</IconButton>
      {dock.settings}
      <IconButton label="快捷操作" className="shortcuts" onClick={()=>setModal('help')}><CircleHelp/></IconButton>
      <IconButton label="导出队列" className="jobs-button" onClick={()=>setModal('jobs')}><Clock3/>{active>0&&<i>{active}</i>}</IconButton>
      <button className="muted-button save-button" onClick={()=>saveAction.current(false)} disabled={doc.busy} aria-label={canUpdate?'保存项目':scene.layers.length>1?'保存方案':'保存变体'} title={showKeys("保存 · Ctrl+S")}><Bookmark/><span>{canUpdate?'保存':scene.layers.length>1?'保存方案':'保存变体'}</span></button>
      {canUpdate&&<button className="link save-copy" title={showKeys("另存为 · Ctrl+Shift+S")} onClick={()=>saveAction.current(true)}>另存为</button>}
      <button className="primary export-button" onClick={()=>setModal('export')}><Download/>导出</button>
    </header>
    {doc.parked?<div className="project-strip">
      <span>试用中 · 原项目「{doc.parked.doc.scene.name}」已保留</span>
      <button onClick={()=>returnFromPreview()}>返回原项目</button>
      <button onClick={doc.keepPreview}>以当前画布继续</button>
      <button onClick={()=>returnFromPreview('replace')}>替换原选中层</button>
      <button className="accent-link" onClick={()=>returnFromPreview('add')}>叠加到原项目</button>
    </div>:doc.hint&&doc.drafts.length>0&&<div className="project-strip">
      <span>有未完成的草稿「{doc.drafts[0].name}」</span>
      <button onClick={()=>doc.showHint(false)}>稍后</button><button className="accent-link" onClick={()=>recover(doc.drafts[0].id)}>继续编辑</button>
    </div>}
    <main>
      <Library {...{library,active:m.id,pick:activate,add:addLayer,personal,importer:()=>importer(),manage,open:personalOpen}}/>
      <Stage assets={assets} key={library.hash} comparing={comparing} divider={dock.handle('bottom')} {...{clock,library,scene,m,layer,intent,solo,commit,notify,add,select:choose,configure:()=>setModal('canvas'),
        info,clearSolo:()=>setSolo(false),reduced,setReduced:putMotion,setEditing:(stay=false)=>{dock.show('options');setPanel('layers');if(!stay)setMode('inspect')}}}/>
      <Inspector {...{clock,compare,scene,library,m,layer,panel,setPanel,edit,commit,notify,choose,add,solo,setSolo,info}}/>
      {dock.library&&dock.handle('left')}{dock.options&&dock.handle('right')}
    </main>
    <nav className="mobile-nav">
      {([['browse','组件库',LayoutGrid],['stage','预览',MonitorPlay],['inspect','编辑',SlidersHorizontal]] as const).map(([k,v,I])=>
        <button key={k} aria-pressed={mode===k} onClick={()=>setMode(k)}><I/>{v}</button>)}
      <button onClick={()=>setModal('projects')}><FolderOpen/>项目</button>
    </nav>
    {modal==='add'&&<Dialog title="添加图层" close={close} wide><Library library={library} pick={addLayer} add={addLayer} adding personal={personal} open={personalOpen}/></Dialog>}
    {modal==='info'&&<InfoDialog m={m} close={close}/>}
    {modal==='help'&&<HelpDialog close={close}/>}
    {modal==='export'&&<ExportDialog {...basic} layer={layer} solo={solo} library={library} submitted={j=>{setJobs(prev=>[j,...prev.filter(x=>x.id!==j.id)]);setModal('jobs');refresh()}}/>}
    {modal==='jobs'&&<JobsDialog {...{jobs,close,notify,refresh}}/>}
    {modal==='canvas'&&<CanvasDialog {...basic} apply={commit}/>}
    {modal==='agent'&&<LiveDialog live={live} close={close} notify={notify}/>}
    {modal==='assets'&&<Assets {...basic} library={library} commit={commit} file={transfer}/>}
    {modal==='transfer'&&<Transfer {...basic} opened={acceptProject} file={transfer}/>}
    {modal==='projects'&&<ProjectsDialog {...basic} share={share} assets={assets} library={library} load={load} personal={personal} session={doc.session} recover={recover} refresh={doc.refresh}/>}
    {modal==='save'&&<SaveDialog {...basic} layer={layer} saved={saved} personal={personal}/>}
    {modal==='collection'&&<Collection {...basic} library={library} personal={personal} open={personalOpen} initial={manageId} reload={reload} importer={importer}/>}
    {modal==='import'&&<ImportDialog incoming={incoming} close={close} synced={async()=>{await reload();personal.show('mine')}} installed={installed} folders={personal.data.folders} revision={revision} notify={notify} library={library}/>} 
    {toast&&createPortal(<div role={toast.error?'alert':'status'} className={'toast'+(toast.error?' error':'')}>
      {toast.error?<CircleAlert/>:<Check/>}{toast.message}{toast.error&&<button onClick={()=>show(null)} aria-label="关闭提示">关闭</button>}</div>,document.querySelector('dialog[open]')||document.body)}
  </div>
}
const root=createRoot(document.querySelector('#root')!)
root.render(<div className="boot"><Logo/><LoaderCircle/>正在载入本地组件…</div>)
async function loadRuntime(library:LibraryData){
  if(!library.presets.length)throw Error('本地尚未注册组件，请查阅 README')
  await new Promise<void>((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='/api/runtime.js?registry='+encodeURIComponent(library.hash)
    script.onload=()=>resolve()
    script.onerror=()=>reject(Error('本地渲染模块未能载入，检查组件注册记录后重试'))
    document.head.append(script)
  })
}
api<LibraryData>('registry').then(async library=>{
  await loadRuntime(library)
  root.render(<App library={library}/>)
}).catch(e=>root.render(<div className="boot"><Logo/><div role="alert">{errorText(e)}</div><button className="primary" onClick={()=>location.reload()}>重新载入</button></div>))

