import {useState,useRef,useEffect,useMemo,type MouseEvent} from 'react'
import {ArrowUp,ChevronDown,MousePointer2,Scan,Pause,Play,RotateCcw,RefreshCw,Crosshair,Expand,Eye} from 'lucide-react'
import {api,errorText,IconButton,Select} from './shared'
import {previewMat} from '../../packages/renderer/contrast.mjs'
import {vectorPreset} from '../../packages/renderer/vector.mjs'
import * as math from '../../packages/renderer/math.mjs'
import type {Field,Params} from './types'
import type {Source} from './collection'

export type Candidate={id:number;box:number[];label:string;text:string;kind?:string;group?:number}
export type Preview={address?:string;fingerprint?:string;image:string;title:string;list:Candidate[];skipped:number;view:{width:number;height:number}}
type Effect={node:number;name:string;ms:number;trigger:string;origin:string;channels:string[];reason?:string}
export type Selection={target:Candidate;parent?:Candidate;children:Candidate[];warnings:string[];nodes:string[];effects:Effect[]}
export type Draft={model:{seconds:number;effects:Effect[]};fields:Record<string,Field>}
export const post=<T,>(op:string,id:string,other={})=>api<T>('import',{op,id,...other})
export const defaultParams=(draft:Draft)=>Object.fromEntries(Object.entries(draft.fields).map(([k,s])=>[k,s.default]))
export const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||localStorage.getItem('vm.autoplay')==='off'
export function Sample({draft,values,large=false}:{draft:Draft;values?:Params;large?:boolean}){
  const ref=useRef<HTMLCanvasElement>(null),time=useRef(.427),range=useRef<HTMLInputElement>(null),ms=useRef<HTMLOutputElement>(null)
  const [playing,play]=useState(!reduce()),[board,show]=useState(false)
  const [err,error]=useState('')
  const duration=draft.model.seconds
  const params=useRef<Params>({})
  params.current=values||defaultParams(draft)
  const effect=useMemo(()=>vectorPreset(draft.model)(math),[draft.model])
  const paint=()=>{
    const el=ref.current
    if(!el)return
    const ctx=el.getContext('2d')!,unit=el.width/1280,u=time.current
    ctx.resetTransform()
    ctx.clearRect(0,0,el.width,el.height)
    ctx.save()
    try{
      ctx.translate(el.width/2,el.height/2);ctx.scale(unit,unit)
      effect.draw({ctx,u,p:params.current,unit,pointer:math.sampleCurve('sweep',u)})
    }catch(e){error(errorText(e));play(false)}
    finally{ctx.restore()}
    if(range.current)range.current.value=String(u)
    if(ms.current)ms.current.value=(u*duration).toFixed(2)+' s'
  }
  useEffect(()=>{
    let frame=0,last=performance.now()
    const tick=(now:number)=>{
      time.current=(time.current+(now-last)/1000*Number(params.current.speed||1)/duration)%1
      last=now;paint()
      frame=requestAnimationFrame(tick)
    }
    error('')
    paint()
    if(playing)frame=requestAnimationFrame(tick)
    return()=>cancelAnimationFrame(frame)
  },[effect,playing,duration])
  useEffect(()=>{if(!playing)paint()},[values,playing])
  return <div className={'vector-sample'+(large?' large':'')}>
    <div className={'sample-board'+(board?' board':'')} style={{backgroundColor:board?undefined:previewMat(draft.fields,values)}}><canvas aria-label="转换效果预览" ref={ref} width={large?960:512} height={large?540:288}/>
      {err&&<span role="alert">{err}</span>}
      <IconButton label="切换透明棋盘格" aria-pressed={board} onClick={()=>show(!board)}><span className="swatch board"/></IconButton></div>
    <div className="sample-controls"><IconButton label={playing?'暂停转换预览':'播放转换预览'} onClick={()=>play(!playing)}>{playing?<Pause/>:<Play/>}</IconButton>
      {large&&<IconButton label="从头预览" onClick={()=>{time.current=0;paint();play(true)}}><RotateCcw/></IconButton>}
      <input type="range" aria-label="转换预览时间" min={0} max={1} step={.0001} defaultValue={.427} ref={range}
        onChange={e=>{play(false);time.current=Number(e.target.value);paint()}}/>
      <output ref={ms}/>
    </div>
  </div>
}
type Props={id:string;source:Source;view:Preview;setView:(v:Preview)=>void;selection?:Selection;select:(s?:Selection)=>void
  selected:number[];choose:(ids:number[])=>void;draft?:Draft;onError:(v:string)=>void;expand:()=>void}
