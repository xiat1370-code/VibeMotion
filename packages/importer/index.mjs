import {z} from 'zod'
import {check,uid,digest} from '../core/paths.mjs'
import {createGallery,localRepo} from './gallery.mjs'
import {auditPackage,projectLicense} from '../exporter/source.mjs'
import {registry,register,inspectContents} from '../registry/index.mjs'
import {plainKeys,messageFor} from '../registry/schema.mjs'
import {versionCompare} from '../registry/search.mjs'
import {stage} from '../collection/index.mjs'
import {openPicker,view} from './browser.mjs'
import {originLabel} from './net.mjs'
import {splitSources} from './snippet.mjs'
import {validateSamples,vectorDraft,vectorFiles,details} from './recipe.mjs'
import {chosenFiles,repository,packageData,sources,zipFiles,isLicense,localLicense} from './files.mjs'
import {translatePackage} from './canvas.mjs'
const point={x:z.int().min(0).max(view.width-1),y:z.int().min(0).max(view.height-1)}
const action=z.discriminatedUnion('kind',[
  ...['frame','scan','freeze','play'].map(kind=>z.strictObject({kind:z.literal(kind)})),
  ...['hit','hover','click'].map(kind=>z.strictObject({kind:z.literal(kind),...point})),
  z.strictObject({kind:z.literal('scroll'),delta:z.int().min(-1000).max(1000),...point}),
  z.strictObject({kind:z.literal('pick'),id:z.int().positive()})])
