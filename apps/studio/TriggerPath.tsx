import {useRef,useState,type PointerEvent} from 'react'
import {ChevronLeft,ChevronRight,Plus,Minus,LocateFixed} from 'lucide-react'
import {sampleCurve} from '../../packages/renderer/math.mjs'
import {curveNames} from '../../packages/renderer/project.mjs'
import {evaluate} from '../../packages/renderer/motion.mjs'
import {FieldRow,NumberField,Select,IconButton} from './shared'
import type {Layer} from './types'
import type {AnimProps} from './MotionUI'

type Path=Exclude<Layer['triggerCurve'],string>
type Point=Path[number]
const round=(v:number)=>Number(v.toFixed(5))
const position=(v:number)=>round(Math.max(-1,Math.min(1,v)))
function seed(kind:string):Path{
  const times=kind==='still'?[0,.5,1]:kind==='click'?[0,.125,.25,.34,.39,.43,.47,.53,.625,.75,.875,1]:Array.from({length:13},(_,i)=>round(i/12))
  return times.map(t=>{
    const {x,y,press,scroll}=sampleCurve(kind,t)
    return {t,x:round(x),y:round(y),press:round(press),scroll:round(scroll)}
  })
}

// Find the nearest visible occurrence in a trimmed, variable-speed layer.
// A point on this path belongs to a single cycle, even if it plays in reverse.
function locate({clock,m,layer}:AnimProps,at:number){
  clock.pause()
  const start=layer.start,end=layer.end
  const now=clock.time(),steps=256
  let best=Infinity,time=now
  const tryTime=(v:number)=>{
    const phase=evaluate(layer,v,m.parameterSchema)?.phase
    if(phase==null)return
    const distance=Math.abs(phase-at)+.0002*Math.abs(v-now)/(end-start)
    if(distance<best){best=distance;time=v}
  }
  for(let i=0;i<=steps;i++)tryTime(start+(end-start)*i/steps)
  let increment=(end-start)/steps
  for(let i=0;i<9;i++){
    increment/=2
    const center=time
    tryTime(Math.max(start,center-increment))
    tryTime(Math.min(end,center+increment))
  }
  if(Number.isFinite(best))clock.seek(time)
}

export function TriggerPath(props:AnimProps){
  const {m,layer,edit,clock}=props
  const [index,select]=useState(0)
  const svg=useRef<SVGSVGElement>(null)
  const path=layer.triggerCurve
  const selector=<FieldRow title="触发曲线"><Select label="触发曲线" value={typeof path==='string'?path:'custom'}
    options={{...curveNames,custom:'自定义路径'}} onChange={v=>{
      select(0)
      if(v==='custom'&&typeof path==='string')edit({triggerCurve:seed(path)})
      else if(v!=='custom')edit({triggerCurve:v})
    }}/></FieldRow>
  if(typeof path==='string')return selector
  const i=Math.min(index,path.length-1),current=path[i],last=path.length-1
  const low=path[i-1]?.t??0,high=path[i+1]?.t??1
  const isInner=i>0&&i<last
  const hover=m.supportedTriggers.includes('hover'),click=m.supportedTriggers.includes('click'),scroll=m.supportedTriggers.includes('scroll')
  const choose=(k:number)=>{select(k);locate(props,path[k].t)}
  const set=(k:number,patch:Partial<Point>,group:string)=>{
    clock.pause()
    edit({triggerCurve:path.map((p,j)=>j===k?{...p,...patch}:p)},'path-'+k+'-'+group)
  }
  const before=i===last?i-1:i
  const mid=round((path[before].t+path[before+1].t)/2)
  const add=()=>{
    const {x,y,press,scroll}=sampleCurve(path,mid)
    const point={t:mid,x:round(x),y:round(y),press:round(press),scroll:round(scroll)}
    const next=path.slice()
    next.splice(before+1,0,point)
    edit({triggerCurve:next})
    select(before+1)
    locate(props,mid)
  }
  function drag(e:PointerEvent<SVGCircleElement>,k:number){
    if(!e.currentTarget.hasPointerCapture(e.pointerId))return
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse())
    set(k,{x:position((pt.x-128)/116),y:position((pt.y-74)/62)},'xy')
  }
  const fields=(key:keyof Point,label:string,min:number,max:number)=>
    <FieldRow title={label}><NumberField label={'路径'+label} min={min} max={max} step={.01} slider unit="%" value={current[key]*100}
      onChange={v=>set(i,{[key]:round(v/100)},key)}/></FieldRow>
  return <>{selector}<div className="trigger-path">
    <div className="trigger-steps">
      <IconButton label="上一个路径点" disabled={!i} onClick={()=>choose(i-1)}><ChevronLeft/></IconButton>
      <output>{i+1} / {path.length}</output>
      <IconButton label="下一个路径点" disabled={i===last} onClick={()=>choose(i+1)}><ChevronRight/></IconButton>
      <span className="spacer"/>
      <IconButton label="定位路径点" onClick={()=>choose(i)}><LocateFixed/></IconButton>
      <IconButton label="插入路径点" disabled={path.length>=200||mid<=path[before].t||mid>=path[before+1].t} onClick={add}><Plus/></IconButton>
      <IconButton label="删除路径点" disabled={!isInner} onClick={()=>{
        edit({triggerCurve:path.filter((_,k)=>k!==i)})
        choose(i-1)
      }}><Minus/></IconButton>
    </div>
    {(hover||click)&&<svg viewBox="0 0 256 148" ref={svg} role="img" aria-label="画布内的指针路径，可拖动控制点">
      <path d="M12 12H244V136H12ZM12 74H244M128 12V136" fill="none" stroke="currentColor" opacity=".22"/>
      <polyline points={path.map(p=>(128+116*p.x)+','+(74+62*p.y)).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="1.6"/>
      {path.map((p,k)=><circle key={k} cx={128+116*p.x} cy={74+62*p.y} r={k===i?6:4}
        fill={k===i?'var(--accent)':'#34323b'} stroke={k===i?'white':'var(--accent)'} strokeWidth={1.5}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);choose(k)}} onPointerMove={e=>drag(e,k)}/>)}
    </svg>}
    {isInner&&high-low>.0003?fields('t','周期位置',Math.floor(low*10000+1)/100,Math.ceil(high*10000-1)/100):
      <small>周期位置　{round(current.t*100)}%</small>}
    {(hover||click)&&<>{fields('x','水平',-100,100)}{fields('y','垂直',-100,100)}</>}
    {click&&fields('press','按下',0,100)}
    {scroll&&fields('scroll','滚动',0,100)}
    <small>拖动圆点调整路径，用箭头选点。位置按单次动作周期计算，重复或反向时一起生效。</small>
  </div></>
}
