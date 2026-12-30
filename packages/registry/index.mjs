import fs from 'node:fs'
import path from 'node:path'
import { buildSync } from 'esbuild'
import { z } from 'zod'
import { at, resolveInput, safe, inside, json, pretty, check, ensure, digest, newFile } from '../core/paths.mjs'
import { allowedFiles, validateManifest, validateParams, paramMap, filterSchema } from './schema.mjs'
import { keyOf } from '../renderer/project.mjs'
import { latest, search } from './search.mjs'

export const stock=at('packages','presets'),extras=at('local','registry'),inbox=at('local','inbox')
export const stockIndex=at('packages','registry','builtin.json')
const allowedImports=new Set(['three','three/addons/geometries/RoundedBoxGeometry.js'])
export function checkImport(m,name,kind){
  check(kind==='import-statement'&&m?.dependencies.three&&allowedImports.has(name),'不允许的组件依赖 '+name)
}
const fixture=z.strictObject({times:z.array(z.number().min(0)).min(2).max(10),change:paramMap})
export function inspect(dir) {
  const absolute=resolveInput(dir)
  const base=[stock,extras,inbox].find(b=>inside(b,absolute))
  check(base&&path.dirname(absolute)===base,'请选择 packages/presets 或 local/inbox 中独立的组件目录')
  const folder=safe(base,dir)
  // Finder may have visited this folder. Ignore its regular metadata only,
  // never arbitrary hidden files, linked files or actual component content.
  const all=fs.readdirSync(folder).filter(name=>{
    if(name!=='.DS_Store'&&!(name.startsWith('._')&&allowedFiles.includes(name.slice(2))))return true
    const meta=fs.lstatSync(path.join(folder,name))
    return !meta.isFile()||meta.nlink!==1
  }).sort()
  check(all.join('|')===[...allowedFiles].sort().join('|'),'包内只能包含协议中规定的六个文件。未知内容保持待验证。')
  const files={}
  for(const file of all) {
    const full=safe(folder,path.join(folder,file))
    const stat=fs.lstatSync(full)
    check(stat.isFile()&&stat.size<=512*1024&&stat.size>0&&stat.nlink===1,'不接受硬链接、空文件或超限文件 '+file)
    files[file]=fs.readFileSync(full,'utf8')
  }
  return inspectContents(files,folder)
}
export function inspectContents(original,folder){
  const names=Object.keys(original).sort()
  check(names.join('|')===[...allowedFiles].sort().join('|'),'组件协议文件不完整')
  const files=Object.fromEntries(names.map(n=>{
    const data=original[n]
    check(typeof data==='string'&&data&&Buffer.byteLength(data)<=512*1024,'组件文件为空或超过限制 '+n)
    return [n,data]
  }))
  const manifest=validateManifest(JSON.parse(files['manifest.json']))
  const example=JSON.parse(files['example.json'])
  validateParams(manifest,example)
  check(JSON.stringify(example)===JSON.stringify(manifest.exampleParams),'示例配置与 manifest 不一致')
  const test=fixture.parse(JSON.parse(files['test.json']))
  check(test.times.every(t=>t<=manifest.defaultDuration)&&new Set(test.times).size>=2,'测试时间不合法')
  validateParams(manifest,test.change)
  check(Object.keys(test.change).some(k=>test.change[k]!==manifest.parameterSchema[k].default),'请提供能改变画面的测试参数')
  const code=files['index.mjs']
  // Parse only. No require(), dynamic import, npm hooks or package-provided tests here.
  // Mark every import external so validation never reads another module or runs its code.
  const info=buildSync({stdin:{contents:code,loader:'js'},external:['*'],bundle:true,treeShaking:false,
    write:false,metafile:true,format:'esm',target:'es2022',platform:'browser',logLevel:'silent'})
  for(const spec of info.metafile.inputs['<stdin>'].imports)checkImport(manifest,spec.path,spec.kind)
  check(/\bexport\s+default\b/.test(code),'必须导出默认工厂')
  check(!/\b(?:requestAnimationFrame|setInterval|setTimeout|eval|Function|fetch|XMLHttpRequest|WebSocket|importScripts|Worker)\s*\(|Math\s*\.\s*random\s*\(|\bimport\s*\(/.test(code),'组件不得另起时钟、请求网络或执行动态代码')
  check(!/\bfrom\s*['"]three(?:\/|['"])/.test(code)||manifest.dependencies.three,'清单缺少 Three.js 依赖')
  const hash=digest(JSON.stringify(files))
  return {key:keyOf(manifest),folder,hash,manifest,files,test}
}
export function approved() {
  const map=new Map()
  const descriptors=json(safe(at('packages','registry'),stockIndex))
  for(const d of descriptors)check(typeof d.dir==='string'&&d.dir.startsWith('packages/presets/'),'内置索引路径无效')
  const custom=fs.readdirSync(extras,{withFileTypes:true}).filter(f=>f.isFile() && /^[a-f0-9]{64}\.json$/.test(f.name))
  for(const {name} of custom){
    const d=json(safe(extras,path.join(extras,name)))
    check(typeof d.key==='string'&&name===digest(d.key)+'.json'&&/^[a-f0-9]{64}$/.test(d.sha256)&&
      d.dir==='local/registry/'+d.sha256,'注册描述符无效')
    descriptors.push(d)
  }
  for(const d of descriptors) {
    const row=inspect(d.dir)
    check(row.hash===d.sha256&&row.key===d.key,'组件指纹不匹配，已阻止执行 '+d.key,'PIN_MISMATCH')
    check(!map.has(row.key),'重复注册 '+row.key,'DUPLICATE')
    map.set(row.key,row)
  }
  return map
}
let cache, cachedSignature
export function registry(force=false) {
  // exFAT can keep the directory's creation timestamp across child additions.
  // Compare the approved descriptor names/content across CLI, Studio and MCP processes.
  const names=fs.readdirSync(extras).filter(name=>/^[a-f0-9]{64}\.json$/.test(name)).sort()
  const signature=[digest(fs.readFileSync(safe(at('packages','registry'),stockIndex))),
    ...names.map(name=>name+digest(fs.readFileSync(safe(extras,path.join(extras,name)))))].join(':')
  if(!force&&cache&&cachedSignature===signature)return cache
  const rows=approved()
  const all=[...rows.values()].map(r=>r.manifest),current=latest(all)
  const resolve=ref=>{
    const key=ref.includes('@')?ref:keyOf(current.find(m=>m.id===ref)||{})
    check(rows.has(key),'找不到组件或版本 '+ref,'UNKNOWN_VERSION')
    return rows.get(key)
  }
  cachedSignature=signature
  return cache={rows,all,current,resolve,manifest:ref=>resolve(ref).manifest,
    hash:digest([...rows.values()].map(r=>r.hash).join('')),
    search:(q='',filters={},limit=100)=>search(current,q,filterSchema.parse(filters),limit)}
}
export function summary(r) {
  const m=r.manifest||r
  return {id:m.id,version:m.version,name:m.name,description:m.description,category:m.category,
    triggers:m.supportedTriggers,renderer:m.renderer,supportsAlpha:m.supportsAlpha,requiresBackdrop:m.requiresBackdrop}
}
export function validateDirectory(dir) {
  const row=inspect(dir)
  return {key:row.key,sha256:row.hash,manifest:row.manifest,status:'validated',executed:false}
}
export async function register(dir,sha256,browser) {
  const row=inspect(dir)
  check(inside(inbox,row.folder)||inside(stock,row.folder),'只接受待验证包')
  check(row.hash===sha256,'来源未确认。请审阅全部源码后明确提交 validate 返回的 SHA-256','NEEDS_APPROVAL')
  check(!registry(true).rows.has(row.key),'这个版本已存在，必须增加版本号','DUPLICATE')
  // Only reviewed source reaches the isolated, network-blocked browser smoke test.
  const {auditPackage}=await import('../exporter/source.mjs')
  let thumbnail
  const report=await auditPackage(row,browser,bytes=>{thumbnail=bytes})
  const dest=safe(extras,path.join(extras,row.hash))
  const target=safe(extras,path.join(extras,digest(row.key)+'.json'))
  if(!fs.existsSync(dest)) {
    ensure(dest)
    for(const [file,data] of Object.entries(row.files))newFile(path.join(dest,file),data)
  }
  check(inspect(dest).hash===row.hash,'注册副本不完整')
  const image=safe(extras,path.join(extras,row.hash+'.png'))
  if(!fs.existsSync(image))newFile(image,thumbnail)
  newFile(target,pretty({key:row.key,sha256:row.hash,dir:'local/registry/'+row.hash}))
  registry(true)
  return {key:row.key,sha256:row.hash,status:'registered',report}
}

