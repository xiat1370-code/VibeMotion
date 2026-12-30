import {useEffect,useRef,useState,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight,Pause,Play,LoaderCircle,Search,SlidersHorizontal,AlertCircle,Check} from 'lucide-react'
import {defaultParams,post,type Draft} from './Picker'
import {errorText,IconButton} from './shared'
import {previewMat} from '../../packages/renderer/contrast.mjs'
import {vectorPreset} from '../../packages/renderer/vector.mjs'
import * as math from '../../packages/renderer/math.mjs'

export type Candidate={key:string;name:string;paths:string[];title:string;kind:string;node?:string}
type Inventory={items:Candidate[];notes:string[]}
type Result={key:string;draft?:Draft;error?:string;name?:string;warnings?:string[]}
type Props={id:string;manual:boolean;label:string;chosen:Candidate[];select:(v:Candidate[])=>void;edit:(item:Candidate)=>void
  working:(v:boolean)=>void;revision:boolean;children:ReactNode}

function Tile({draft,active}:{draft:Draft;active:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const el=canvas.current!,ctx=el.getContext('2d')!,unit=el.width/1280
    const effect=vectorPreset(draft.model)(math),p=defaultParams(draft)
    let start=performance.now(),raf=0,last=-1,visible=false
    function draw(u:number){
      ctx.resetTransform();ctx.clearRect(0,0,el.width,el.height);ctx.save()
      try{
        ctx.translate(el.width/2,el.height/2);ctx.scale(unit,unit)
        effect.draw({ctx,u,p,unit,pointer:math.sampleCurve('sweep',u)})
      }finally{ctx.restore()}
    }
    function tick(now:number){
      if(!visible||!active||document.hidden)return
      if(now-last>40){draw(((now-start)/1000/draft.model.seconds+.427)%1);last=now}
      raf=requestAnimationFrame(tick)
    }
    const resume=()=>{cancelAnimationFrame(raf);start=performance.now();tick(start)}
    const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;resume()})
    io.observe(el);document.addEventListener('visibilitychange',resume)
    draw(.427)
    return()=>{io.disconnect();cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',resume)}
  },[draft,active])
  return <canvas ref={canvas} style={{backgroundColor:previewMat(draft.fields)}} width={480} height={270}/>
}
export function RepoGallery({id,manual,chosen,select,edit,working,revision,children,label}:Props){
  const [inventory,show]=useState<Inventory>(),[err,fail]=useState(''),[retry,again]=useState(0)
  const [filter,query]=useState(''),[page,move]=useState(0),[rows,fill]=useState<Result[]>([])
  const [active,play]=useState(''),[busy,setBusy]=useState(true)
  const pending=useRef(Promise.resolve()),seen=useRef(new Map<string,Result>())
  const f=filter.trim().toLowerCase()
  const all=inventory?.items.filter(item=>!f||[item.title,...item.paths,item.node||''].join(' ').toLowerCase().includes(f))||[]
  const pages=Math.ceil(all.length/8),items=all.slice(page*8,page*8+8)
  const pageId=JSON.stringify(items.map(i=>i.key))
  useEffect(()=>{
    if(manual){working(false);return}
    let live=true
    const keys=JSON.parse(pageId) as string[]
    fail('');play('');setBusy(true);working(true)
    const task=async()=>{
      try{
        if(!live)return
        if(!inventory){
          const data=await post<Inventory>('discover',id)
          if(live)show(data)
          return
        }
        const missing=keys.filter(k=>!seen.current.has(k))
        if(missing.length){
          const results=await post<Result[]>('previewPage',id,{keys:missing})
          for(const row of results)seen.current.set(row.key,row)
          while(seen.current.size>48){
            const old=[...seen.current.keys()].find(k=>!keys.includes(k))
            if(!old)break
            seen.current.delete(old)
          }
        }
        if(live)fill(keys.map(k=>seen.current.get(k)!))
      }catch(e){if(live)fail(errorText(e))}
      finally{if(live){working(false);setBusy(false)}}
    }
    const timer=setTimeout(()=>{pending.current=pending.current.then(task)},inventory?100:0)
    return()=>{live=false;clearTimeout(timer)}
  },[id,pageId,manual,inventory,retry,working])
  if(manual)return <>{children}</>
  const switchPage=(n:number)=>{move(n);play('');document.querySelector('.step-files')?.scrollTo({top:0})}
  const ok=items.filter(i=>rows.find(r=>r.key===i.key)?.draft&&!chosen.some(v=>v.key===i.key))
  return <>
    <div className="gallery-bar">
      <label><Search/><input type="search" aria-label="搜索动效" placeholder="搜索名称或来源文件" value={filter} onChange={e=>{query(e.target.value);move(0)}}/></label>
      {inventory&&<small>{all.length} 个候选 · {label}</small>}
      <span className="spacer"/>
      {!revision&&<button className="link" disabled={busy||!ok.length||chosen.length>=12} onClick={()=>select([...chosen,...ok].slice(0,12))}>选择本页</button>}
      {!!chosen.length&&<button className="link" onClick={()=>select([])}>清空已选</button>}
      {pages>1&&<div className="gallery-page">
        <IconButton label="上一页动效" disabled={!page} onClick={()=>switchPage(page-1)}><ChevronLeft/></IconButton>
        <span>{page+1} / {pages}</span>
        <IconButton label="下一页动效" disabled={page+1>=pages} onClick={()=>switchPage(page+1)}><ChevronRight/></IconButton>
      </div>}
    </div>
    {inventory?.notes.map(n=><small className="warning" key={n}>{n}</small>)}
    {err?<div className="gallery-status" role="alert"><AlertCircle/>{err}<button className="link" onClick={()=>again(retry+1)}>重试</button></div>:
      !inventory||!items.length?<div className="gallery-status" role="status">{busy?<><LoaderCircle className="turn"/>正在查找动效和关联样式…</>:
        f?'没有匹配的动效，请换个关键词。':'未发现可独立预览的 SVG、HTML 或 CSS，切换到「源码文件」手动选择。'}</div>:
      <div className="gallery-grid" aria-busy={busy}>{items.map(item=>{
        const {key,title}=item,r=rows.find(row=>key===row.key),isActive=active===key,on=chosen.some(x=>x.key===key)
        return <article className={'gallery-tile'+(on?' chosen':'')} key={key}>
          <div className="gallery-media">
            {r?.draft?<button className="gallery-play" aria-label={(isActive?'暂停 ':'播放 ')+title} aria-pressed={isActive} onClick={()=>play(isActive?'':key)}>
              <Tile draft={r.draft} active={isActive}/><span>{isActive?<Pause/>:<Play/>}</span>
            </button>:r?.error?<small>{r.error}</small>:<span role="status"><LoaderCircle className="turn"/>解析中</span>}
            {!revision&&r?.draft&&<label className="gallery-check">
              <input type="checkbox" aria-label={'选择 '+title} checked={on} disabled={!on&&chosen.length>=12}
                onChange={e=>select(e.target.checked?[...chosen,item]:chosen.filter(v=>v.key!==key))}/>{on&&<Check/>}
            </label>}
          </div>
          <div className="gallery-caption">
            <div><strong title={r?.name||item.name}>{title}</strong><small>{item.kind} · {r?.draft?Object.keys(r.draft.fields).length+' 个参数':r?.error?'需手动选择':'读取中'}</small></div>
            <button className="link" aria-label={'编辑 '+title} disabled={!r?.draft||busy} onClick={()=>edit(item)}><SlidersHorizontal/>编辑</button>
          </div>
        </article>
      })}</div>}
  </>
}
