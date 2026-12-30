import http from 'node:http'
import path from 'node:path'
import fs from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {spawn} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {z} from 'zod'
import {at,root,safe,segment,check,inside,exportsRoot} from '../core/paths.mjs'
import {listProjects,saveProject,projectInput,cleanProject} from '../core/projects.mjs'
import {openCollection} from '../collection/index.mjs'
import {liveBridge} from '../core/live.mjs'
import {openWorkspace} from '../core/workspace.mjs'
import {createImporter} from '../importer/index.mjs'
import {registry} from '../registry/index.mjs'
import {messageFor} from '../registry/schema.mjs'
import {studioBundle,makeSource,exportSource} from '../exporter/source.mjs'
import {enqueue,listJobs,getStatus,cancelJob,retryJob,launchWorker} from '../exporter/queue.mjs'

const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.mov':'video/quicktime','.mp4':'video/mp4'}
async function requestJSON(req,limit=26) {
  check(req.headers['content-type']?.split(';')[0]==='application/json' && req.headers['x-vibemotion']==='studio','缺少本地工作台请求标识')
  const chunks=[]
  let size=0
  for await(const chunk of req) {
    size+=chunk.length
    check(size<=limit*1024*1024,'请求超过 '+limit+' MiB')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
function send(res,body,type='application/json; charset=utf-8',status=200) {
  res.writeHead(status,{'Content-Type':type})
  res.end(type.startsWith('application/json')?JSON.stringify(body):body)
}
async function fileResponse(res,file,download=false) {
  const stat=fs.statSync(file)
  check(stat.isFile(),'资源不存在')
  if(download)res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(path.basename(file)))
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':stat.size})
  await pipeline(fs.createReadStream(file),res)
}
const sizeInfo=()=>{
  const s=fs.statfsSync(at('local'))
  return s.bavail*s.bsize
}
function openDir(dir) {
  const file=safe(exportsRoot,dir)
  check(fs.statSync(file).isDirectory()&&inside(exportsRoot,file),'不能打开该目录')
  check(['win32','darwin'].includes(process.platform),'此系统请复制路径打开')
  const mac=process.platform==='darwin'
  const proc=spawn(mac?'/usr/bin/open':path.join(process.env.SystemRoot,'explorer.exe'),[file],{windowsHide:true,stdio:'ignore',detached:true})
  return new Promise((resolve,reject)=>{
    proc.once('error',reject)
    if(mac)proc.once('exit',code=>code===0?resolve({ok:true}):reject(Error('Finder 打开失败，请复制路径打开')))
    else proc.once('spawn',()=>{proc.unref();resolve({ok:true})})
  })
}
export async function start(port=4186) {
  check(Number.isInteger(port)&&port>=0&&port<=65535,'端口无效')
  let personal,picker,editor
  const workspace=()=>editor??=openWorkspace()
  const collection=()=>personal??=openCollection()
  const live=liveBridge(()=>server.address().port)
  const importer=()=>picker??=createImporter(collection(),()=>server.address().port)
  const server=http.createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; worker-src 'none'")
    try {
      const authority='127.0.0.1:'+server.address().port
      const origin='http://'+authority
      check(req.headers.host===authority && (!req.headers.origin||req.headers.origin===origin)&&
        (!req.headers['sec-fetch-site']||['none','same-origin'].includes(req.headers['sec-fetch-site'])),'只接受本机同源请求','FORBIDDEN')
      const url=new URL(req.url,origin)
      const route=decodeURIComponent(url.pathname)
      if(req.method==='GET') {
        if(route==='/api/registry') {
          const lib=registry()
          return send(res,{presets:lib.all,hash:lib.hash,diskFree:sizeInfo(),
            thumbs:Object.fromEntries([...lib.rows].map(([key,row])=>[key,row.hash]))})
        }
        if(route==='/api/version')return send(res,{hash:registry().hash,service:'VibeMotion',version:'3.0.0',root})
        if(route==='/api/collection')return send(res,collection().list())
        if(route==='/api/snapshot'){
          const uri=collection().thumbnail(url.searchParams.get('id'),Number(url.searchParams.get('rev')))
          return send(res,Buffer.from(uri.split(',')[1],'base64'),uri.slice(5,uri.indexOf(';')))
        }
        if(route==='/api/runtime.js')return send(res,await studioBundle(),types['.js'])
        if(route==='/api/projects')return send(res,workspace().annotate(listProjects()))
        if(route==='/api/cover'){
          const uri=workspace().thumbnail(url.searchParams.get('id'))
          check(uri,'没有项目封面')
          return send(res,Buffer.from(uri.split(',')[1],'base64'),uri.slice(5,uri.indexOf(';')))
        }
        if(route==='/api/project')return send(res,projectInput(segment(url.searchParams.get('id'))))
        if(route==='/api/jobs')return send(res,listJobs())
        if(route==='/api/download') {
          const job=getStatus(z.uuid().parse(url.searchParams.get('id')))
          check(job.status==='completed'&&job.format!=='png','文件尚不可用')
          return await fileResponse(res,safe(exportsRoot,job.file),true)
        }
        if(route.startsWith('/api/thumb/')) {
          const hash=route.slice(11)
          check(/^[0-9a-f]{64}$/.test(hash)&&[...registry().rows.values()].some(r=>r.hash===hash),'缩略图不存在')
          const folder=fs.existsSync(at('packages','thumbnails',hash+'.png'))?at('packages','thumbnails'):at('local','registry')
          const target=path.join(folder,hash+'.png')
          if(!fs.existsSync(target))return send(res,'','text/plain',204)
          res.setHeader('Cache-Control','private, max-age=86400, immutable')
          return await fileResponse(res,safe(folder,target))
        }
        const file=route==='/'?'index.html':route.slice(1)
        if(file==='index.html'||file==='icon.svg'||/^assets\/[A-Za-z0-9_.-]+\.(js|woff2|css|svg)$/.test(file)) {
          return await fileResponse(res,safe(at('dist'),at('dist',file)))
        }
      }
      if(req.method==='POST') {
        const data=await requestJSON(req,route==='/api/collection'?96:route==='/api/live'?1:26)
        if(route==='/api/live')return send(res,await live.action(data,req.headers.origin===origin&&req.headers['sec-fetch-site']==='same-origin'))
        if(route==='/api/import')return send(res,await importer().action(data))
        if(route==='/api/workspace')return send(res,workspace().action(data))
        if(route==='/api/collection')return send(res,await collection().action(data))
        if(route==='/api/save')return send(res,saveProject(data.project,data.kind))
        if(route==='/api/check')return send(res,cleanProject(data.project))
        if(route==='/api/jobs')return send(res,enqueue(cleanProject(data.project),data.settings))
        if(route==='/api/cancel')return send(res,cancelJob(z.uuid().parse(data.id)))
        if(route==='/api/retry')return send(res,retryJob(z.uuid().parse(data.id)))
        if(route==='/api/source'){
          const {source,html}=await makeSource(data.project)
          return send(res,{source,html})
        }
        if(route==='/api/export-source')return send(res,await exportSource(data.project))
        if(route==='/api/reveal')return send(res,await openDir(data.directory))
      }
      send(res,{error:'未找到本地资源'},undefined,404)
    }catch(error){
      if(res.headersSent){res.destroy();return}
      send(res,{error:messageFor(error),code:error.code||'INVALID_INPUT'},undefined,
        error.code==='FORBIDDEN'?403:error.code==='ENOENT'?404:400)
    }
  })
  server.once('close',()=>{live.close();picker?.close();personal?.close();editor?.close()})
  server.requestTimeout=60_000
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)})
  if(listJobs().some(j=>j.status==='queued'))launchWorker()
  return server
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  if(!fs.existsSync(at('dist','index.html')))throw Error('请先执行 npm run build')
  const server=await start(Number(process.env.VM_PORT||4186))
  const url='http://127.0.0.1:'+server.address().port+'/'
  console.log('VibeMotion Library  '+url+'\nCtrl+C 停止本地服务')
  for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>{server.close();server.closeAllConnections()})
}