const plainLabel=v=>String(v).replace(/[\x00-\x1f]+/g,' ').trim().slice(0,620)
const display=({kind,label,license,signature,warnings})=>({kind,label,license,signature,warnings})
const brief=(s,stage,data={})=>({stage,id:s.id,source:display(s.source),licenseText:s.source.licenseText||'',...data})
const addNote=(s,msg)=>s.source.warnings=[...new Set([...s.source.warnings,msg.slice(0,450)])].slice(0,12)
const metadata=({name,folder,tags,notes,category})=>({name,folder,tags,notes,category})
function checkPackage(row){
  const all=registry().all.filter(m=>m.id===row.manifest.id)
  check(!all.some(m=>m.version===row.manifest.version),'已有同名同版本组件。请改 ID 或增加版本号。')
  if(all.length){
    check(!all.some(m=>registry().resolve(m.id+'@'+m.version).folder.replaceAll('\\','/').includes('/packages/presets/')),'内置组件不能被导入包替换。请使用新的组件 ID。')
    check(all.every(m=>versionCompare(row.manifest.version,m.version)>0),'更新请使用高于现有版本的版本号')
  }
}
async function readFiles(s,files,origin={}){
  const native=packageData(files)
  s.source.licenseText=(origin.license??[...files].find(([name])=>isLicense(name))?.[1]??'').slice(0,128000)
  s.source.signature=origin.signature||digest(JSON.stringify([...files]))
  if(native){
    let original
    try{
      original=inspectContents(native)
      s.source.signature=original.hash
      s.source.license=original.manifest.license
      const translated=translatePackage(original)
      const row=translated.files===original.files?original:inspectContents(translated.files)
      checkPackage(row)
      s.native=row
      return brief(s,'package',{manifest:row.manifest,original:original.files,mode:translated.mode,hash:row.hash})
    }catch(e){
      addNote(s,messageFor(e))
      return brief(s,'reference',{manifest:original?.manifest})
    }
  }
  const snippet=splitSources(files)
  snippet.notes.forEach(n=>addNote(s,n))
  if(snippet.reference)return brief(s,'reference')
  return open(s,{snippet})
}
async function open(s,opts){
  const picker=await openPicker({...opts,pool:s.pool,signal:s.abort.signal})
  if(s.abort.signal.aborted){await picker.close();throw Error('已取消')}
  s.picker=picker
  const preview=await picker.start()
  if(preview.address)Object.assign(s.source,{label:preview.address,signature:preview.fingerprint})
  for(const msg of preview.notes)addNote(s,msg)
  if(preview.skipped)addNote(s,'页面有 '+preview.skipped+' 个资源未载入，显示可能不完整。')
  if(!s.source.signature)s.source.signature=digest(JSON.stringify([s.source.label,preview.list]))
  return brief(s,'picker',{view:preview})
}
async function init(s,input,port){
  const source=s.source
  switch(input.source){
    case 'demo':{
      Object.assign(source,{kind:'练习页',label:'VibeMotion · Orbit 本地练习场',license:'LicenseRef-VibeMotion-Free-Use-1.0',licenseText:projectLicense})
      return open(s,{})
    }
    case 'web':{
      const url=z.string().max(2048).parse(input.url)
      Object.assign(source,{kind:'网页',label:originLabel(url)})
      return open(s,{url,local:input.local===true,scripts:input.scripts===true,studio:port})
    }
    case 'github':{
      const repo=await repository(input.url)
      s.repo=repo
      Object.assign(source,{kind:'GitHub',label:repo.source.slice(0,620),license:repo.license,signature:repo.sha})
      return brief(s,'files',{repo})
    }
    case 'paste':{
      const suffix=z.enum(['html','css','js','svg']).parse(input.language)
      Object.assign(source,{kind:'代码片段',label:'粘贴的 '+suffix.toUpperCase()+' 代码'})
      check(input.code?.trim(),'请先粘贴动效代码')
      return readFiles(s,sources([{name:'snippet.'+suffix,content:input.code}]))
    }
    case 'files':
    case 'zip':{
      const files=input.source==='zip'?zipFiles(input.zip,true):sources(input.files,true)
      Object.assign(source,{kind:'本地文件',label:plainLabel([...files.keys()].join(' · ')),license:localLicense(files)})
      const names=[...files.keys()]
      if((names.length>26||names.filter(n=>/\.(svg|html?)$/i.test(n)).length>1)&&!names.some(n=>/(^|\/)manifest\.json$/.test(n))){
        const repo=localRepo(files,input.source==='zip'?'本地压缩包':'本地组件集')
        s.repo=repo;s.localFiles=files
        Object.assign(source,{label:repo.slug,signature:repo.sha})
        return brief(s,'files',{repo})
      }
      return readFiles(s,files)
    }
    default:throw Error('请选择导入方式')
  }
}
function describe(s,raw){
  s.samples=validateSamples({nodes:raw.nodes,effects:raw.effects})
  s.selection=raw.target
  s.warnings=raw.warnings
  s.pending=undefined
  return {target:raw.target,parent:raw.parent,children:raw.children,warnings:raw.warnings,nodes:s.samples.nodes.map(({label})=>label),
    effects:s.samples.effects.map(({values,...e})=>({...e,channels:Object.keys(values)}))}
}
function provenance(s){
  const {selection}=s
  const src=display(s.source)
  if(selection)src.label=plainLabel(src.label+' · '+selection.label)
  return {...src,warnings:[...new Set([...src.warnings,...s.warnings])].slice(0,24)}
}
async function review(s,input){
  const known=['MIT','Apache-2.0','ISC','BSD-3-Clause'].includes(s.source.license)
  const options=details.parse({...input.options,...(known?{license:s.source.license}:{})})
  const src=provenance(s)
  let row=s.native
  if(!row){
    check(s.samples,'请先选择网页动效')
    const draft=vectorDraft(s.samples,input.selected)
    const files=vectorFiles(draft,options,{...src,licenseText:s.source.licenseText})
    row=inspectContents(files)
  }
  checkPackage(row)
  // Only our generated drawing factory may be evaluated before approval.
  // Package uploads are tested at registration after explicit consent.
  if(!s.native){
    try{await s.pool.use(browser=>auditPackage(row,browser))}
    catch(e){throw Error('预检未通过。'+messageFor(e)+'。请尝试完整组合、父元素或其他源码。')}
    s.abort.signal.throwIfAborted()
  }
  const meta=metadata({...options,category:row.manifest.category})
  const source={...src,license:src.license==='未知'?row.manifest.license:src.license}
  s.pending={row,meta,source}
  return {hash:row.hash,manifest:row.manifest,key:row.key,files:row.files,source}
}
export function createImporter(collection,port){
  const sessions=new Map()
  let importing=false
  const dispose=s=>{
    sessions.delete(s.id)
    s.abort.abort()
    s.pending=undefined
    s.picker=null
  }
  const clean=setInterval(()=>{
    for(const s of sessions.values())if(!s.busy&&Date.now()-s.touched>8*60_000)dispose(s)
  },30000)
  clean.unref()
  function close(){
    clearInterval(clean)
    for(const s of sessions.values())dispose(s)
  }
  const select=async(s,input)=>{
    if(['discover','previewPage','adopt','batchReview'].includes(input.op)){
      check(s.repo&&!s.picker,'请重新打开组件集')
      s.gallery??=await createGallery(s)
      if(input.op==='discover')return {items:s.gallery.items,notes:s.gallery.notes}
      if(input.op==='previewPage')return s.gallery.previewPage(input.keys)
      const state=await s.gallery.adopt(input.key)
      if(input.op==='adopt'){
        Object.assign(s,state,{pending:undefined,native:undefined})
        return brief(s,'edit',{draft:state.draft,selected:state.selected,title:state.title})
      }
      s.batch??=new Map()
      check(s.batch.has(input.key)||s.batch.size<12,'每批最多加入 12 个动效')
      const single={...s,...state,native:undefined,pending:undefined}
      const plan=await review(single,{selected:state.selected,options:{category:'fx',name:state.title,folder:input.folder}})
      s.batch.set(input.key,single.pending)
      return {...plan,licenseText:state.source.licenseText}
    }
    if(input.op==='clearBatch'){s.batch?.clear();return {cleared:true}}
    if(input.op==='choose'){
      check(s.repo&&!s.picker,'请先选择 GitHub 仓库')
      Object.assign(s,{samples:undefined,selection:undefined,native:undefined,warnings:[],pending:undefined,
        source:{kind:s.repo.local?'本地文件':'GitHub',label:s.repo.source.slice(0,620),license:s.repo.license,signature:s.repo.sha,warnings:[]}})
      if(s.localFiles){
        const names=z.array(z.string()).min(1).max(26).parse(input.names)
        const files=sources(names.map(name=>({name,content:s.localFiles.get(name)})))
        return readFiles(s,files,{license:s.localFiles.get(s.repo.licenseFile)})
      }
      const read=await chosenFiles(s.repo,input.names)
      return readFiles(s,read.files,read)
    }
    if(input.op==='view'){
      check(s.picker,'请先打开预览')
      const a=action.parse(input.action)
      const result=await s.picker.action(a)
      if(result.address)Object.assign(s.source,{label:result.address,signature:result.fingerprint})
      if(['scroll','click'].includes(a.kind)){
        s.samples=undefined
        s.selection=undefined
        s.pending=undefined
        s.warnings=[]
      }
      return a.kind==='pick'?describe(s,result):result
    }
    if(input.op==='draft'){
      check(s.samples,'请先在预览中选取动效')
      return vectorDraft(s.samples,input.selected)
    }
    if(input.op==='reference'){
      const opts=details.parse(input.options)
      const item=collection.reference(metadata(opts),provenance(s))
      dispose(s)
      return {item}
    }
    if(input.op==='review')return review(s,input)
    if(input.op==='confirm'||input.op==='confirmOne'){
      const batch=input.op==='confirmOne'
      const pending=batch?s.batch?.get(input.key):s.pending
      check(!importing,'另一项导入仍在验证，请稍后重试')
      check(input.rights===true&&pending&&pending.row.hash===input.hash,'请先核对来源、许可和待入库版本')
      const {meta,source}=pending
      checkPackage(pending.row)
      const row=stage(pending.row.files)
      check(row.hash===input.hash,'入库前的文件校验不一致，已停止')
      importing=true
      try{
        const report=await collection.pool.use(browser=>register(row.folder,row.hash,browser))
        const item=collection.component(meta,source,row.key)
        if(batch)s.batch.delete(input.key)
        else dispose(s)
        return {key:row.key,item,verified:{repeatable:report.report.repeatable,changed:report.report.changed,frames:report.report.times.length}}
      }finally{importing=false}
    }
    throw Error('未知的导入操作')
  }
  async function actionFor(input){
    plainKeys(input)
    if(input.op==='open'){
      check(sessions.size<4,'导入窗口过多，请先关闭其他导入窗口')
      const id=input.id?z.uuid().parse(input.id):uid()
      check(!sessions.has(id),'请勿重复打开导入任务')
      const s={id,pool:collection.pool,touched:Date.now(),busy:true,abort:new AbortController(),source:{kind:'',label:'',license:'未知',signature:'',warnings:[]},warnings:[]}
      sessions.set(s.id,s)
      try{return await init(s,input,port())}catch(e){dispose(s);throw e}finally{s.busy=false}
    }
    const s=sessions.get(z.uuid().parse(input.id))
    if(input.op==='close'){if(s&&!s.registering)dispose(s);return {closed:true}}
    check(s,'拾取会话已关闭或已超时，请重新打开网页')
    s.touched=Date.now()
    const lightweight=input.op==='view'&&['frame','hover','hit'].includes(input.action?.kind)
    if(lightweight){
      if(s.busy||s.rendering)return {skippedFrame:true}
      s.rendering=true
      try{return await select(s,input)}finally{s.rendering=false}
    }
    check(!s.busy,'上一次拾取尚未完成')
    s.busy=true
    s.registering=input.op==='confirm'||input.op==='confirmOne'
    try{return await select(s,input)}finally{s.busy=false;s.registering=false}
  }
  return {action:actionFor,close}
}
