// The catalog is an index over immutable versions. Starring, organizing and
// archiving an item must never change a package or an existing project file.
import path from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {z} from 'zod'
import {at,safe,uid,check,ensure,digest,newFile} from '../core/paths.mjs'
import {cleanProject} from '../core/projects.mjs'
import {registry,inspect,inspectContents,inbox,register} from '../registry/index.mjs'
import {allowedFiles,plainKeys,validateProject} from '../registry/schema.mjs'
import {projectOf,keyOf,pruneAssets} from '../renderer/project.mjs'
import {offlinePool} from '../importer/pool.mjs'
import {translatePackage} from '../importer/canvas.mjs'
import {packageData,sources} from '../importer/files.mjs'

const id=z.uuid()
const clean=max=>z.string().trim().max(max).regex(/^[^\x00-\x1f]*$/)
const title=clean(80).min(1),folder=clean(48)
const kind=z.enum(['component','variant','project','reference'])
const metadata=z.strictObject({name:title,folder:folder.default(''),tags:z.array(clean(28).min(1)).max(14).default([]),notes:z.string().trim().max(500).default(''),
  category:z.enum(['text','ui','fx','scene']).default('ui'),star:z.boolean().default(false),archived:z.boolean().default(false)})
const sourceSchema=z.strictObject({kind:clean(30),label:clean(620),license:clean(100).default('未知'),signature:clean(100).default(''),warnings:z.array(z.string().max(500)).max(25).default([])})
const thumb=z.string().max(280000).regex(/^data:image\/(?:png|webp|jpeg);base64,[a-zA-Z0-9+/]+=*$/)
const ref=clean(100).min(1)
const revision=z.strictObject({rev:z.int().min(1),created:clean(35),source:sourceSchema,ref:ref.optional(),project:z.unknown().optional(),thumb:thumb.optional(),note:clean(160).default('')})
const entry=metadata.extend({id,kind,created:clean(35),modified:clean(35),rev:z.int().min(1)})
const now=()=>new Date().toISOString()
export function stage(files){
  check(Object.keys(files).length===6&&allowedFiles.every(k=>Object.hasOwn(files,k)),'协议包不完整')
  const folder=ensure(path.join(inbox,'incoming-'+uid()))
  for(const key of allowedFiles)newFile(path.join(folder,key),files[key])
  return inspect(folder)
}
export function openCollection(){
  const base=ensure(at('local','collection'))
  const file=safe(base,path.join(base,'library.sqlite'))
  for(const suffix of ['-wal','-journal','-shm'])safe(base,file+suffix)
  const pool=offlinePool()
  const db=new DatabaseSync(file)
  db.exec(`
    PRAGMA busy_timeout=4000;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS snapshots(id TEXT NOT NULL REFERENCES entries(id), rev INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY(id,rev));
    CREATE TABLE IF NOT EXISTS folders(name TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS favorites(ref TEXT PRIMARY KEY);
  `)
  const sql=(q,...args)=>db.prepare(q).run(...args)
  const rows=(q,...args)=>db.prepare(q).all(...args)
  const data=(q,...args)=>rows(q,...args).map(r=>JSON.parse(r.data))
  const trans=fn=>{
    db.exec('BEGIN IMMEDIATE')
    try{const value=fn();db.exec('COMMIT');return value}catch(e){db.exec('ROLLBACK');throw e}
  }
  const item=key=>{
    const result=data('SELECT data FROM entries WHERE id=?',id.parse(key))[0]
    check(result,'个人库中找不到该记录')
    return entry.parse(result)
  }
  const record=(key,rev)=>{
    const row=data('SELECT data FROM snapshots WHERE id=? AND rev=?',id.parse(key),z.int().min(1).parse(rev))[0]
    check(row,'找不到这个版本')
    return revision.parse(row)
  }
  const heads=()=>data('SELECT data FROM entries').map(r=>entry.parse(r)).sort((a,b)=>b.modified.localeCompare(a.modified))
  const history=key=>data('SELECT data FROM snapshots WHERE id=? ORDER BY rev DESC',id.parse(key)).map(r=>revision.parse(r))
  const folderAdd=name=>{if(name)sql('INSERT OR IGNORE INTO folders VALUES(?)',folder.parse(name))}
  function saveHead(row){
    const e=entry.parse(row)
    folderAdd(e.folder)
    sql('INSERT INTO entries VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',e.id,JSON.stringify(e))
    return e
  }
  const saveSnap=(key,r)=>sql('INSERT INTO snapshots VALUES(?,?,?)',key,r.rev,JSON.stringify(revision.parse(r)))
  const summarize=({rev,source,ref,created,note,project})=>({rev,source,ref,created,note,
    layers:project?.layers?.map(keyOf),seconds:project?.timeline?.duration})
  const summary=h=>{
    const r=record(h.id,h.rev)
    return {...h,...summarize(r),created:h.created,saved:r.created,thumbnail:!!r.thumb}
  }
  const folders=()=>rows('SELECT name FROM folders ORDER BY name').map(r=>r.name)
  const favorites=()=>rows('SELECT ref FROM favorites').map(r=>r.ref)
  const list=()=>({items:heads().map(summary),folders:folders(),favorites:favorites()})
  function put(meta,type,body,previous){
    const key=previous?.id||uid(),stamp=now()
    const rev=previous?previous.rev+1:1
    const e=saveHead({...metadata.parse(meta),kind:type,id:key,rev,created:previous?.created||stamp,modified:stamp})
    saveSnap(key,{...body,rev,created:stamp})
    return summary(e)
  }
  const metaOf=h=>metadata.parse(Object.fromEntries(Object.keys(metadata.shape).map(k=>[k,h[k]])))
  const add=(meta,kind,body)=>trans(()=>put(meta,kind,body))
  const component=(meta,source,key)=>trans(()=>{
    const m=registry().manifest(key)
    const prev=heads().find(h=>h.kind==='component'&&record(h.id,h.rev).ref.split('@')[0]===m.id&&!h.archived)
    return put({...meta,star:prev?.star||false},'component',{ref:key,source,note:'v'+m.version},prev)
  })
  const save=input=>{
    const project=cleanProject(input.project)
    const type=project.layers.length===1?'variant':'project'
    const prior=input.id?item(input.id):null
    if(prior)check(['variant','project'].includes(prior.kind)&&prior.rev===input.rev,'版本已变化，请刷新个人库后再保存')
    const c=registry().manifest(keyOf(project.layers.at(-1)))
    const m=metadata.parse({...(prior?metaOf(prior):{category:c.category}),name:project.name,...input.meta})
    return trans(()=>put(m,type,{project:{...project,name:m.name},source:{kind:'工作台',label:(input.origin||'自定义预设').slice(0,620)},
      note:input.note||'',thumb:input.thumb},prior))
  }
  function open(key,rev){
    const e=item(key),r=record(key,rev??e.rev)
    check(e.kind!=='reference','仅供参考的记录没有可播放的源码')
    const project=r.project?cleanProject(r.project):projectOf(registry().manifest(r.ref))
    return {...project,name:e.name}
  }
  function update(input){
    const e=item(input.id)
    check(input.rev==null||input.rev===e.rev,'版本已变化，请重新打开')
    return summary(saveHead({...e,...metadata.parse({...metaOf(e),...input.meta}),modified:now()}))
  }
  function editFolder({before,after}){
    const name=folder.parse(after)
    if(!before){check(name,'请输入分组名称');folderAdd(name);return {ok:true}}
    folder.parse(before)
    for(const h of heads())if(h.folder===before)saveHead({...h,folder:name})
    sql('DELETE FROM folders WHERE name=?',before)
    folderAdd(name)
    return {ok:true}
  }
  function pack(){
    const refs=new Set(favorites())
    const records=heads().map(head=>({head,revisions:history(head.id).reverse()}))
    for(const {revisions} of records)for(const r of revisions){
      if(r.ref)refs.add(r.ref)
      for(const l of r.project?.layers||[])refs.add(keyOf(l))
    }
    return {format:'VibeMotion.Collection',schema:1,created:now(),records,folders:folders(),favorites:favorites(),packages:bundleFor(refs)}
  }
  function bundleFor(refs,strict=false){
    const lib=registry(),packages=[]
    for(const ref of refs){
      const row=lib.resolve(ref)
      if(row.folder.startsWith(at('packages','presets')+path.sep))continue
      // Include only a re-verifiable generated package. Hand-reviewed CLI
      // extensions stay as versioned dependencies on a new machine.
      try{
        const {files}=translatePackage(row)
        check(files['index.mjs']===row.files['index.mjs'],'仅保留依赖标识')
        packages.push({ref,hash:row.hash,files})
      }catch{
        check(!strict,'组件 '+ref+' 需要单独审查安装，暂时不能装入分享包。可改为导出方案 JSON。')
        packages.push({ref,hash:row.hash})
      }
    }
    return packages
  }
  const packageSchema=z.strictObject({ref,hash:z.string().regex(/^[0-9a-f]{64}$/),files:z.record(z.string(),z.string()).optional()})
  function share(raw){
    const lib=registry()
    const project=pruneAssets(cleanProject(raw),k=>lib.manifest(k),false)
    const refs=new Set(project.layers.map(keyOf))
    const versions=Object.fromEntries([...refs].map(k=>[k,lib.resolve(k).hash]))
    return {format:'VibeMotion.Project',schema:1,project,versions,packages:bundleFor(refs,true)}
  }
  async function openShare(raw,approve){
    plainKeys(raw)
    const data=z.strictObject({format:z.literal('VibeMotion.Project'),schema:z.literal(1),project:z.unknown(),
      versions:z.record(ref,z.string().regex(/^[0-9a-f]{64}$/)),packages:z.array(packageSchema).max(16)}).parse(raw)
    const signature=digest(JSON.stringify(data)),lib=registry()
    const pending=checkPackages(data.packages,true)
    const resolve=k=>pending.get(k)||lib.resolve(k)
    const project=validateProject(data.project,k=>resolve(k).manifest)
    const needed=new Set(project.layers.map(keyOf))
    check(Object.keys(data.versions).length===needed.size&&data.packages.every(p=>needed.has(p.ref)),'项目包包含未引用的依赖')
    for(const key of needed)check(resolve(key).hash===data.versions[key],'组件版本指纹不匹配 '+key)
    const plan={signature,name:project.name,layers:project.layers.length,versions:[...needed],install:[...pending.keys()]}
    if(!approve)return plan
    check(signature===approve,'项目包内容发生变化，请重新检查')
    await installPackages(pending)
    return {...plan,project}
  }
  function checkPackages(packages,strict=false){
    const lib=registry(),pending=new Map()
    check(new Set(packages.map(p=>p.ref)).size===packages.length,'项目包含重复组件')
    for(const {ref:key,hash,files} of packages){
      if(lib.rows.has(key)){check(lib.resolve(key).hash===hash,'本地存在内容不同的同版本组件 '+key);if(!strict)continue}
      check(files,'需要先手动审查并安装组件 '+key)
      const pkg=packageData(sources(Object.entries(files).map(([name,content])=>({name,content}))))
      check(pkg&&!pending.has(key),'缺少协议包或版本号冲突')
      const row=inspectContents(pkg)
      check(row.hash===hash&&row.key===key,'备份中的组件指纹不符')
      const generated=translatePackage(row)
      check(generated.files['index.mjs']===row.files['index.mjs'],'拒绝未转换的原始模块')
      if(!lib.rows.has(key))pending.set(key,row)
    }
    return pending
  }
  async function installPackages(pending){
    if(pending.size)await pool.use(async browser=>{
      for(const row of pending.values()){
        const copy=stage(row.files)
        await register(copy.folder,row.hash,browser)
      }
    })
  }
  async function migrate(raw,approve){
    plainKeys(raw)
    const backup=z.strictObject({format:z.literal('VibeMotion.Collection'),schema:z.literal(1),created:clean(35),
      records:z.array(z.strictObject({head:entry,revisions:z.array(revision).min(1).max(1000)})).max(3000),
      folders:z.array(folder).max(1000),favorites:z.array(ref).max(3000),
      packages:z.array(packageSchema).max(400)}).parse(raw)
    const signature=digest(JSON.stringify(backup))
    const lib=registry(),pending=checkPackages(backup.packages),existing=new Set(heads().map(h=>h.id))
    const records=backup.records.filter(r=>!existing.has(r.head.id))
    check(new Set(records.map(r=>r.head.id)).size===records.length,'备份中有重复记录')
    const resolve=key=>pending.get(key)?.manifest||lib.manifest(key)
    for(const {head,revisions} of records){
      check(head.rev===revisions.length&&revisions.every((r,i)=>r.rev===i+1),'版本历史不连续')
      for(const r of revisions){
        if(head.kind==='component')check(r.ref&&keyOf(resolve(r.ref))===r.ref&&!r.project,'组件引用应指向已固定的版本')
        else if(head.kind==='reference')check(!r.ref&&!r.project,'参考记录不应包含代码')
        else {check(r.project&&!r.ref,'方案丢失');r.project=validateProject(r.project,resolve)}
      }
    }
    backup.favorites.forEach(k=>check(keyOf(resolve(k))===k,'收藏版本无效'))
    const plan={signature,items:records.length,skipped:backup.records.length-records.length,packages:[...pending.keys()],folders:backup.folders.length}
    if(!approve)return plan
    check(signature===approve,'备份发生改变，请重新检查')
    await installPackages(pending)
    return trans(()=>{
      for(const {head,revisions} of records){
        check(!rows('SELECT id FROM entries WHERE id=?',head.id).length,'条目已存在，拒绝覆盖')
        saveHead(head)
        for(const r of revisions)saveSnap(head.id,r)
      }
      backup.folders.forEach(folderAdd)
      for(const key of backup.favorites)sql('INSERT OR IGNORE INTO favorites VALUES(?)',key)
      return {...plan,restored:true}
    })
  }
  async function action(input){
    const {op}=input
    switch(op){
      case 'list':return list()
      case 'get':return open(input.id,input.rev)
      case 'history':return history(input.id).map(summarize)
      case 'save':return save(input)
      case 'update':return trans(()=>update(input))
      case 'folder':return trans(()=>editFolder(input))
      case 'favorite':{
        const key=keyOf(registry().manifest(ref.parse(input.ref)))
        sql(z.boolean().parse(input.value)?'INSERT OR IGNORE INTO favorites VALUES(?)':'DELETE FROM favorites WHERE ref=?',key)
        return {ok:true}
      }
      case 'copy':{
        const e=item(input.id),r=record(e.id,input.rev??e.rev)
        const meta={...metaOf(e),name:(e.name.slice(0,72)+' 副本'),star:false,archived:false}
        if(e.kind==='component')return save({project:open(e.id,input.rev),meta,origin:r.source.label})
        return add(meta,e.kind,r)
      }
      case 'rollback':{
        const e=item(input.id),r=record(e.id,input.rev)
        return trans(()=>put(metaOf(e),e.kind,{...r,note:'从第 '+input.rev+' 版恢复'},e))
      }
      case 'share':return share(input.project)
      case 'openShare':return openShare(input.data,input.approve)
      case 'backup':return pack()
      case 'restore':return migrate(input.backup,input.approve)
      default:throw Error('未知个人库操作')
    }
  }
  const thumbnail=(key,rev)=>{
    const {thumb}=record(key,rev)
    check(thumb,'尚无缩略图')
    return thumb
  }
  return {list,action,thumbnail,component,pool,reference:(meta,source)=>add(meta,'reference',{source}),close:()=>{pool.close();db.close()}}
}
