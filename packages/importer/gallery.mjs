// Only trusted, local vector primitives leave the offline rendering context.
// Never load URLs or third-party SVG/HTML directly in the editor.
import path from 'node:path'
import {check,digest} from '../core/paths.mjs'
import {messageFor} from '../registry/schema.mjs'
import {chosenFiles,repositoryArchive,sources,isLicense,localLicense} from './files.mjs'
import {openPicker} from './browser.mjs'
import {splitSources} from './snippet.mjs'
import {vectorDraft,validateSamples} from './recipe.mjs'
const leaf=s=>path.posix.basename(s)
const stem=s=>leaf(s).replace(/\.(?:min\.)?(?:svg|html?|css|m?js)$/i,'')
const preview=n=>/(^|\/)(?:previews?|thumbnails?)(\/|$)/i.test(n)
const title=s=>s.replace(/^(div|span|section|svg)[.#]/,'').replace(/[-_]/g,' ').replace(/[<>]/g,'').trim().slice(0,50)
export function discover(names){
  const groups=new Map()
  const roots=names.filter(n=>/\.(svg|html?)$/i.test(n))
  const list=roots.length?roots:names.filter(n=>/\.css$/i.test(n)&&(!n.endsWith('.min.css')||!names.includes(n.replace('.min.css','.css'))))
  for(const name of list){
    const file=stem(name),svg=/\.svg$/i.test(name)
    const text=(preview(name)?file.replace(/[-_](?:black|white|dark|light)(?:[-_]\d+)?$/i,''):file)
    const parent=path.posix.dirname(name).replace(/(^|\/)(?:previews?|svg[-_]?(?:smil|css)?|smil|css|thumbnails?)$/i,'$1').replace(/\/$/,'')
    const id=(svg?(parent==='.'?'':parent)+'/'+text:name).toLowerCase()
    const weight=preview(name)?3:/smil/i.test(name)?1:0
    const row=groups.get(id)||{title:title(text)||'未命名',kind:svg?'SVG':/\.css$/i.test(name)?'CSS':'HTML',variants:[]}
    row.variants.push({name,weight})
    groups.set(id,row)
  }
  return [...groups.values()].map(row=>{
    const paths=row.variants.sort((a,b)=>a.weight-b.weight).map(v=>v.name)
    return {name:paths[0],paths,title:row.title,kind:row.kind}
  })
}
export function localRepo(files,label){
  const names=[...files.keys()]
  return {files:names.map(name=>({name,size:Buffer.byteLength(files.get(name))})),slug:label,ref:'本地',sha:digest(JSON.stringify([...files])),
    license:localLicense(files),licenseFile:names.find(isLicense),source:label,local:true}
}
function styles(html,name,repo){
  const found=new Set()
  for(const [,link] of html.matchAll(/<link\b[^>]*?\bhref\s*=\s*["']([^"']+\.css)(?:[?#][^"']*)?["'][^>]*>/ig)){
    if(found.size>=12||/[:\\]/.test(link))continue
    const target=link.startsWith('/')?link.slice(1):path.posix.join(path.posix.dirname(name),link)
    if(repo.files.some(f=>f.name===target))found.add(target)
  }
  return [...found]
}
export async function createGallery(s){
  const {repo,pool,abort}=s,signal=abort.signal
  const notes=[]
  let memory=s.localFiles
  if(!memory){
    try{memory=await repositoryArchive(repo,signal)}
    catch(e){signal.throwIfAborted();memory=new Map();notes.push('整包读取受限，将按页读取单个源码。'+messageFor(e))}
  }
  const entries=discover(repo.files.map(f=>f.name))
  const available=async names=>{
    signal.throwIfAborted()
    if(names.some(n=>!memory.has(n))||repo.licenseFile&&!memory.has(repo.licenseFile)){
      check(!repo.local,'本地文件不完整')
      const next=await chosenFiles(repo,names)
      if(repo.licenseFile)memory.set(repo.licenseFile,next.license)
      for(const [k,v] of next.files)memory.set(k,v)
    }
    return sources(names.map(name=>({name,content:memory.get(name)})))
  }
  const load=async name=>{
    const files=await available([name])
    const extra=/\.html?$/i.test(name)?styles(files.get(name),name,repo):[]
    const set=extra.length?await available([name,...extra]):files
    const snippet=splitSources(set)
    check(!snippet.reference,'未找到可独立解析的声明')
    const picker=await openPicker({pool,signal,snippet,inventory:true})
    try{
      const {list}=await picker.action({kind:'scan'})
      const svg=list.find(e=>/^svg([.#]|$)/.test(e.label))
      const matches=svg&&/\.svg$/i.test(name)?[svg]:list.filter(e=>!e.group&&['animation','group','svg'].includes(e.kind))
      const candidates=matches.length?matches:list.filter(e=>e.kind==='transition'||e.label.startsWith('button'))
      check(candidates.length,'没有可转换的关键帧，可用文件模式补充样式或尝试其他来源')
      const picks=[]
      for(const candidate of candidates.slice(0,24)){
        signal.throwIfAborted()
        try{
          const r=await picker.action({kind:'pick',id:candidate.id})
          const raw=validateSamples({nodes:r.nodes,effects:r.effects})
          const selected=r.effects.flatMap((e,i)=>e.reason?[]:[i])
          const draft=vectorDraft(raw,selected)
          const paint=draft.model.nodes.some(n=>n.text||n.gradient||n.base.fillA||n.base.line&&n.base.strokeA||draft.model.effects.some(e=>e.values.fillA))
          check(paint,'目标没有可见填充或描边，请改选父级或补充样式')
          picks.push({name,selected,draft,raw,target:r.target,warnings:[...snippet.notes,...r.warnings],signature:digest(JSON.stringify([...set]))})
        }catch(e){if(candidates.length===1)throw e}
      }
      check(picks.length,'未检测到可绘制的动效，请用文件模式补充源码')
      return picks
    }finally{await picker.close()}
  }
  const items=[],cache=new Map()
  const put=(row,detail)=>{
    const key='item-'+items.length
    items.push({key,...row})
    if(detail)cache.set(key,detail)
  }
  // HTML example sheets often contain several standalone spinners.
  // Expand small collections once. Large repositories stay page-driven.
  for(const row of entries){
    if(row.kind!=='SVG'&&entries.length<=8){
      try{
        const picks=await load(row.name)
        for(const p of picks){
          const titleText=title(p.target.label)
          put({...row,title:(picks.length>1&&titleText?titleText:row.title),node:p.target.label},p)
        }
      }catch(e){signal.throwIfAborted();put({...row,issue:messageFor(e)})}
    }else put(row)
  }
  async function item(key){
    signal.throwIfAborted()
    const choice=items.find(i=>i.key===key)
    check(choice,'请重新选择仓库动效')
    if(choice.issue)throw Error(choice.issue)
    if(cache.has(key))return cache.get(key)
    let problem
    for(const name of choice.paths.slice(0,3)){
      try{
        const [data]=await load(name)
        cache.set(key,data)
        // Bound memory for very large repositories. Recreate from pinned bytes if evicted.
        if(cache.size>64){
          const oldest=items.find(i=>!i.node&&cache.has(i.key)&&i.key!==key)
          if(oldest)cache.delete(oldest.key)
        }
        return data
      }catch(e){signal.throwIfAborted();problem=e}
    }
    throw problem
  }
  const previewPage=async keys=>{
    check(Array.isArray(keys)&&keys.length<=8&&new Set(keys).size===keys.length,'每页最多预览 8 个动效')
    const out=[]
    for(const key of keys){
      signal.throwIfAborted()
      try{
        const p=await item(key)
        out.push({key,draft:p.draft,warnings:p.warnings,name:p.name})
      }catch(e){signal.throwIfAborted();out.push({key,error:messageFor(e)})}
    }
    return out
  }
  async function adopt(key){
    const p=await item(key),choice=items.find(x=>x.key===key)
    const licenseText=memory.get(repo.licenseFile)||''
    const source={kind:repo.local?'本地文件':'GitHub',label:(repo.source+' · '+p.name).slice(0,620),
      signature:p.signature,license:repo.license,licenseText,warnings:notes}
    return {source,samples:p.raw,selection:p.target,warnings:p.warnings,selected:p.selected,draft:p.draft,title:choice.title}
  }
  return {items,notes,previewPage,adopt}
}
