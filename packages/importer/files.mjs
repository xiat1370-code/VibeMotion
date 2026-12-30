import {inflateRawSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {check,digest} from '../core/paths.mjs'
import {allowedFiles} from '../registry/schema.mjs'
import {readURL,target} from './net.mjs'

export const limits={file:512*1024,chosen:26,total:2500*1024,entries:800}
export function cleanPath(name){
  check(typeof name==='string'&&name.length<=320&&name&&!/[\\:*?"<>|\x00-\x1f]/.test(name)&&
    name.split('/').every(p=>p&&p!=='.'&&p!=='..'&&!/[. ]$/.test(p)),'不安全或无法读取的文件名')
  return name
}
const accept=name=>!/(^|\/)(node_modules|\.git|\.env|\.cache|\.[^/]+)(\/|$)/i.test(name)&&
  /(?:\.(?:css|html?|m?js|svg)|(?:^|\/)(?:LICENSE(?:\.\w+)?|COPYING|README\.md|manifest\.json|example\.json|test\.json|package\.json))$/i.test(name)
export const isLicense=s=>/(?:^|\/)(LICENSE(?:\.\w+)?|COPYING)$/i.test(s)
// A single notice must cover the selected tree. Keep mixed, partial or modified
// terms unclassified. This is a label only, never a substitute for consent.
export function localLicense(files){
  const names=[...files.keys()]
  const notices=names.filter(isLicense)
  if(notices.length!==1)return '未知'
  const name=notices[0],base=name.slice(0,name.lastIndexOf('/')+1)
  if(!names.every(n=>n.startsWith(base)))return '未知'
  const text=files.get(name).trim()
  if(text.length>128000)return '未知'
  const first=text.indexOf('Permission is hereby granted')
  const last=text.lastIndexOf('SOFTWARE.')
  if(first<0||last<first)return '未知'
  const header=text.slice(0,first).split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  if(/^(?:The )?MIT License(?: \(MIT\))?$/i.test(header[0]))header.shift()
  if(!header.length||!header.every(s=>/^Copyright (?:\(c\)|©) .+/i.test(s)))return '未知'
  const tail=text.slice(last+9).trim().split(/\r?\n/).filter(Boolean)
  if(tail.some(s=>!/^Source: https?:\/\/\S+$/.test(s)&&!/^Editor adaptation: [^\r\n]{1,512}$/.test(s)))return '未知'
  // SPDX MIT permission, attribution and warranty clauses, whitespace folded.
  const body=text.slice(first,last+9).replace(/\s+/g,' ')
  return digest(body)==='fe2a9817987f862eaced948f0468c7f51d2fedfc48c5c505b246a49a3870e9a5'?'MIT':'未知'
}
const decode=buf=>new TextDecoder('utf-8',{fatal:true}).decode(buf)
export function sources(list,inventory=false){
  check(Array.isArray(list)&&list.length>0&&list.length<=(inventory?limits.entries:limits.chosen),'请选择 1–26 个相关源码文件')
  const files=new Map()
  let size=0
  for(const {name,content} of list){
    cleanPath(name)
    check(accept(name)&&!files.has(name),'请选择不重名的 HTML、CSS、JS、SVG 或协议文件')
    check(typeof content==='string'&&!content.includes('\0')&&Buffer.byteLength(content)<=limits.file,'源码应为 UTF-8 文本，单文件最多 512 KiB')
    size+=Buffer.byteLength(content)
    check(size<=limits.total,'源码合计不能超过 2.4 MiB')
    files.set(name,content.replace(/^\uFEFF/,''))
  }
  return files
}
export function packageData(files){
  const manifests=[...files.keys()].filter(n=>/(^|\/)manifest\.json$/.test(n))
  if(!manifests.length)return null
  check(manifests.length===1,'一次只导入一个协议包，请缩小文件选择范围')
  const prefix=manifests[0].slice(0,-'manifest.json'.length)
  check(allowedFiles.every(f=>files.has(prefix+f))&&files.size===allowedFiles.length,'协议包只接受六个文件，须包含 '+allowedFiles.join('、'))
  return Object.fromEntries(allowedFiles.map(k=>[k,files.get(prefix+k)]))
}
export function zipFiles(encoded,inventory=false){
  check(typeof encoded==='string'&&/^[a-zA-Z0-9+/]+=*$/.test(encoded)&&encoded.length<=10*1024*1024,'ZIP 文件无效或超过 7.5 MiB')
  // Inspect the central directory in memory. Never extract paths to disk.
  const b=Buffer.from(encoded,'base64')
  const e=b.lastIndexOf(Buffer.from([0x50,0x4b,5,6]))
  check(e>=0&&e+22<=b.length&&b.readUInt32LE(e+4)===0,'请选择标准的单卷 ZIP')
  const count=b.readUInt16LE(e+10)
  check(count>0&&count<=limits.entries,'ZIP 条目过多，请只打包组件源码')
  let pos=b.readUInt32LE(e+16),total=0
  const result=[]
  for(let i=0;i<count;i++){
    check(pos+46<=e&&b.readUInt32LE(pos)===0x02014b50,'ZIP 目录不完整')
    const flags=b.readUInt16LE(pos+8),method=b.readUInt16LE(pos+10)
    const packed=b.readUInt32LE(pos+20),size=b.readUInt32LE(pos+24)
    const n=b.readUInt16LE(pos+28),offset=b.readUInt32LE(pos+42)
    const name=decode(b.subarray(pos+46,pos+46+n))
    const unix=b.readUInt16LE(pos+40)&0xf000
    pos+=46+n+b.readUInt16LE(pos+30)+b.readUInt16LE(pos+32)
    check(!(flags&1)&&unix!==0xa000&&[0,8].includes(method),'拒绝加密文件、链接和不支持的压缩方式')
    cleanPath(name.replace(/\/$/,''))
    if(name.endsWith('/')||name.startsWith('__MACOSX/')||!accept(name))continue
    check(size<=limits.file&&offset+30<=e&&b.readUInt32LE(offset)===0x04034b50,'ZIP 条目过大或已损坏')
    const length=b.readUInt16LE(offset+26)
    const start=offset+30+length+b.readUInt16LE(offset+28)
    check(start+packed<=e&&name===decode(b.subarray(offset+30,offset+30+length)),'ZIP 路径不一致')
    check((total+=size)<=limits.total&&result.length<(inventory?limits.entries:limits.chosen),'请只打包本次动效使用的文件')
    const bytes=b.subarray(start,start+packed)
    const content=method===0?bytes:inflateRawSync(bytes,{maxOutputLength:limits.file})
    check(content.length===size,'ZIP 内容不完整')
    result.push({name,content:decode(content)})
  }
  return sources(result,inventory)
}
// A single commit-pinned archive avoids one API request per thumbnail.
// The archive is never unpacked to disk. Require an exact match with the
// original Git tree, including the separately selected license.
export async function repositoryArchive(repo,signal,read=readURL){
  const host='codeload.github.com'
  const url='https://'+host+'/'+repo.slug+'/zip/'+repo.sha
  const zip=await read(url,{hosts:[host],signal,max:7500*1024,timeout:18000})
  const unpacked=zipFiles(zip.body.toString('base64'),true),files=new Map()
  const entries=new Map(repo.files.map(f=>[f.name,f.blob]))
  if(repo.licenseFile)entries.set(repo.licenseFile,repo.licenseBlob)
  for(const [entry,content] of unpacked){
    const name=entry.slice(entry.indexOf('/')+1),expected=entries.get(name)
    if(!expected)continue
    const bytes=Buffer.from(content,'utf8')
    const actual=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
    if(actual===expected)files.set(name,content)
  }
  return files
}
const hosts=['api.github.com','raw.githubusercontent.com']
const part=s=>encodeURIComponent(s)
export function parseRepository(value){
  const u=target(value)
  check(u.protocol==='https:'&&/^(www\.)?github\.com$/.test(u.hostname)&&!u.port,'请输入公开的 https://github.com/作者/仓库 网址')
  const [owner,raw,kind,ref,...rest]=u.pathname.split('/').filter(Boolean).map(v=>decodeURIComponent(v))
  const repo=raw?.replace(/\.git$/,'')
  check([owner,repo].every(s=>s&&/^[\w.-]{1,100}$/.test(s)&&s!=='.'&&s!=='..')&&(!kind||(['tree','blob'].includes(kind)&&ref&&/^[\w.-]{1,128}$/.test(ref)&&ref!=='.'&&ref!=='..')),'支持仓库首页、分支目录或具体源码文件链接')
  const path=rest.length?cleanPath(rest.join('/')):''
  return {owner,repo,ref,kind,path}
}
export async function repository(value,read=readURL) {
  const {owner,repo,ref,path,kind}=parseRepository(value)
  const slug=owner+'/'+repo
  const base='https://api.github.com/repos/'+slug
  const api=async route=>JSON.parse((await read(base+route,{hosts,max:5*1024*1024,accept:'application/vnd.github+json'})).body.toString())
  const meta=await api('')
  check(!meta.private&&meta.default_branch,'只支持公开仓库')
  const branch=ref||meta.default_branch
  const tree=await api('/git/trees/'+part(branch)+'?recursive=1')
  check(Array.isArray(tree.tree)&&/^[0-9a-f]{40}$/.test(tree.sha),'无法读取仓库版本')
  const licenseFile=tree.tree.find(f=>f.type==='blob'&&f.mode==='100644'&&!f.path.includes('/')&&isLicense(f.path)&&f.size<128*1024)
  const candidates=tree.tree.filter(f=>f.type==='blob'&&/^100(644|755)$/.test(f.mode)&&f.size>0&&f.size<=limits.file&&accept(f.path)&&
    (!path||(kind==='blob'?path===f.path:f.path.startsWith(path+'/'))))
  check(candidates.length,'这个目录没有可读取的源码，请选择具体 HTML、CSS、SVG、JS 或协议包')
  const files=candidates.slice(0,limits.entries).map(f=>({name:cleanPath(f.path),size:f.size,blob:f.sha}))
  const source='https://github.com/'+slug+'/tree/'+tree.sha+(path?'/'+path:'')
  return {source,slug,files,ref:branch,sha:tree.sha,license:meta.license?.spdx_id||'未知',licenseFile:licenseFile?.path,licenseBlob:licenseFile?.sha,
    truncated:!!tree.truncated||candidates.length>files.length}
}
export async function chosenFiles(repo,names,read=readURL){
  check(Array.isArray(names)&&names.length>0&&names.length<=limits.chosen&&new Set(names).size===names.length,'请选择要读取的文件')
  let total=0
  for(const n of names){
    const f=repo.files.find(file=>file.name===n)
    check(f&&(total+=f.size)<=limits.total,'源码总量超限或目录已改变')
  }
  const load=async name=>{
    const url='https://raw.githubusercontent.com/'+repo.slug+'/'+repo.sha+'/'+cleanPath(name).split('/').map(part).join('/')
    const blob=repo.files.find(f=>f.name===name)?.blob||(name===repo.licenseFile?repo.licenseBlob:'')
    if(/^[0-9a-f]{40}$/.test(blob)) {
      const link='https://api.github.com/repos/'+repo.slug+'/git/blobs/'+blob
      const raw=JSON.parse((await read(link,{hosts,max:limits.file*1.6,accept:'application/vnd.github+json'})).body.toString())
      check(raw.sha===blob&&raw.encoding==='base64'&&raw.size<=limits.file,'文件版本不符或文件过大')
      return {name,content:decode(Buffer.from(raw.content,'base64'))}
    }
    const data=await read(url,{hosts,max:limits.file})
    return {name,content:decode(data.body)}
  }
  const list=[]
  for(let i=0;i<names.length;i+=4)list.push(...await Promise.all(names.slice(i,i+4).map(load)))
  const license=repo.licenseFile?(list.find(f=>f.name===repo.licenseFile)??await load(repo.licenseFile)).content:''
  return {files:sources(list),license,signature:digest(JSON.stringify(list))}
}
