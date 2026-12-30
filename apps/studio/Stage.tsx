import {useEffect,useRef,useState,useCallback,useMemo} from 'react'
import {
  Maximize2,Minimize2,Play,Pause,RotateCcw,Repeat2,Move,ChevronDown,Scaling,StepBack,StepForward,
  Info,Ruler,Frame,PanelTop,FolderOpen,MonitorPlay,Image as ImageIcon,Check,EyeOff,Expand
} from 'lucide-react'
import {defaults} from '../../packages/renderer/project.mjs'
import {demoBackdrop} from '../../packages/renderer/backdrop.mjs'
import {Timeline} from './Timeline'
import type {Clock} from './animation'
import {TransformBox} from './TransformBox'
import {fmtTime,errorText,IconButton,assetFrom,typeIcon,Select} from './shared'
import type {Scene,Manifest,LibraryData,Layer,Player,Commit,Notify} from './types'

export type Playback={time:number;play:boolean}
type Props={
  clock:Clock;assets:()=>void;comparing:boolean;divider:React.ReactNode;
  library:LibraryData;scene:Scene;m:Manifest;layer:Layer;commit:Commit;notify:Notify;select:(id:string)=>void
  intent:Playback;solo:boolean;clearSolo:()=>void;add:()=>void;configure:()=>void;info:()=>void
  reduced:boolean;setReduced:(v:boolean)=>void;setEditing:(stay?:boolean)=>void
}
import {previewMat} from '../../packages/renderer/contrast.mjs'
const swatches={transparent:'透明背景',black:'黑色背景',board:'透明棋盘格',white:'白色背景',color:'自定义背景',image:'导入背景图'}
const measures={'16:9':[1920,1080],'9:16':[1080,1920],'1:1':[1080,1080]} as const
function ratioName(s:Scene){
  const {width,height}=s.canvasSize
  return Object.entries(measures).find(([,size])=>width*size[1]===height*size[0])?.[0]||'自定义'
}
export function Stage({clock,assets:manageAssets,comparing,divider,library,scene,m,layer,intent,solo,clearSolo,commit,notify,select,add,configure,info,
  reduced,setReduced,setEditing}:Props) {
  const canvas=useRef<HTMLCanvasElement>(null),stage=useRef<HTMLElement>(null),playhead=useRef<HTMLDivElement>(null)
  const current=useRef<HTMLSpanElement>(null),scrub=useRef<HTMLInputElement>(null),file=useRef<HTMLInputElement>(null)
  const jump=useRef(false),pointed=useRef<HTMLElement|null>(null)
  const player=useRef<Player|null>(null),selection=useRef({id:layer.uid,triggers:m.supportedTriggers})
  selection.current={id:layer.uid,triggers:m.supportedTriggers}
  const [ready,setReady]=useState(false),[playing,setPlaying]=useState(false),[error,setError]=useState('')
  const [fullscreen,setFull]=useState(false),[loop,setLoop]=useState(true)
  const [quality,setQuality]=useState('720'),[menu,setMenu]=useState('')
  const [grid,gridOf]=useState(()=>localStorage.getItem('vm.guides')==='true')
  const [safe,safeOf]=useState(()=>localStorage.getItem('vm.safe')==='true')
  const [ruler,rulerOf]=useState(()=>localStorage.getItem('vm.ruler')==='true')
  useEffect(()=>{
    localStorage.setItem('vm.guides',String(grid));localStorage.setItem('vm.safe',String(safe));localStorage.setItem('vm.ruler',String(ruler))
  },[grid,safe,ruler])
  const [board,setBoard]=useState(false),[transform,showTransform]=useState(false)
  const {width,height}=scene.canvasSize
  const {duration,fps}=scene.timeline
  const aspect=width/height
  const view=useMemo(()=>{
    const local=solo?{...scene,layers:[{...layer,visible:true}]}:scene
    if(!comparing)return local
    const tracks=Object.fromEntries(Object.entries(layer.tracks||{}).filter(([k])=>!k.startsWith('params.')))
    return {...local,layers:local.layers.map(l=>l.uid===layer.uid?{...l,params:defaults(m),tracks}:l)} as Scene
  },[solo,scene,layer,m,comparing])
  const initial=useRef(view)
  const options=useRef({loop:true,workArea:true,previewFps:30,onFrame:(t:number)=>{
    clock.update(t,player.current?.playing)

    const max=player.current?.project.timeline.duration||1
    if(current.current)current.current.textContent=fmtTime(t)
    if(scrub.current){
      scrub.current.value=String(t)
      scrub.current.setAttribute('aria-valuetext',fmtTime(t)+' / '+fmtTime(max))
    }
    if(playhead.current)playhead.current.style.left=(100*t/max)+'%'
    if(t>=(player.current?.project.timeline.workArea?.[1]??max)&&player.current?.playing&&!options.current.loop)setPlaying(false)
  },onError:(e:Error)=>{setPlaying(false);setError(errorText(e))}})
  options.current.loop=loop
  options.current.previewFps=quality==='full'?fps:Math.min(fps,quality==='360'?24:30)
  const pause=useCallback(()=>{player.current?.pause();clock.update(player.current?.time??0);setPlaying(false)},[clock])
  const play=useCallback(()=>{
    if(!player.current){jump.current=!jump.current;return}
    showTransform(false);player.current.play();setPlaying(true)
  },[])
  const toggle=useCallback(()=>player.current?.playing?pause():play(),[pause,play])
  const seek=useCallback((time:number)=>{pause();player.current?.setTime(time)},[pause])
  const step=useCallback((dir:number)=>{
    const frame=(player.current?.time||0)*fps
    seek((dir>0?Math.floor(frame+1e-7)+1:Math.ceil(frame-1e-7)-1)/fps)
  },[seek,fps])
  clock.pause=pause
  clock.play=play
  clock.playing=()=>player.current?.playing||false
  clock.seek=seek
  useEffect(()=>{showTransform(false)},[intent,layer.uid])
  useEffect(()=>{if(scene.timeline.workArea)setLoop(true)},[scene.timeline.workArea])
  useEffect(()=>{
    let active=true,unbind:(()=>void)|undefined
    const draw=async()=>{
      if(!window.VibeMotion)throw Error('本地渲染模块加载失败，请重启工作台')
      const c=canvas.current!
      const p=await window.VibeMotion.mount(c,initial.current,options.current)
      if(!active){p.dispose();return}
      player.current=p
      unbind=window.VibeMotion.bindInteractions(c,p,{layer:()=>selection.current.id,triggers:()=>selection.current.triggers})
      setReady(true)
    }
    draw().catch(e=>setError(errorText(e)))
    const change=()=>setFull(!!document.fullscreenElement)
    const hide=()=>{if(document.hidden)pause()}
    document.addEventListener('fullscreenchange',change)
    document.addEventListener('visibilitychange',hide)
    window.addEventListener('vm-hide',pause)
    return ()=>{active=false;unbind?.();player.current?.dispose();player.current=null
      document.removeEventListener('fullscreenchange',change);document.removeEventListener('visibilitychange',hide);window.removeEventListener('vm-hide',pause)}
  },[pause])
  useEffect(()=>{
    const p=player.current
    if(!ready||!p)return
    const factor=quality==='full'?1:Math.min(1,Number(quality)/Math.min(width,height))
    try{p.resize(width*factor,height*factor)}
    catch(e){setError(errorText(e))}
  },[width,height,quality,ready])
  useEffect(()=>{
    if(!ready)return
    let active=true
    player.current?.setProject(view).then(()=>{if(active)setError('')}).catch(e=>{if(active){pause();setError(errorText(e))}})
    return ()=>{active=false}
  },[ready,view,pause])
  useEffect(()=>{
    const p=player.current
    if(!ready||!p)return
    p.setPointer(null)
    p.pause()
    p.setTime(intent.time)
    if((intent.play&&!reduced)!==jump.current){p.play();setPlaying(true)}else setPlaying(false)
    jump.current=false
  },[intent,ready]) // time changes only on explicit navigation or reset
  useEffect(()=>{if(reduced)pause()},[reduced,pause])
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if(e.key==='Tab')pointed.current=null
      const target=e.target as HTMLElement
      if(e.defaultPrevented||e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey||
        document.querySelector('dialog[open]')||target.closest?.('input:not([type=range]),select,textarea,[contenteditable]:not([contenteditable=false]),a[href]'))return
      const control=target.closest?.('button,[role=button],[role=switch],summary')
      if(control&&pointed.current!==control)return
      if(e.code==='Space'||e.key===' '){
        e.preventDefault();if(!e.repeat)toggle()
        return
      }
      if(target.closest?.('button,input,[role=separator],[role=slider]'))return
      if(e.code==='KeyG'&&!e.repeat){gridOf(v=>!v);return}
      if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();step(e.code==='ArrowLeft'?-1:1)}
      if(e.code==='Home')seek(0)
      if(e.code==='Escape'){setMenu('');showTransform(false)}
    }
    const close=(e:Event)=>{
      const el=e.target as HTMLElement
      pointed.current=el.closest('button,[role=button],[role=switch],summary')
      if(!el.closest('.popover-anchor'))setMenu('')
    }
    window.addEventListener('keydown',key);window.addEventListener('pointerdown',close)
    return()=>{window.removeEventListener('keydown',key);window.removeEventListener('pointerdown',close)}
  },[toggle,step,seek])
  const showMenu=(k:string)=>setMenu(menu===k?'':k)
  const background=scene.backgroundMode==='image'?'image':scene.backgroundMode==='color'?
    (scene.backgroundColor.toLowerCase()==='#ffffff'?'white':scene.backgroundColor==='#000000'?'black':'color'):board?'board':'transparent'
  const chooseBackground=(key:string)=>{
    if(key==='image'){file.current?.click();setMenu('');return}
    setBoard(key==='board')
    const backgroundMode=key==='board'||key==='transparent'?'transparent':'color'
    const backgroundColor=key==='white'?'#FFFFFF':key==='black'?'#000000':key==='color'?(/^#(FFFFFF|000000)$/i.test(scene.backgroundColor)?'#325382':scene.backgroundColor):'#08090E'
    commit({...scene,backgroundMode,backgroundColor})
    if(key!=='color')setMenu('')
  }
  const CurrentIcon=typeIcon[m.category]
  return <section className="stage" ref={stage} aria-label="预览和时间轴">
    <div className="stage-toolbar">
      <button className="active-name" title={m.description} onClick={info}>
        <span className="type-mark"><CurrentIcon/></span><b>{m.name}</b><span>v{m.version}</span><Info/>
      </button>
      <div className="spacer"/>
      {solo&&<button className="link exit-solo" onClick={clearSolo}>退出独览</button>}
      <IconButton label="画布变换" title="画布变换 · 拖动位置，四角缩放，顶部旋转" aria-pressed={transform} disabled={layer.locked||!layer.visible} onClick={()=>{
        if(!transform){
          pause();player.current?.setPointer(null)
          if(clock.time()<layer.start||clock.time()>=layer.end)seek((layer.start+layer.end)/2)
          setEditing(true)
        }
        showTransform(!transform)
      }}><Move/></IconButton>
      <div className="popover-anchor">
        <button className="tool-label" aria-label="画布比例" aria-expanded={menu==='aspect'} onClick={()=>showMenu('aspect')}>
          <Scaling/>{ratioName(scene)}<ChevronDown/>
        </button>
        {menu==='aspect'&&<div className="popover">{Object.entries(measures).map(([label,[w,h]])=>
          <button key={label} onClick={()=>{commit({...scene,canvasSize:{width:w,height:h}});setMenu('')}}>{label}<small>{w} × {h}</small></button>)}
          <button onClick={()=>{configure();setMenu('')}}><Expand/> 自定义尺寸</button>
          <hr/>
          <button onClick={()=>gridOf(!grid)} aria-pressed={grid}><PanelTop/>三分线和中心线{grid&&<Check/>}</button>
          <button onClick={()=>safeOf(!safe)} aria-pressed={safe}><Frame/>安全区{safe&&<Check/>}</button>
          <button onClick={()=>rulerOf(!ruler)} aria-pressed={ruler}><Ruler/>像素标尺{ruler&&<Check/>}</button>
          <small>辅助线不会出现在导出画面中。</small>
        </div>}
      </div>
      <div className="popover-anchor">
        <button className="tool-label" aria-label="预览背景" aria-expanded={menu==='background'} onClick={()=>showMenu('background')}>
          <i style={{backgroundColor:background==='color'?scene.backgroundColor:undefined}} className={'swatch '+background}/>
          <span>背景</span><ChevronDown/>
        </button>
        {menu==='background'&&<div className="popover backgrounds">{Object.entries(swatches).map(([key,title])=>
          <button key={key} onClick={()=>chooseBackground(key)}>
            {key==='image'?<ImageIcon/>:<i className={'swatch '+key}/>} {title}{background===key&&<Check/>}
          </button>)}
          <button onClick={()=>{manageAssets();setMenu('')}}><FolderOpen/>项目素材</button>
          <button onClick={()=>{commit({...scene,assets:{...scene.assets,backdrop:demoBackdrop() as Scene['assets']['backdrop']},backgroundMode:'image'});setMenu('')}}><ImageIcon/>使用折射试片</button>
          {background==='color'&&<label className="swatch-label">背景色
            <input aria-label="画布背景色" type="color" value={scene.backgroundColor} onChange={e=>commit({...scene,backgroundColor:e.target.value},'backdrop')}/></label>}
          {scene.assets.backdrop&&<button onClick={()=>{commit({...scene,backgroundMode:'image'});setMenu('')}}>使用已导入的图片</button>}
          {scene.assets.backdrop&&<button onClick={()=>{const {backdrop,...assets}=scene.assets;void backdrop;commit({...scene,assets,backgroundMode:'transparent'});setMenu('')}}>移除图片</button>}
          <small>棋盘格仅供预览，透明导出会移除底图。</small>
        </div>}
      </div>
      <input hidden type="file" ref={file} aria-label="选择背景图" accept="image/jpeg,image/png,image/webp" onChange={async e=>{
        const img=e.target.files?.[0];e.target.value=''
        if(!img)return
        try{const backdrop=await assetFrom(img,'backdrop');commit({...scene,assets:{...scene.assets,backdrop},backgroundMode:'image'})}
        catch(e){notify(errorText(e),true)}
      }}/>
      <span className="vline"/>
      <IconButton label={fullscreen?'退出全屏':'全屏预览'} onClick={async()=>{
        try{if(fullscreen)await document.exitFullscreen();else await stage.current?.requestFullscreen()}
        catch(e){notify(errorText(e),true)}
      }}>{fullscreen?<Minimize2/>:<Maximize2/>}</IconButton>
    </div>
    <div className="viewport">
      <div className={'canvas-wrap '+(background==='board'?'board':'')} style={{'--aspect':aspect,backgroundColor:background==='transparent'&&m.tags.usage?.includes('个人组件')&&scene.layers.length===1?previewMat(m.parameterSchema,layer.params):undefined} as React.CSSProperties}>
        <canvas width={960} height={540} ref={canvas} tabIndex={0} role={m.supportedTriggers.includes('click')?'button':'img'} aria-label={m.name+'动画预览'}
          style={{touchAction:m.supportedTriggers.includes('scroll')?'none':'pan-y',cursor:m.supportedTriggers.includes('click')?'pointer':'default'}} />
        {(grid||safe||ruler)&&<div className="vm-guides" aria-hidden="true">
          {grid&&<><i className="guide-thirds"/><i className="guide-centers"/></>}
          {safe&&<><i className="guide-safe action"/><i className="guide-safe title"/></>}
          {ruler&&<>{[0,.25,.5,.75,1].map(n=><small key={'x'+n} className="ruler-x" style={{left:n*100+'%',transform:'translateX(-'+n*100+'%)'}}>{Math.round(n*width)}</small>)}
            {[.25,.5,.75,1].map(n=><small key={'y'+n} className="ruler-y" style={{top:n*100+'%',transform:'translateY(-'+n*100+'%)'}}>{Math.round(n*height)}</small>)}</>}
        </div>}
        {comparing&&<span className="comparison-label">原始参数 · 同一帧</span>}
        {ready&&transform&&!layer.locked&&layer.visible&&<TransformBox {...{clock,scene,layer,m,commit}}/>}
        {!ready&&!error&&<div className="frame-alert">载入字体与图层…</div>}
        {error&&<div className="frame-alert error" role="alert">{error}</div>}
        {!layer.visible&&!solo&&<span className="hidden-hint"><EyeOff/> 当前层已隐藏</span>}
      </div>
    </div>
    {divider}
    <div className="transport">
      <div className="clock"><span ref={current}>{fmtTime(intent.time)}</span><b>/</b>{fmtTime(duration)}</div>
      <div className="playback">
        <IconButton label="重播" onClick={()=>{seek(0);play()}}><RotateCcw/></IconButton>
        <IconButton label="上一帧" className="frame-step" onClick={()=>step(-1)}><StepBack/></IconButton>
        <IconButton label={playing?'暂停':'播放'} className="play-main" onClick={toggle}>{playing?<Pause/>:<Play/>}</IconButton>
        <IconButton label="下一帧" className="frame-step" onClick={()=>step(1)}><StepForward/></IconButton>
        <IconButton label="循环播放" aria-pressed={loop} onClick={()=>setLoop(!loop)}><Repeat2/></IconButton>
      </div>
      <div className="quality">
        <IconButton label={reduced?'启用自动预览':'关闭自动预览'} aria-pressed={reduced} onClick={()=>setReduced(!reduced)}>
          {reduced?<EyeOff/>:<MonitorPlay/>}
        </IconButton>
        <Select label="预览画质" options={{'360':'流畅 360p','720':'高清 720p','full':'原始尺寸'}} value={quality} onChange={setQuality}/>
      </div>
    </div>
    <Timeline {...{scene,layer,m,library,clock,commit,notify,select,configure,add,setEditing,step,scrub,playhead}}/>
  </section>
}

