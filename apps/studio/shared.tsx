import {backdropInfo} from '../../packages/renderer/backdrop-info.mjs'
import {pruneAssets} from '../../packages/renderer/project.mjs'
import {useEffect,useRef,useState, type ReactNode,type ComponentProps} from 'react'
import {Check,ChevronDown,ChevronRight,X,Copy,Box,Type,Sparkles,MousePointer2} from 'lucide-react'
import type {Manifest,Notify,Scene,Asset} from './types'

export const refKey=(m:{id:string;version:string})=>m.id+'@'+m.version
export const fmtTime=(t:number)=>{
  const n=Math.round(t*100)
  return String(Math.floor(n/6000)).padStart(2,'0')+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')
}
export const jobActive=(s:string)=>!['completed','cancelled','failed'].includes(s)
export const typeIcon={text:Type,fx:Sparkles,ui:MousePointer2,scene:Box}
export const fmtSize=(bytes:number)=>bytes>1024**3?(bytes/1024**3).toFixed(2)+' GB':(bytes/1024**2).toFixed(1)+' MB'
export const errorText=(e:unknown)=>e instanceof Error?e.message:String(e)
export async function api<T>(route:string,body?:unknown):Promise<T>{
  const response=await fetch('/api/'+route,body===undefined?{}:{method:'POST',
    headers:{'Content-Type':'application/json','X-VibeMotion':'studio'},body:JSON.stringify(body)})
  const data=await response.json()
  if(!response.ok)throw Error(data.error||'本机服务未返回结果')
  return data
}
export const reveal=(directory:string,notify:Notify)=>api('reveal',{directory}).catch(e=>notify(errorText(e),true))
export function download(scene:Scene) {
  const a=document.createElement('a')
  const blob=new Blob([JSON.stringify(pruneAssets(scene,undefined,false),null,2)],{type:'application/json'})
  a.href=URL.createObjectURL(blob);a.download=scene.name.replace(/[<>:"/\\|?*]/g,'-')+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
export async function assetFrom(file:File,kind:'model'|'backdrop'):Promise<Asset>{
  if(file.size>8*1024*1024)throw Error('单个素材限 8 MB')
  if(kind==='backdrop'&&!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('请选择 PNG、JPG 或 WebP 图片')
  const uri=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error('无法读取所选文件'))
    reader.readAsDataURL(file)
  })
  if(kind==='backdrop') {
    backdropInfo(uri)
    const image=new Image();image.src=uri
    try{await image.decode()}catch{throw Error('无法解码图片，请检查原始文件')}
    if(image.naturalWidth*image.naturalHeight>25000000)throw Error('请选择小于 2500 万像素的静态图')
  }
  return {uri:kind==='model'?uri.replace(/^data:[^;]*/,'data:model/gltf-binary'):uri,name:file.name,license:'user-supplied'}
}
export function IconButton({label,children,className='',...rest}:{label:string;children:ReactNode}&ComponentProps<'button'>){
  return <button type="button" aria-label={label} title={label} className={'icon-button '+className} {...rest}>{children}</button>
}
export function Select({label,value,options,onChange,disabled=false}:{label:string;value:string;options:Record<string,string>;onChange:(v:string)=>void;disabled?:boolean}) {
  return <span className="select-shell"><select aria-label={label} value={value} disabled={disabled} onChange={e=>onChange(e.target.value)}>
    {Object.entries(options).map(([k,v])=><option key={k} value={k}>{v}</option>)}
  </select><ChevronDown size={14}/></span>
}
export function NumberField({label,value,min,max,step=1,unit='',onChange,slider=false}:{
  label:string;value:number;min:number;max:number;step?:number;unit?:string;onChange:(v:number)=>void;slider?:boolean}){
  const [draft,setDraft]=useState('')
  const [editing,setEditing]=useState(false)
  const fit=(n:number)=>+Math.max(min,Math.min(max,Math.round((n-min)/step)*step+min)).toFixed(5)
  const commit=()=>{
    const n=Number(draft)
    if(draft.trim()&&Number.isFinite(n)&&fit(n)!==value)onChange(fit(n))
    setEditing(false)
  }
  return <div className={'numeric'+(slider?' with-slider':'')}>
    {slider&&<input type="range" aria-label={label+'滑杆'} style={{'--pct':(value-min)/(max-min)*100+'%'} as React.CSSProperties}
      min={min} max={max} step={step} value={value} onChange={e=>onChange(+e.target.value)}/>}
    <span className="number-box"><input type="number" inputMode="decimal" min={min} max={max} step={step} aria-label={label}
      value={editing?draft:+value.toFixed(4)}
      onFocus={()=>{setEditing(true);setDraft(String(+value.toFixed(4)))}}
      onChange={e=>{setDraft(e.target.value);const n=e.target.valueAsNumber;if(n>=min&&n<=max&&fit(n)===n)onChange(n)}}
      onBlur={commit} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>
    {unit&&<span>{unit}</span>}</span>
  </div>
}
export function ColorField({label,value,onChange}:{label:string;value:string;onChange:(v:string)=>void}) {
  const [draft,setDraft]=useState<string|null>(null)
  return <div className="color-control">
    <label style={{background:value}}><input type="color" aria-label={label} value={value} onChange={e=>onChange(e.target.value.toUpperCase())}/></label>
    <input className="hex" aria-label={label+'色值'} maxLength={7} spellCheck={false} value={draft??value.toUpperCase()}
      onChange={e=>{const v=e.target.value.toUpperCase();setDraft(v)
        if(/^#?[A-F\d]{6}$/.test(v))onChange(v.startsWith('#')?v:'#'+v)}}
      onBlur={()=>setDraft(null)} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>
  </div>
}
export function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:(v:boolean)=>void}) {
  return <button type="button" aria-label={label} role="switch" aria-checked={checked} className={'toggle'+(checked?' on':'')} onClick={()=>onChange(!checked)}><i/></button>
}
export function CopyButton({content,label='复制',notify}:{content:string;label?:string;notify:Notify}) {
  const [done,setDone]=useState(false)
  useEffect(()=>{if(done){const id=setTimeout(()=>setDone(false),1600);return()=>clearTimeout(id)}},[done])
  return <button type="button" className="muted-button" disabled={!content} onClick={async()=>{
    try{await navigator.clipboard.writeText(content);setDone(true);notify('已复制到剪贴板')}
    catch{notify('无法写入剪贴板，请手动选中并复制',true)}
  }}>{done?<Check/>:<Copy/>}{done?'已复制':label}</button>
}
export function Section({title,children,after,closed=false}:{title:string;children:ReactNode;after?:ReactNode;closed?:boolean}){
  const [open,setOpen]=useState(!closed)
  return <section className="section">
    <div className="section-top"><button type="button" aria-expanded={open} className="section-title" onClick={()=>setOpen(!open)}>
      {open?<ChevronDown/>:<ChevronRight/>}{title}</button>{after}</div>
    {open&&<div className="fields">{children}</div>}
  </section>
}
export function FieldRow({title,children,className=''}:{title:string;children:ReactNode;className?:string}){
  return <div className={'field-row '+className}><span>{title}</span>{children}</div>
}
export function Thumb({m,hash}:{m:Manifest;hash:string}){
  const [decoded,onDecode]=useState('')
  const I=typeIcon[m.category]
  return <span className="thumbnail" style={{background:m.preview.background}}>
    {decoded!==hash&&<I aria-hidden="true"/>}
    <img style={{position:'absolute',inset:0,opacity:decoded===hash?1:0}} src={'/api/thumb/'+hash} alt="" loading="lazy" decoding="async" onLoad={()=>onDecode(hash)} onError={()=>onDecode('')}/>
  </span>
}
export function Dialog({title,children,close,wide=false}:{title:string;children:ReactNode;close:()=>void;wide?:boolean}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const d=ref.current!;d.showModal();return()=>d.close()},[])
  return <dialog ref={ref} className={wide?'wide':''} aria-label={title} onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="dialog-frame"><header><h2>{title}</h2><IconButton label="关闭窗口" onClick={close}><X/></IconButton></header>
      {children}
    </div>
  </dialog>
}

