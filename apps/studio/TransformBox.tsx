import {useLayoutEffect,useRef,useState,type PointerEvent} from 'react'
import {RotateCw,Move} from 'lucide-react'
import type {Layer,Manifest,Commit,Scene} from './types'
import {evaluate,editAt,sampled} from '../../packages/renderer/motion.mjs'
import {clamp} from '../../packages/renderer/math.mjs'
import {useTime,type Clock} from './animation'
import {drag} from './Timeline'

type Props={layer:Layer;scene:Scene;m:Manifest;commit:Commit;clock:Clock}
export function TransformBox({layer,scene,m,commit,clock}:Props){
  const box=useRef<HTMLDivElement>(null)
  const t=useTime(clock)
  const [size,resize]=useState({width:1,height:1})
  useLayoutEffect(()=>{
    if(!box.current)return
    const ro=new ResizeObserver(([e])=>resize({width:e.contentRect.width,height:e.contentRect.height}))
    ro.observe(box.current)
    return()=>ro.disconnect()
  },[])
  const live=evaluate(layer,t,m.parameterSchema)?.layer as Layer|undefined
  const l=live||layer
  const abs=sampled(layer,t,m.parameterSchema) as Layer
  const unit=Math.min(size.width/1280,size.height/720)
  const ax=(l.anchorX||0)*unit,ay=(l.anchorY||0)*unit
  const cx=(l.position.x/100+.5)*size.width+ax,cy=(l.position.y/100+.5)*size.height+ay
  const zoomX=l.scale*(l.scaleX??1),zoomY=l.scale*(l.scaleY??1)
  const w=(Number(l.params.width)||({text:990,ui:610,scene:900,fx:1040})[m.category])*zoomX*unit
  const h=(m.category==='text'?Math.min(580,(Number(l.params.size)||140)*1.08):Number(l.params.height)||(m.id.includes('button')?155:440))*zoomY*unit
  const rotation=l.rotation||0
  const moveByKey=(e:React.KeyboardEvent)=>{
    const x=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
    const y=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0
    if(layer.locked||(!x&&!y)||e.altKey||e.metaKey||e.ctrlKey)return
    e.preventDefault();e.stopPropagation();clock.pause()
    const distance=e.shiftKey?10:1
    const next=x?editAt(layer,'x',clamp(abs.position.x+x*100*distance/scene.canvasSize.width,-150,150),t):
      editAt(layer,'y',clamp(abs.position.y+y*100*distance/scene.canvasSize.height,-150,150),t)
    commit({...scene,layers:scene.layers.map(a=>a.uid===layer.uid?next:a)},'nudge-'+layer.uid)
  }
  useLayoutEffect(()=>{box.current?.focus({preventScroll:true})},[])
  const handle=(e:PointerEvent,mode:'move'|'scale'|'rotate')=>{
    if(!box.current||layer.locked)return
    box.current.focus({preventScroll:true})
    const r=box.current.getBoundingClientRect(),id=crypto.randomUUID()
    const fromX=e.clientX,fromY=e.clientY,x=cx+r.left,y=cy+r.top
    const rad=Math.max(1,Math.hypot(fromX-x,fromY-y))
    const a0=Math.atan2(fromY-y,fromX-x)
    const frame=clock.time()
    clock.pause()
    drag(e,p=>{
      let next=layer
      function set(k:string,v:number,min:number,max:number){
        next=editAt(next,k,+clamp(v,min,max).toFixed(3),frame)
      }
      if(mode==='move'){
        const dx=p.clientX-fromX,dy=p.clientY-fromY
        let px=abs.position.x+100*dx/r.width,py=abs.position.y+100*dy/r.height
        if(p.shiftKey){if(Math.abs(dx)>Math.abs(dy))py=abs.position.y;else px=abs.position.x}
        set('x',!p.altKey&&Math.abs(px)<.7?0:px,-150,150)
        set('y',!p.altKey&&Math.abs(py)<.7?0:py,-150,150)
      }else if(mode==='scale')set('scale',abs.scale*Math.hypot(p.clientX-x,p.clientY-y)/rad,.05,5)
      else{
        const d=Math.atan2(p.clientY-y,p.clientX-x)-a0
        const angle=rotation+Math.atan2(Math.sin(d),Math.cos(d))*180/Math.PI
        set('rotation',p.shiftKey?Math.round(angle/15)*15:angle,-3600,3600)
      }
      commit({...scene,layers:scene.layers.map(a=>a.uid===layer.uid?next:a)},id)
    })
  }
  return <div className="transform-box" ref={box} tabIndex={0} role="group" aria-label="画布变换，按方向键微移，按住 Shift 加速" onKeyDown={moveByKey} onPointerDown={e=>handle(e,'move')}>
    {l.position.x===0&&<i className="guide-x"/>}{l.position.y===0&&<i className="guide-y"/>}
    <div className="handle-frame" style={{left:cx,top:cy,transform:'rotate('+rotation+'deg)'}}>
      <div className="handle-rect" style={{left:-w/2-ax*zoomX,top:-h/2-ay*zoomY,width:w,height:h}}>
        {['nw','ne','se','sw'].map(k=><i key={k} className={'scale-handle '+k} onPointerDown={e=>{e.stopPropagation();handle(e,'scale')}}/>)}
        <span className="turn-handle" title="旋转 · 按住 Shift 每次 15°" onPointerDown={e=>{e.stopPropagation();handle(e,'rotate')}}><RotateCw/></span>
      </div>
      <i className="origin-dot"/>
    </div>
    <small><Move/>{layer.name||m.name} · {Math.round(l.scale*100)}% · {+rotation.toFixed(1)}°</small>
  </div>
}
