import fs from 'node:fs'
import path from 'node:path'
import {dataRoot,at,json,safe,check,uid,newFile,pretty,segment} from './paths.mjs'
import { registry } from '../registry/index.mjs'
import { validateProject,validateParams } from '../registry/schema.mjs'
import {projectOf,keyOf} from '../renderer/project.mjs'

const base=at('local','projects')
export function cleanProject(raw) {
  return validateProject(raw,registry().manifest)
}
function readProject(file) {
  const stat=fs.statSync(file)
  check(stat.isFile()&&stat.size<=26*1024*1024,'只接受不超过 26 MiB 的方案 JSON')
  return cleanProject(json(file))
}
export function projectInput(input,params) {
  if(params&&(typeof input!=='string'||input.endsWith('.json')))throw Error('params 仅用于单个组件。请在方案的对应图层中设置参数')
  if(input&&typeof input==='object')return cleanProject(input)
  check(typeof input==='string','缺少方案或组件版本')
  if(input.endsWith('.json')) {
    const file=safe(base,input.includes('/')||input.includes('\\')?input:path.join(base,segment(input)))
    return readProject(file)
  }
  const m=registry().manifest(input)
  return projectOf(m,validateParams(m,params))
}
export function saveProject(data,kind='project') {
  const p=cleanProject(data)
  check(['variant','project'].includes(kind),'保存类型无效')
  check(kind!=='variant'||p.layers.length===1,'变体应只含一层')
  const id=kind+'-'+Date.now()+'-'+uid().slice(0,8)+'.json'
  const file=path.join(base,id)
  newFile(file,pretty(p))
  return {id,kind,name:p.name,path:path.relative(dataRoot,file),layers:p.layers.map(keyOf)}
}
export function listProjects() {
  return fs.readdirSync(base).filter(name=>name.endsWith('.json')).map(id=>{
    try {
      const file=safe(base,path.join(base,segment(id)))
      const p=readProject(file)
      return {id,name:p.name,kind:id.startsWith('variant-')?'variant':'project',layers:p.layers.map(keyOf),
        date:fs.statSync(file).mtime.toISOString()}
    } catch(e) {return {id,name:id,error:e.message.slice(0,160)}}
  }).sort((a,b)=>String(b.date||'').localeCompare(a.date||''))
}