const human:Record<string,string>={tx:'水平',ty:'垂直',angle:'旋转',alpha:'透明度',sx:'宽度',sy:'高度',fill:'填色',ink:'字色',radius:'圆角',
  glow:'阴影',spacing:'字距',r:'半径',line:'描边',dash:'虚线',font:'字号',weight:'字重',blur:'模糊',shadeA:'阴影',shade:'阴影',stroke:'描边色'}
const triggered:Record<string,string>={time:'自动',hover:'悬停',click:'点击',scroll:'滚动'}
export function Picker({id,source,view,setView,selection,select,selected,choose,draft,onError,expand}:Props){
  const [mode,pickMode]=useState<'browse'|'pick'>('pick'),[paused,freeze]=useState(reduce),[hover,highlight]=useState<Candidate|null>(null)
  const [every,showAll]=useState(false)
  const movements=view.list.filter(n=>!n.group&&['animation','group','svg'].includes(n.kind||''))
  const separate=!!view.address&&movements.length>0&&movements.length<view.list.length
  const candidates=separate&&!every?movements:view.list
  const [busy,loading]=useState(false),[showList,list]=useState(false)
  const display=useRef<HTMLImageElement>(null),viewport=useRef<HTMLDivElement>(null),active=useRef(true)
  const current=useRef(view),cursor=useRef<{x:number;y:number}|undefined>(undefined),seq=useRef(0),working=useRef(false)
  const modeNow=useRef(mode),frozen=useRef(paused)
  const {width,height}=view.view
  current.current=view;modeNow.current=mode;frozen.current=paused
  const coords=(x:number,y:number)=>{
    const r=viewport.current!.getBoundingClientRect()
    return {x:Math.max(0,Math.min(width-1,Math.floor((x-r.left)*width/r.width))),y:Math.max(0,Math.min(height-1,Math.floor((y-r.top)*height/r.height)))}
  }
  const send=<T,>(kind:string,data={})=>post<T>('view',id,{action:{kind,...data}})
  const update=(v:Partial<Preview>)=>{
    if(!active.current)return
    if(v.image&&display.current)display.current.src=v.image
    const merged={...current.current,...v}
    current.current=merged
    setView(merged)
  }
  const run=async(fn:()=>Promise<void>)=>{
    if(working.current)return
    cursor.current=undefined;working.current=true;seq.current++
    loading(true);onError('')
    try{await fn()}catch(e){if(active.current)onError(errorText(e))}finally{working.current=false;loading(false)}
  }
  const chooseNode=async (n:Candidate)=>{
    const response=await send<Selection>('pick',{id:n.id})
    if(!active.current)return
    highlight(null);select(response);list(false)
    const available=response.effects.flatMap((e,i)=>!e.reason?[i]:[])
    choose(available)
  }
  const chooseAt=async(e:MouseEvent)=>{
    const xy=coords(e.clientX,e.clientY)
    await run(async()=>{
      if(mode==='browse'){
        update(await send<Preview>('click',xy));select();choose([]);highlight(null);return
      }
      let next:Candidate|null=null
      for(let i=0;i<5;i++){
        const r=await send<{hit:Candidate|null;skippedFrame?:boolean}>('hit',xy)
        if(!r.skippedFrame){next=r.hit;break}
        await new Promise(resolve=>window.setTimeout(resolve,55))
      }
      if(next)await chooseNode(next)
      else {highlight(null);onError('这里没有可选元素，试试候选列表。')}
    })
  }
  const toggle=()=>void run(async()=>{
    const data=await send<Preview>(paused?'play':'freeze')
    update(data);freeze(!paused)
  })
  const scroll=(delta:number,x=width>>1,y=height>>1)=>void run(async()=>{
    const state=await send<Preview>('scroll',{x,y,delta:Math.max(-1000,Math.min(1000,Math.round(delta)))})
    update(state);highlight(null);select();choose([])
  })
  useEffect(()=>{
    active.current=true
    let task=0,last=0,errors=0
    const tick=async()=>{
      if(!active.current)return
      const point=cursor.current,generation=seq.current
      if(!working.current&&!document.hidden)try{
        if(point){
          const browse=modeNow.current==='browse'
          const h=await send<{hit?:Candidate;skippedFrame?:boolean}>(browse?'hover':'hit',point)
          if(!h.skippedFrame&&point===cursor.current){
            cursor.current=undefined
            if(!browse&&active.current&&seq.current===generation)highlight(h.hit||null)
          }
        }
        if((!frozen.current||point&&modeNow.current==='browse')&&performance.now()-last>140){
          last=performance.now()
          const r=await send<{image?:string}>('frame')
          if(active.current&&generation===seq.current&&display.current&&r.image)display.current.src=r.image
        }
        errors=0
      }catch(e){
        if(active.current&&++errors>=3){onError(errorText(e));return}
      }
      task=window.setTimeout(tick,cursor.current?18:65)
    }
    if(frozen.current)void run(async()=>update(await send<Preview>('freeze')))
    void tick()
    const el=viewport.current!
    const wheel=(e:WheelEvent)=>{
      if(e.ctrlKey)return
      e.preventDefault()
      const pt=coords(e.clientX,e.clientY)
      scroll(e.deltaY,pt.x,pt.y)
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return()=>{active.current=false;clearTimeout(task);el.removeEventListener('wheel',wheel)}
  },[id])
  const focus=mode==='pick'?(hover||selection?.target):null
  const bb=focus?.box
  const pick=(n:Candidate)=>void run(()=>chooseNode(n))
  const scan=()=>void run(async()=>{update(await send<Preview>('scan'));list(true)})
  return <div className="pick-workspace">
    <div className="remote-area">
      <div className="remote-controls">
        <div className="pick-mode">
          <button aria-pressed={mode==='browse'} onClick={()=>{pickMode('browse');highlight(null)}}><MousePointer2/>浏览</button>
          <button aria-pressed={mode==='pick'} onClick={()=>pickMode('pick')}><Scan/>拾取</button>
        </div>
        <span className="spacer"/>
        <IconButton label="重新扫描候选" onClick={scan} disabled={busy}><RefreshCw/></IconButton>
        <IconButton label={paused?'继续网页动效':'暂停网页动效'} onClick={toggle}>{paused?<Play/>:<Pause/>}</IconButton>
      </div>
      <div className="remote-stage">
        <div className={'remote-view '+mode} ref={viewport} tabIndex={0} role="region" aria-label="隔离网页预览"
          onMouseMove={e=>{cursor.current=coords(e.clientX,e.clientY)}} onMouseLeave={()=>{cursor.current=undefined;highlight(null)}}
          onClick={e=>void chooseAt(e)} onKeyDown={e=>{
            if(['ArrowUp','ArrowDown','PageUp','PageDown'].includes(e.key)){
              e.preventDefault();scroll((/Down$/.test(e.key)?1:-1)*(e.key.startsWith('Page')?430:120))
            }else if(e.key==='Enter'){e.preventDefault();list(true)}
          }}>
          <img src={view.image} ref={display} draggable={false} alt={view.title||'网页元素预览'}/>
          {bb&&<span className="hover-outline" style={{left:bb[0]*100/width+'%',top:bb[1]*100/height+'%',width:bb[2]*100/width+'%',height:bb[3]*100/height+'%'}}/>}
          {bb&&<code className="hover-tag" style={{left:Math.max(1,Math.min(68,bb[0]*100/width))+'%',top:Math.max(0,Math.min(91,bb[1]*100/height-6.4))+'%'}}>{focus?.label}</code>}
        </div>
      </div>
      <div className="remote-info"><span>{mode==='pick'?'点选元素，可在右侧分开预览动作。':'浏览模式支持点击、悬停和滚动。选好位置后切到拾取。'}</span><span>{width} × {height}</span></div>
      <div className="target-bar">
        <button className="muted-button" onClick={()=>list(!showList)} aria-expanded={showList}><Crosshair/>候选 {view.list.length}<ChevronDown/></button>
        <span className="remote-url" title={source.label}>{view.title||source.label}</span>
        <span className="spacer"/>
        {busy&&<small>读取中…</small>}
      </div>
      {source.warnings.length>0&&<small className="pick-note">{source.warnings.join(' ')}</small>}
    </div>
    <aside className="pick-detail">
      {!selection||showList?<><div className="inline-actions"><h3>候选元素</h3><span className="spacer"/>{selection&&<button className="link" onClick={()=>list(false)}>返回所选</button>}</div>
        {separate?<div className="inline-actions"><small>{movements.length} 组动效</small><span className="spacer"/><button className="link" onClick={()=>showAll(!every)}>{every?'优先看动效':'所有元素 ('+view.list.length+')'}</button></div>:<small>点选网页上的目标，或从列表选择。</small>}
        <div className="candidate-list">{candidates.map(n=><button key={n.id} className="candidate" aria-label={'选取 '+n.label} onMouseEnter={()=>highlight(n)} onMouseLeave={()=>highlight(null)}
          onFocus={()=>highlight(n)} onBlur={()=>highlight(null)} onClick={()=>pick(n)}>
          <Crosshair/><span><b>{n.text||n.label}</b><small>{n.text?n.label:'可见区域'}</small></span>
          <small>{({group:'组合',animation:'动画',transition:'过渡',media:'媒体',svg:'矢量'} as Record<string,string>)[n.kind||'']||'元素'}</small>
        </button>)}
        {!view.list.length&&<div className="notice">还没有发现自动播放的元素。可在网页中点击目标，或先滚动、悬停再扫描。</div>}</div>
      </>:<>
        <div className="inline-actions target-heading"><code title={selection.target.label}>{selection.target.label}</code><span className="spacer"/>
          {selection.parent&&<button className="link" onClick={()=>pick(selection.parent!)}><ArrowUp/>父级</button>}</div>
        {!!selection.children.length&&<Select label="选择子级" value="" options={{'':'选择子级…',...Object.fromEntries(selection.children.map(n=>[n.id,n.label+' '+n.text]))}}
          onChange={v=>{const child=selection.children.find(n=>n.id===+v);if(child)pick(child)}}/>}
        <div className="inline-actions"><h3>选择动效</h3><span className="spacer"/>
          <button className="link" onClick={()=>choose(selection.effects.flatMap((e,i)=>!e.reason?[i]:[]))}>全选</button>
        </div>
        <div className="effect-list">{selection.effects.map((e,i)=>{
          const keys=[...new Set(e.channels.map(k=>human[k]||k))].join('、')
          return <div className={'effect-choice'+(selected.includes(i)?' picked':'')} key={i}>
            <label><input type="checkbox" aria-label={'选择动效 '+e.name} disabled={!!e.reason} checked={selected.includes(i)}
              onChange={ev=>choose(ev.target.checked?[...selected,i].sort((a,b)=>a-b):selected.filter(n=>n!==i))}/>
              <span><b>{e.name}</b><small>{e.origin} · {triggered[e.trigger]} · {e.ms/1000}s</small>
                <small>{e.reason||keys}</small>{selection.nodes.length>1&&<small>{selection.nodes[e.node]}</small>}</span>
            </label>
            {!e.reason&&<IconButton label={'只看 '+e.name} onClick={()=>choose([i])}><Eye/></IconButton>}
          </div>})}</div>
        {draft&&<><div className="inline-actions"><h3>转换预览</h3><span className="spacer"/><IconButton label="放大并调参" onClick={expand}><Expand/></IconButton></div>
          <Sample draft={draft}/></>}
        {!!selection.warnings.length&&<div className="pick-warnings">{selection.warnings.map(v=><small key={v}>{v}</small>)}</div>}
        {!selected.length&&!!selection.effects.length&&<small>至少勾选一项动效后可以转换。</small>}
      </>}
    </aside>
  </div>
}
