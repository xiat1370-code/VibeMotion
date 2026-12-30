import {useRef,type ReactNode,type PointerEvent} from 'react'
import {Diamond,RotateCcw,LocateFixed} from 'lucide-react'
import {blends,transitions,timeDefaults,easings,valueAt} from '../../packages/renderer/motion.mjs'
import type {Layer,Manifest,Ease,PatchLayer,Timing} from './types'
import {Select,Section,IconButton,NumberField,FieldRow} from './shared'
import {limits,useTime,propertyEdit,toggleKey,currentKey,quantize,type Clock} from './animation'

export type AnimProps={layer:Layer;m:Manifest;edit:PatchLayer;clock:Clock}
export function CurveEditor({value='linear',label,change}:{value?:Ease;label:string;change:(v:Ease)=>void}){
  const svg=useRef<SVGSVGElement>(null)
  const curve:Ease=Array.isArray(value)?value:[.33,.02,.67,.98]
  const alter=(i:number,x:number,y:number)=>{
    const c=[...curve] as [number,number,number,number]
    c[i]=quantize(x,0,1,.01);c[i+1]=quantize(y,-.5,1.5,.01)
    change(c)
  }
  function point(e:PointerEvent<SVGCircleElement>,i:number){
    if(!e.currentTarget.hasPointerCapture(e.pointerId))return
    const r=svg.current!.getScreenCTM()!
    const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(r.inverse())
    alter(i,(q.x-14)/172,(136-q.y)/96)
  }
  return <>
    <FieldRow title={label}><Select label={label} options={{...easings,custom:'自定义贝塞尔'}}
      value={typeof value==='string'?value:'custom'} onChange={x=>change(x==='custom'?curve:x)}/></FieldRow>
    {Array.isArray(value)&&<div className="curve-editor">
      <svg ref={svg} role="img" aria-label="拖动控制点调整缓动曲线" viewBox="0 0 200 176">
        <path d="M14 40H186V136H14ZM14 88H186M100 40V136" fill="none" stroke="currentColor" opacity=".19"/>
        <path d={`M14 136 C${14+curve[0]*172} ${136-curve[1]*96} ${14+curve[2]*172} ${136-curve[3]*96} 186 40`} fill="none" stroke="var(--accent)" strokeWidth="2"/>
        {[0,2].map(i=><g key={i}>
          <path d={`M${i?186:14} ${i?40:136}L${14+curve[i]*172} ${136-curve[i+1]*96}`} stroke="currentColor" opacity=".7"/>
          <circle cx={14+curve[i]*172} cy={136-curve[i+1]*96} r="6" fill="var(--accent)" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e=>point(e,i)}/>
        </g>)}
      </svg>
      <div className="curve-values">{curve.map((v,i)=><label key={i}>{['X1','Y1','X2','Y2'][i]}
        <NumberField label={label+'控制点'+(i+1)} min={i%2?-.5:0} max={i%2?1.5:1} value={v} step={.01}
          onChange={n=>alter(i-i%2,i%2?curve[i-1]:n,i%2?n:curve[i+1])}/></label>)}</div>
    </div>}
  </>
}

