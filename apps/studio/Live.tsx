import {useEffect,useMemo,useRef,useState} from 'react'
import {flushSync} from 'react-dom'
import {Cable,Unplug,Terminal} from 'lucide-react'
import {cliCommand} from './platform'
import {api,Dialog,errorText,refKey,CopyButton} from './shared'
import {editAt,fitClip,sampled} from '../../packages/renderer/motion.mjs'
import {makeLayer} from '../../packages/renderer/project.mjs'
import type {Clock} from './animation'
import type {Scene,Layer,LibraryData,Params,Notify,Commit} from './types'

type Props={scene:Scene;layer:Layer;clock:Clock;library:LibraryData;notify:Notify;blocked:boolean;commit:Commit
  canUndo:boolean;canRedo:boolean;undo:()=>void;redo:()=>void;select:(id:string)=>void}
type Change={revision:string;action:'set'|'add'|'select'|'play'|'pause'|'seek'|'undo'|'redo';time?:number;params?:Params;id?:string;version?:string;layer_uid?:string}
type Request={id:string;deadline:number;command?:Change;idle?:boolean;off?:boolean}
const labels={set:'修改了选中层参数',add:'叠加了图层',select:'选择了图层',seek:'定位了播放头',play:'开始播放',pause:'暂停播放',undo:'执行了撤销',redo:'执行了重做'}
const uuid=()=>crypto.randomUUID()
const send=<T,>(owner:string,op:string,fields={})=>api<T>('live',{op,owner,...fields})
function waiting(p:Props){
  return p.blocked||document.hidden||!!document.querySelector('dialog[open],.splitter.dragging')||
    !!document.activeElement?.matches('textarea,input:not([type=range]),select,[contenteditable=true]')
}
function describe(p:Props,revision:string){
  const {scene,layer,clock,library}=p
  const m=library.presets.find(m=>refKey(m)===refKey(layer))!
  const at=clock.time()
  return {revision,name:scene.name,duration:scene.timeline.duration,fps:scene.timeline.fps,canvas:scene.canvasSize,
    time:at,playing:clock.playing(),canUndo:p.canUndo,canRedo:p.canRedo,editingBlocked:waiting(p),
    selected:layer.uid,params:layer.params,current_params:sampled(layer,at,m.parameterSchema).params,animated:Object.keys(layer.tracks||{}),
    layers:scene.layers.map(l=>({uid:l.uid,ref:refKey(l),name:l.name||library.presets.find(m=>refKey(m)===refKey(l))?.name,
      start:l.start,end:l.end,visible:l.visible,locked:!!l.locked}))}
}
export function useLive(props:Props){
  const [owner,connect]=useState(''),[busy,work]=useState(false)
  const [history,log]=useState<string[]>([])
  const {notify}=props
  const revision=useMemo(()=>({id:uuid()}),[props.scene,props.layer,props.library])
  const active=useRef({props,revision,owner})
  active.current={props,revision,owner}
  const start=async()=>{
    if(busy||owner)return
    const id=uuid()
    work(true)
    try{await send(id,'start');log([]);connect(id);return true}
    catch(e){notify(errorText(e),true);return false}
    finally{work(false)}
  }
  const stop=()=>{
    active.current.owner=''
    connect('')
    notify('已关闭 Agent 实时控制')
  }
  useEffect(()=>{
    if(!owner)return
    let alive=true
    const close=()=>{
      if(!alive)return
      alive=false
      void fetch('/api/live',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-VibeMotion':'studio'},body:JSON.stringify({owner,op:'stop'})}).catch(()=>{})
    }
    const apply=async(req:Request)=>{
      const {props:p,revision:r}=active.current
      const {clock,layer,scene}=p
      const c=req.command
      if(!c)return describe(p,r.id)
      const time=clock.time()
      const allowed=()=>{
        if(!alive||!active.current.owner||Date.now()>req.deadline)throw Error('本次控制已过期')
        if(active.current.revision!==r||c.revision!==r.id)throw Error('画布已变化，请重新读取工作台状态')
        if(waiting(active.current.props))throw Error('工作台正在编辑、显示对话框或已隐藏，请稍后再试')
      }
      allowed()
      let next:Scene|undefined,select:string|undefined,after:()=>void=()=>{}
      switch(c.action){
        case 'set':{
          if(layer.locked)throw Error('请先手动解锁当前图层')
          const keys=Object.keys(c.params!)
          const keyed=keys.some(k=>layer.tracks?.['params.'+k]?.length)
          if(keyed&&(clock.playing()||time<layer.start||time>layer.end))throw Error('要写入关键帧，请先将播放头定位到图层内')
          let updated=layer
          for(const k of keys)updated=editAt(updated,'params.'+k,c.params![k],time)
          next={...scene,layers:scene.layers.map(l=>l===layer?updated:l)}
          break
        }
        case 'add':{
          const m=p.library.presets.find(v=>v.id===c.id&&v.version===c.version)
          if(!m)throw Error('未找到指定版本，请刷新组件库')
          if(scene.layers.length>=16)throw Error('最多可用 16 层')
          select=uuid()
          const l=fitClip(makeLayer(m,select,m.defaultDuration,c.params||{}),0,scene.timeline.duration) as Layer
          next={...scene,layers:[...scene.layers,l]}
          break
        }
        case 'select':
          if(!scene.layers.some(l=>l.uid===c.layer_uid))throw Error('未找到目标图层')
          select=c.layer_uid;break
        case 'seek':
          if(c.time!>scene.timeline.duration)throw Error('定位时间超出时间线')
          after=()=>clock.seek(c.time!);break
        case 'pause':after=clock.pause;break
        case 'play':after=clock.play;break
        case 'undo':if(!p.canUndo)throw Error('没有可撤销的编辑');after=p.undo;break
        case 'redo':if(!p.canRedo)throw Error('没有可重做的编辑');after=p.redo;break
      }
      if(next)next=await api<Scene>('check',{project:next})
      allowed()
      if(c.action==='set'&&Object.keys(c.params!).some(k=>layer.tracks?.['params.'+k]?.length)&&clock.time()!==time)throw Error('播放头已改变，请重新定位')
      flushSync(()=>{
        if(next)p.commit(next)
        if(select)p.select(select)
        after()
        log(entries=>[new Date().toLocaleTimeString('zh-CN')+'　'+labels[c.action],...entries.slice(0,7)])
      })
      active.current.revision.id=uuid()
      notify('Agent '+labels[c.action])
      return describe(active.current.props,active.current.revision.id)
    }
    const loop=async()=>{
      while(alive){
        const req=await send<Request>(owner,'next')
        if(!alive||req.off)return
        if(req.idle)continue
        let reply
        try{reply={state:await apply(req)}}catch(e){reply={error:errorText(e)}}
        if(alive)await send(owner,'reply',{id:req.id,...reply})
      }
    }
    void loop().catch(e=>{if(alive){connect('');notify('实时控制已断开。'+errorText(e),true)}})
    window.addEventListener('pagehide',close)
    return()=>{window.removeEventListener('pagehide',close);close()}
  },[owner,notify])
  return {enabled:!!owner,busy,start,stop,history}
}
export function LiveDialog({live,close,notify}:{live:ReturnType<typeof useLive>;close:()=>void;notify:Notify}){
  return <Dialog title="Agent 实时控制" close={close} wide>
    <section className="dialog-body live-panel">
      <h3><Cable/>{live.enabled?'本次会话已开启':'当前未授权'}</h3>
      <p>允许同一份工作台的本机 CLI 或 MCP 读取画布信息和选中层的参数（含文字），调参、叠加、选层、播放、定位及撤销重做。</p>
      <small>此开关只控制当前画布。不会返回素材文件。已有的组件检索、源码和离线导出工具独立运行。关闭本次会话或退出后需要重新授权。</small>
      <div className="live-command"><Terminal/><code>{cliCommand} studio</code><CopyButton label="复制命令" content={cliCommand+' studio'} notify={notify}/></div>
      <p>{window.vmDesktop?'在终端运行上方命令':'在工作台的应用目录运行上方命令'}，或使用 MCP 工具 <code>get_studio_state</code> 和 <code>update_studio</code>。操作前关掉对话框，离开输入框。</p>
      {live.enabled&&<><b>最近的实时操作</b>{live.history.length?live.history.map((row,i)=><small key={i}>{row}</small>):<small>还没有操作记录</small>}</>}
    </section>
    <footer><button className="muted-button" onClick={close}>关闭面板</button>
      {live.enabled?<button className="primary" onClick={()=>{live.stop();close()}}><Unplug/>停止本次控制</button>:
        <button className="primary" disabled={live.busy} onClick={async()=>{if(await live.start())close()}}>开启本次会话</button>}
    </footer>
  </Dialog>
}
