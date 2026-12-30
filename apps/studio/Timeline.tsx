import {useState,useRef,useEffect,type PointerEvent as PE,type RefObject} from 'react'
import {ChevronDown,Clapperboard,Plus,ZoomIn,ZoomOut,Magnet,Repeat2,Copy,ClipboardPaste,Trash2,Diamond,ChevronLeft,ChevronRight,Lock,Maximize2,Minimize2,Scissors} from 'lucide-react'
import type {Scene,Layer,Manifest,LibraryData,Commit,Notify,Key,Ease} from './types'
import {useTime,useFocus,labelOf,currentKey,removeKey,retime,type Clock} from './animation'
import {fitClip,periodOf,cycleMarks,easings,timeOfKey,sourceTime,writeKey,deleteKey,windowOf} from '../../packages/renderer/motion.mjs'
import {typeIcon,IconButton,Select,refKey,NumberField} from './shared'
import {CurveEditor} from './MotionUI'
import {clamp} from '../../packages/renderer/math.mjs'

type Props={
  scene:Scene;layer:Layer;m:Manifest;library:LibraryData;clock:Clock;commit:Commit;notify:Notify
  select:(id:string)=>void;configure:()=>void;add:()=>void;setEditing:(stay?:boolean)=>void;step:(n:number)=>void
  scrub:RefObject<HTMLInputElement|null>;playhead:RefObject<HTMLDivElement|null>
}
type DragHandler=(p:PointerEvent)=>void
export function drag(e:PE,update:DragHandler,finish?:()=>void){
  if(e.button!==0||!e.isPrimary)return
  e.preventDefault()
  const ac=new AbortController(),opts={signal:ac.signal}
  const id=e.pointerId
  const done=()=>{ac.abort();finish?.()}
  window.addEventListener('pointermove',p=>{if(p.pointerId===id)update(p)},opts)
  window.addEventListener('pointerup',p=>{if(p.pointerId===id)done()},opts)
  window.addEventListener('pointercancel',done,opts)
  window.addEventListener('blur',done,opts)
}
const fmt=(n:number)=>+n.toFixed(3)
export function Timeline({scene,layer,m,library,clock,commit,select,configure,add,setEditing,step,scrub,playhead,notify}:Props){
  const {fps,duration}=scene.timeline
  const {width,height}=scene.canvasSize
  const [zoom,setZoom]=useState(1),[snap,snapTo]=useState(false),[trim,cut]=useState(false)
  const [large,expand]=useState(false),[region,showRegion]=useState(false),[curve,setCurve]=useState(false)
  const [copied,copy]=useState<{key:string;frame:Key}|null>(null)
  const scroller=useRef<HTMLDivElement>(null),surface=useRef<HTMLDivElement>(null)
  const [dragging,setDrag]=useState(false)
  const time=useTime(clock)
  const name=useFocus(clock),props=Object.keys(layer.tracks||{})
  const selected=props.includes(name)?name:props[0]
  const frames=layer.tracks?.[selected]||[]
  const active=currentKey(layer,selected,time)
  const label=selected?labelOf(selected,m):''
  const ticks=Math.round((duration<=4?6:duration<=8?8:10)*zoom)
  const area=scene.timeline.workArea
  const sorted=[...scene.layers].reverse()
  const pct=(t:number)=>100*t/duration+'%'
  const change=(l:Layer,group?:string)=>commit({...scene,layers:scene.layers.map(row=>row.uid===l.uid?l:row)},group)
  const position=(k:Key)=>timeOfKey(layer,k.at,time)
  const live=frames.filter(k=>position(k)>=layer.start-.00001&&position(k)<=Math.min(duration,layer.end)+.00001).sort((a,b)=>position(a)-position(b))
  const before=live.filter(k=>position(k)<time-.0001).at(-1),after=live.find(k=>position(k)>time+.0001)
  const goto=(k:Key)=>clock.seek(position(k))
  const replace=(k:Key,at:number,group?:string)=>{
    if(layer.locked)return
    if(Math.abs(at-k.at)<1e-8){if(group){clock.seek(position(k));change(layer,group)}return}
    if(frames.some(q=>q!==k&&Math.abs(q.at-at)<1e-6))return
    const next=writeKey(deleteKey(layer,selected,k.at),selected,at,k.value,k.ease)
    clock.seek(timeOfKey(layer,at,time));change(next,group)
  }
  function ease(v:Ease){
    if(active&&!layer.locked)change(writeKey(layer,selected,active.at,active.value,v),'curve'+layer.uid+selected+active.at)
  }
  function paste(){
    if(!copied||layer.locked||!selected||copied.key!==layer.uid+selected)return
    const at=sourceTime(layer,time)
    change(writeKey(layer,selected,at,copied.frame.value,copied.frame.ease))
    clock.seek(timeOfKey(layer,at,time))
  }
  function zoomTo(value:number){
    const el=scroller.current
    if(!el)return
    const previous=time/duration*el.scrollWidth-el.scrollLeft
    setZoom(clamp(value,1,12))
    requestAnimationFrame(()=>{el.scrollLeft=time/duration*el.scrollWidth-clamp(previous,0,el.clientWidth)})
  }
  useEffect(()=>{
    const el=scroller.current
    if(!el||dragging||zoom===1)return
    const pos=(time/duration)*el.scrollWidth-el.scrollLeft
    if(pos>el.clientWidth+1||pos<0)el.scrollLeft+=pos-el.clientWidth*.35
  },[time,duration,dragging,zoom])
  useEffect(()=>{setCurve(false)},[selected,layer.uid])
  useEffect(()=>{
    if(!curve&&!region)return
    const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setCurve(false);showRegion(false)}}
    const outside=(e:PointerEvent)=>{if(!(e.target as HTMLElement).closest('.timeline-float,.range-toggle,.curve-toggle')){setCurve(false);showRegion(false)}}
    window.addEventListener('keydown',close)
    window.addEventListener('pointerdown',outside)
    return()=>{window.removeEventListener('keydown',close);window.removeEventListener('pointerdown',outside)}
  },[curve,region])
  function setArea(a:number,b:number){
    if(a>=b){notify('循环终点需晚于起点',true);return}
    commit({...scene,timeline:{...scene.timeline,workArea:[a,b]}},'range')
    clock.seek(a)
  }
  function snapped(t:number,except?:string,edges=true){
    if(!snap)return t
    const targets=edges?[time,0,duration,...scene.layers.flatMap(l=>l.uid===except?[]:[l.start,l.end])]:[]
    const near=targets.sort((a,b)=>Math.abs(a-t)-Math.abs(b-t))[0]
    if(near!=null&&Math.abs(near-t)<duration*7/(surface.current?.clientWidth||700))return near
    return Math.round(t*fps)/fps
  }
  function pointAt(clientX:number) {
    const r=surface.current!.getBoundingClientRect()
    const t=clamp((clientX-r.left)/r.width)*duration
    clock.seek(clamp(snap?snapped(t,undefined,false):fmt(t),0,duration))
  }
  function moveClip(e:PE,l:Layer){
    if(e.button!==0)return
    const target=e.target as HTMLElement
    const edge=target.closest<HTMLElement>('[data-edge]')?.dataset.edge
    select(l.uid);setEditing(true)
    if(l.locked)return
    const width=surface.current!.getBoundingClientRect().width
    const [a,b]=windowOf(l),span=l.end-l.start,min=Math.min(1/fps,span)
    const crop=trim||e.altKey,extended=!!l.sourceDuration,stretch=e.shiftKey&&!crop
    const id=crypto.randomUUID()
    const begin=e.clientX
    let moved=false
    clock.pause()
    drag(e,p=>{
      if(!moved&&Math.abs(p.clientX-begin)<2)return
      setDrag(true);moved=true
      const delta=duration*(p.clientX-begin)/width
      let start=l.start,end=l.end
      if(!edge){
        const s=snapped(start+delta,l.uid),z=snapped(end+delta,l.uid)-span
        start=clamp(Math.abs(z-start-delta)<Math.abs(s-start-delta)?z:s,0,Math.max(0,duration-span))
        end=Math.min(duration,start+span)
      }else if(edge==='start'){
        start=clamp(snapped(start+delta,l.uid),crop?(extended?Math.max(0,start-(l.sourceOffset||0)):Math.max(0,start-a*span/(b-a))):0,Math.min(duration-min,end-min))
      }else{
        end=clamp(snapped(end+delta,l.uid),start+min,crop&&!extended?Math.min(duration,end+(1-b)*span/(b-a)):duration)
      }
      if(crop&&edge&&extended)change({...l,start,end,sourceOffset:Math.max(0,(l.sourceOffset||0)+start-l.start)},id)
      else if(crop&&edge)change({...l,start,end,
        sourceIn:clamp(a+(start-l.start)*(b-a)/span),sourceOut:clamp(b+(end-l.end)*(b-a)/span)},id)
      else if(edge&&!stretch)change(fitClip(l,start,end),id)
      else change(retime(l,start,end),id)
    },()=>setDrag(false))
  }
  function moveKey(e:PE,key:Key) {
    clock.select(selected)
    goto(key)
    if(layer.locked)return
    const id=crypto.randomUUID(),x=e.clientX,rect=surface.current!.getBoundingClientRect()
    drag(e,p=>{
      const t=clamp(snapped(position(key)+(p.clientX-x)/rect.width*duration,layer.uid,false),layer.start,layer.end)
      setDrag(true);replace(key,sourceTime(layer,t),id)
    },()=>setDrag(false))
  }
  return <div className={'timeline editor-time'+(large?' tall':'')}>
    <div className="timeline-title">
      <span><Clapperboard/>时间线</span>
      <button className="add-action" aria-label="添加图层" onClick={add}><Plus/><span>添加图层</span></button>
      <div className="time-tools">
        <IconButton label="时间吸附" aria-pressed={snap} onClick={()=>snapTo(!snap)}><Magnet/></IconButton>
        <IconButton label="裁剪模式" title="拖边保持原速 · Alt 裁剪 · Shift 等比变速" aria-pressed={trim} onClick={()=>cut(!trim)}><Scissors/></IconButton>
        <IconButton label="区间循环" className="range-toggle" aria-pressed={region||!!area} onClick={()=>{showRegion(!region);setCurve(false)}}><Repeat2/></IconButton>
        <i/>
        <IconButton label="缩小时间线" disabled={zoom<=1} onClick={()=>zoomTo(zoom/1.5)}><ZoomOut/></IconButton>
        <button className="zoom-fit" aria-label="适配时间线" onClick={()=>zoomTo(1)}>{+zoom.toFixed(1)}×</button>
        <IconButton label="放大时间线" disabled={zoom>=12} onClick={()=>zoomTo(zoom*1.5)}><ZoomIn/></IconButton>
        <IconButton label={large?'收起时间线':'展开时间线'} className="tall-toggle" onClick={()=>expand(!large)}>{large?<Minimize2/>:<Maximize2/>}</IconButton>
      </div>
      <div className="spacer"/>
      <button className="time-settings" onClick={configure} aria-label="时长与帧率">
        <span>{width} × {height}<b>·</b></span><span>{fps} FPS<b>·</b></span>{fmt(duration)} s<ChevronDown/></button>
    </div>
    {region&&<div className="timeline-float region" role="group" aria-label="循环预览范围">
      <strong>循环预览</strong>
      <div className="time-region"><NumberField label="区间起点" value={area?.[0]||0} min={0} step={.001} max={(area?.[1]??duration)-.001} unit="s"
        onChange={v=>setArea(v,area?.[1]??duration)}/><span>至</span>
        <NumberField label="区间终点" value={area?.[1]??duration} min={(area?.[0]??0)+.001} step={.001} max={duration} unit="s"
          onChange={v=>setArea(area?.[0]??0,v)}/></div>
      <div className="row-actions"><button className="muted-button" disabled={layer.start>=duration} onClick={()=>setArea(layer.start,Math.min(duration,layer.end))}>当前片段</button>
        <button className="link" onClick={()=>{const timeline={...scene.timeline};delete timeline.workArea;commit({...scene,timeline});showRegion(false)}}>清除区间</button></div>
      <small>预览将在区间内循环。导出时可选择“仅工作区”。</small>
    </div>}
    {selected&&<div className="track-tools">
      <Select label="关键帧属性" value={selected} options={Object.fromEntries(props.map(k=>[k,labelOf(k,m)]))} onChange={clock.select}/>
      <IconButton label="上一关键帧" disabled={!before} onClick={()=>before&&goto(before)}><ChevronLeft/></IconButton>
      <span className="key-count"><Diamond/>{live.length}</span>
      <IconButton label="下一关键帧" disabled={!after} onClick={()=>after&&goto(after)}><ChevronRight/></IconButton>
      {active?<><NumberField label="关键帧时间" value={position(active)} unit="s" min={layer.start} max={layer.end} step={.001}
        onChange={t=>replace(active,sourceTime(layer,t),'time-'+layer.uid+selected)}/>
        <button className="muted-button curve-toggle" disabled={!!layer.locked} aria-label="关键帧缓动" aria-pressed={curve}
          onClick={()=>{setCurve(!curve);showRegion(false)}}>{typeof active.ease==='object'?'贝塞尔':easings[active.ease as keyof typeof easings]||'线性'}<ChevronDown/></button>
        <IconButton label="复制关键帧" onClick={()=>{copy({key:layer.uid+selected,frame:active});notify('已复制，到同一轨道新位置粘贴')}}><Copy/></IconButton>
        <IconButton label="删除关键帧" disabled={!!layer.locked} onClick={()=>change(removeKey(layer,selected,active))}><Trash2/></IconButton></>:
        <small>点击菱形编辑 · 拖动改时间</small>}
      <IconButton label="粘贴关键帧" disabled={!!layer.locked||copied?.key!==layer.uid+selected} onClick={paste}><ClipboardPaste/></IconButton>
    </div>}
    {selected&&active&&curve&&<div className="timeline-float" role="group" aria-label="关键帧曲线">
      <CurveEditor label="出点缓动" value={active.ease} change={ease}/>
      <small>控制从此帧到下一帧的过渡。</small>
    </div>}
    <div className="time-scroll" ref={scroller}>
      <div className="tracks" ref={surface} style={{width:zoom*100+'%'}}>
        <div className="ruler" style={{'--n':ticks} as React.CSSProperties}>
          {Array.from({length:ticks+1},(_,i)=><span key={i} style={{left:(i/ticks*100)+'%'}}>{+(duration*i/ticks).toFixed(2)}s</span>)}
          <input ref={scrub} type="range" aria-label="时间轴定位" min={0} max={duration} step={.001} defaultValue={clock.time()}
            onInput={e=>clock.seek(+e.currentTarget.value)}
            onPointerDown={e=>{
              if(!e.isPrimary||e.button!==0)return
              e.preventDefault();e.currentTarget.focus({preventScroll:true})
              e.currentTarget.setPointerCapture(e.pointerId);pointAt(e.clientX)
            }}
            onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))pointAt(e.clientX)}}
            onKeyDown={e=>{
              if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
                e.preventDefault();step(e.key==='ArrowLeft'?-1:1)
              }
            }}/>
        </div>
        {area&&<div aria-hidden className="range-band" style={{left:pct(area[0]),width:pct(area[1]-area[0])}}/>}
        <div className="lanes">
          {sorted.map(l=>{
            const item=library.presets.find(x=>refKey(x)===refKey(l))!,Icon=typeIcon[item.category]
            const title=l.name||item.name
            if(l.start>=duration)return <button key={l.uid} className="outside-time" onClick={()=>{select(l.uid);setEditing()}}>{title} · 位于画布时长外，从 {fmt(l.start)} s 开始</button>
            const end=Math.min(l.end,duration),marks=cycleMarks(l,duration)
            const repeats=(end-l.start)/periodOf(l)
            return <div key={l.uid} className="lane-group">
              <div className="lane">
                <button aria-pressed={l.uid===layer.uid} className={'clip '+(!l.visible?'disabled ':'')+(l.locked?'locked':'')}
                  style={{left:pct(l.start),width:pct(end-l.start)}} onPointerDown={e=>moveClip(e,l)}
                  onClick={()=>{select(l.uid);setEditing()}} title={title+' · '+fmt(l.start)+' – '+fmt(l.end)+' s · 拖边保持原速，Alt 裁剪，Shift 变速'}>
                  {!l.locked&&<i data-edge="start"/>}
                  {marks.map(t=><em key={t} style={{left:100*(t-l.start)/(end-l.start)+'%'}} className="cycle-mark"/>)}
                  {l.locked?<Lock/>:<Icon/>}<span>{title}</span><small>{repeats>1.001&&(l.playback==='loop'?'循环 ×'+fmt(repeats)+' · ':l.playback==='hold'?'定格 · ':'往返 · ')}{fmt(end-l.start)} s{l.end>duration?'…':''}</small>
                  {!l.locked&&<i data-edge="end"/>}
                </button>
              </div>
              {l.uid===layer.uid&&selected&&<div className="key-lane" aria-label={label+'关键帧轨道'}>
                <div className="key-line" style={{left:pct(l.start),width:pct(end-l.start)}}/>
                {live.map((k,i)=><button type="button" aria-label={label+'关键帧 '+(i+1)} key={i} className="key-dot" aria-pressed={active===k}
                  style={{left:pct(position(k))}} title={label+' · '+fmt(position(k))+'s · '+k.value}
                  onPointerDown={e=>moveKey(e,k)}
                  onClick={e=>{if(!e.detail)goto(k)}}
                  onKeyDown={e=>{
                    if(layer.locked)return
                    if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();change(removeKey(layer,selected,k))}
                    if(['ArrowLeft','ArrowRight'].includes(e.key)){
                      e.preventDefault();replace(k,sourceTime(layer,position(k)+(e.key==='ArrowRight'?1:-1)/fps))
                    }
                  }}><Diamond/></button>)}
              </div>}
            </div>
          })}
        </div>
        <div className="playhead" ref={playhead} style={{left:pct(clock.time())}}/>
      </div>
    </div>
  </div>
}