export function PropertyRow({clock,m,layer,edit,path,label,animated,children,reset,changed}:AnimProps&{
  path:string;label:string;animated:boolean;children:ReactNode;reset:()=>void;changed:boolean}){
  const keys=layer.tracks?.[path]
  const time=useTime(clock,!!keys)
  const active=!!keys&&!!currentKey(layer,path,time)
  return <div className={'field-row track-field'+(keys?' keyed':'')}>
    <span className="prop-caption">
      {animated&&<IconButton className={'diamond'+(active?' filled':'')} label={(active?'移除关键帧 ':'添加关键帧 ')+label}
        aria-pressed={active} onClick={()=>toggleKey(clock,layer,path,m,edit)}><Diamond/></IconButton>}
      <span title={label} className="property-label">{label}</span>
      {changed&&<IconButton label={'重置 '+label} className="prop-reset" onClick={reset}><RotateCcw/></IconButton>}
    </span>
    {children}
  </div>
}
export function Transforms(props:AnimProps){
  const {clock,m,layer,edit}=props
  const t=useTime(clock,!!Object.keys(layer.tracks||{}).length)
  function restore(keys:string[]){
    const next:Layer={...layer,tracks:{...layer.tracks},position:{...layer.position}}
    for(const k of keys){
      delete next.tracks![k]
      if(k==='blend')delete next.blend
      else if(k==='x'||k==='y')next.position[k]=0
      else Object.assign(next,{[k]:limits[k][1]})
    }
    edit(next)
  }
  return <Section title="变换" after={<IconButton label="重置图层变换" onClick={()=>restore([...Object.keys(limits),'blend'])}><RotateCcw/></IconButton>}>
    {Object.entries(limits).map(([path,[label,def,min,max,step,unit]])=>{
      const factor=unit==='%'&&!['x','y'].includes(path)?100:1
      const value=valueAt(layer,path,t,m.parameterSchema)
      return <PropertyRow {...props} key={path} path={path} label={label} animated changed={value!==def||!!layer.tracks?.[path]} reset={()=>restore([path])}>
        <NumberField label={label} min={min*factor} max={max*factor} step={step*factor} unit={unit} slider
          value={value*factor} onChange={v=>propertyEdit(clock,layer,path,v/factor,edit)}/>
      </PropertyRow>
    })}
    <FieldRow title="混合模式"><Select label="混合模式" options={blends} value={layer.blend||'source-over'} onChange={blend=>edit({blend})}/></FieldRow>
    <small>锚点按 1280 × 720 设计坐标计算。混合模式需要下层画面。</small>
  </Section>
}

export function TimingPanel({layer,edit,clock}:AnimProps){
  const t={...timeDefaults,...layer.motion}
  const span=layer.sourceDuration??(layer.end-layer.start)/((layer.sourceOut??1)-(layer.sourceIn??0))
  const change=(key:keyof Timing,v:Timing[keyof Timing])=>edit({motion:{...layer.motion,[key]:v}},layer.uid+'-motion-'+key)
  const numeric=(key:keyof Timing,label:string,min:number,max:number,step:number,unit:string)=>
    <FieldRow title={label}><NumberField label={label} value={t[key] as number} min={min} max={max} step={step} unit={unit}
      onChange={v=>change(key,v)}/></FieldRow>
  return <Section title="节奏与进退场" after={<IconButton label="重置节奏" onClick={()=>edit({motion:{}})}><RotateCcw/></IconButton>}>
    <div className="row-actions">
      <button className="muted-button" onClick={()=>clock.seek(layer.start)}><LocateFixed/>定位起点</button>
      <button className="muted-button" onClick={()=>clock.seek((layer.end+layer.start)/2)}>定位中段</button>
    </div>
    {numeric('delay','延迟',0,Math.min(300,Math.max(0,Math.floor((span-.00001)*100)/100)),.01,'s')}
    {numeric('cycles','周期内次数',1,100,1,'次')}
    <FieldRow title="播放方向"><Select label="播放方向" value={t.direction} onChange={v=>change('direction',v)}
      options={{normal:'正向',reverse:'倒放',alternate:'往返'}}/></FieldRow>
    <CurveEditor label="时间缓动" value={t.curve} change={v=>change('curve',v)}/>
    <FieldRow title="进场"><Select label="进场" options={transitions} value={t.enter} onChange={v=>change('enter',v)}/></FieldRow>
    {t.enter!=='none'&&numeric('attack','进场时长',0,Math.min(span,300),.01,'s')}
    <FieldRow title="退场"><Select label="退场" options={transitions} value={t.exit} onChange={v=>change('exit',v)}/></FieldRow>
    {t.exit!=='none'&&numeric('release','退场时长',0,Math.min(span,300),.01,'s')}
    {([t.enter,t.exit].some(x=>!['none','fade'].includes(x)))&&numeric('strength','进退幅度',0,300,1,'%')}
    <small>周期内次数会加快动作。要保持原速，请在“图层”里延长结束时间。</small>
  </Section>
}
