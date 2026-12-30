import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {PanelLeftClose,PanelRightClose,PanelLeftOpen,PanelRightOpen,Columns3,Minus,Plus,RotateCcw} from 'lucide-react'
import {IconButton} from './shared'

type Edge='left'|'right'|'bottom'
type Layout={left:number;right:number;bottom:number;library:boolean;options:boolean}
const blank:Layout={left:0,right:0,bottom:0,library:true,options:true}
const labels={left:'组件库宽度',right:'参数栏宽度',bottom:'时间线高度'}
function measure(){
  return {width:window.innerWidth,height:window.innerHeight}
}
function read(){
  try{
    const raw=JSON.parse(localStorage.getItem('vm.layout3')||'{}')
    const values={...blank}
    for(const k of ['left','right','bottom'] as const)if(Number.isFinite(raw[k]))values[k]=raw[k]
    for(const k of ['library','options'] as const)if(typeof raw[k]==='boolean')values[k]=raw[k]
    return values
  }catch{return blank}
}
const bound=(v:number,a:number,b:number)=>Math.round(Math.max(a,Math.min(v,b)))
export function useDock(){
  const [layout,set]=useState(read)
  const [{width:w,height:h},resize]=useState(measure)
  const [stageH,resizeStage]=useState(0)
  const [open,toggle]=useState(false)
  useLayoutEffect(()=>{
    const measureNow=()=>{resize(measure());resizeStage(document.querySelector('.stage')?.clientHeight||0)}
    const observer=new ResizeObserver(measureNow)
    const stage=document.querySelector('.stage')
    if(stage)observer.observe(stage)
    window.addEventListener('resize',measureNow)
    measureNow()
    return ()=>{observer.disconnect();window.removeEventListener('resize',measureNow)}
  },[])
  useEffect(()=>{const id=setTimeout(()=>{try{localStorage.setItem('vm.layout3',JSON.stringify(layout))}catch{}},120)
    return ()=>clearTimeout(id)
  },[layout])
  useEffect(()=>{
    if(!open)return
    const click=(e:Event)=>{if(!(e.target as HTMLElement).closest('.layout-settings'))toggle(false)}
    const esc=(e:KeyboardEvent)=>{if(e.key==='Escape')toggle(false)}
    document.addEventListener('pointerdown',click);window.addEventListener('keydown',esc)
    return ()=>{document.removeEventListener('pointerdown',click);window.removeEventListener('keydown',esc)}
  },[open])
  const compact=w<1111,wide=w>1240
  const min={left:compact?221:243,right:compact?259:278,bottom:h<590?100:h<801?124:142}
  const room=w-(w<1111?432:496)
  const maxLeft=Math.min(510,room-(layout.options?min.right:0))
  const left=layout.library?bound(layout.left||(wide?bound(w*.208,266,330):compact?222:249),min.left,maxLeft):0
  const right=layout.options?bound(layout.right||(wide?bound(w*.218,292,350):compact?260:277),min.right,Math.min(540,room-left)):0
  const max={left:Math.min(510,room-right),right:Math.min(540,room-left),bottom:Math.max(min.bottom,(stageH||h-66)-Math.max(230,Math.round(h*.32)))}
  const bottom=bound(layout.bottom||h*.246,min.bottom,max.bottom)
  const size={left,right,bottom}
  const css={'--dock-left':left+'px','--dock-right':right+'px','--dock-time':bottom+'px'} as React.CSSProperties
  const update=(edge:Edge,n:number)=>set(l=>({...l,[edge]:n===-1?0:bound(n,min[edge],max[edge])}))
  const handle=(edge:Edge)=><Splitter key={edge} {...{edge,update,value:size[edge],min:min[edge],max:max[edge]}}/>
  const settings=<div className="layout-settings popover-anchor">
    <IconButton label="工作区布局" aria-expanded={open} onClick={()=>toggle(!open)}><Columns3/></IconButton>
    {open&&<div className="popover layout-popover">
      <button onClick={()=>set({...layout,library:!layout.library})}>{layout.library?<PanelLeftClose/>:<PanelLeftOpen/>}{layout.library?'收起组件库':'展开组件库'}</button>
      <button onClick={()=>set({...layout,options:!layout.options})}>{layout.options?<PanelRightClose/>:<PanelRightOpen/>}{layout.options?'收起参数栏':'展开参数栏'}</button>
      {(['left','right','bottom'] as const).filter(k=>size[k]>0).map(k=><div key={k}>
        <span>{labels[k]}</span><IconButton label={'减小'+labels[k]} onClick={()=>update(k,size[k]-20)}><Minus/></IconButton>
        <span>{size[k]}</span><IconButton label={'增大'+labels[k]} onClick={()=>update(k,size[k]+20)}><Plus/></IconButton>
      </div>)}
      <button onClick={()=>{set(blank);toggle(false)}}><RotateCcw/>恢复默认布局</button>
    </div>}
  </div>
  return {css,settings,library:layout.library,options:layout.options,handle,show:(which:'library'|'options')=>set(prev=>prev[which]?prev:{...prev,[which]:true})}
}
function Splitter({edge,value,min,max,update}:{edge:Edge;value:number;min:number;max:number;update:(e:Edge,n:number)=>void}){
  const anchor=useRef<{coord:number;value:number}|undefined>(undefined)
  const bottom=edge==='bottom'
  const sign=edge==='left'?1:-1
  const label=labels[edge]
  const [active,drag]=useState(false)
  return <div role="separator" tabIndex={0} className={'splitter split-'+edge+(active?' dragging':'')} title={'拖动调节'+label+' · 双击复原'}
    aria-orientation={bottom?'horizontal':'vertical'} aria-label={label} aria-valuemin={min} aria-valuemax={Math.max(max,min)} aria-valuenow={value} aria-valuetext={value+' 像素'}
    onKeyDown={e=>{
      const key=e.key,inc=e.shiftKey?36:10
      let n
      if(key===(bottom?'ArrowUp':'ArrowLeft'))n=value-inc*sign
      if(key===(bottom?'ArrowDown':'ArrowRight'))n=value+inc*sign
      if(key==='Home')n=min
      if(key==='End')n=max
      if(key==='Enter')n=-1
      if(n!=null){e.preventDefault();e.stopPropagation();update(edge,n)}
    }} onDoubleClick={()=>update(edge,-1)}
    onPointerDown={e=>{
      if(e.button!==0||!e.isPrimary)return
      anchor.current={coord:bottom?e.clientY:e.clientX,value};drag(true)
      e.currentTarget.setPointerCapture(e.pointerId)
    }} onPointerMove={e=>{
      if(!anchor.current||!e.currentTarget.hasPointerCapture(e.pointerId))return
      update(edge,anchor.current.value+sign*((bottom?e.clientY:e.clientX)-anchor.current.coord))
    }} onLostPointerCapture={()=>{anchor.current=undefined;drag(false)}}>
    <i/>{active&&<span>{value} px</span>}
  </div>
}
