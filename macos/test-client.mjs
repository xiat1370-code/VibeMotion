// Exercise the staged app in a disposable profile. On Windows this also
// supports testing the identical JS payload with host-native dependencies.
import fs from 'node:fs'
import path from 'node:path'
import {spawn,spawnSync,execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {at} from '../packages/core/paths.mjs'
import {locate} from '../packages/core/environment.mjs'

if(!process.argv[2])throw Error('请指定待验收的 VibeMotion.app')
const app=fs.realpathSync(process.argv[2])
const cwd=path.join(app,'Contents','Resources','app')
const exe=process.platform==='darwin'?path.join(app,'Contents','MacOS','VibeMotion'):fs.realpathSync(process.env.VM_TEST_HOST)
const qa=fs.mkdtempSync(at('.cache','mac-test-'))
const data=path.join(qa,'Library','Application Support','VibeMotion')
const env={...process.env,VM_DATA_ROOT:data,ELECTRON_RUN_AS_NODE:'1'}
delete env.NODE_PATH
delete env.NODE_OPTIONS
for(const k of ['browser','ffmpeg','ffprobe'])env['VM_'+k.toUpperCase()]=locate(k)
function run(...args){
  const r=spawnSync(exe,args,{cwd,env,windowsHide:true,timeout:160000,encoding:'utf8',maxBuffer:8192000})
  assert.equal(r.status,0,[r.error?.message,r.stdout?.slice(-900),r.stderr?.slice(-1200)].join('\n'))
  return r.stdout
}
const cli=(...args)=>JSON.parse(run('packages/cli/index.mjs',...args))
console.log('Runtime',process.platform,process.arch)
console.log(run('macos/check.mjs').trim())
const results=cli('list')
assert.ok(results.length>=42)
if(process.platform==='darwin'){
  const shell=spawnSync(path.join(cwd,'macos/vibemotion'),['list'],{
    cwd:qa,env:{...env,HOME:qa},timeout:60000,encoding:'utf8'})
  assert.equal(shell.status,0,shell.stderr)
  assert.deepEqual(JSON.parse(shell.stdout),results)
}
assert.equal(cli('info','ui.liquid-glass-card').license,'LicenseRef-VibeMotion-Free-Use-1.0')
const list=cli('list','--all-versions')
assert.ok(list.length>=96)
const client=new Client({name:'vm-desktop-qa',version:'1.0.0'})
try{
  const tr=new StdioClientTransport({command:exe,args:[path.join(cwd,'packages/mcp-server/index.mjs')],cwd,env})
  await client.connect(tr)
  const tools=(await client.listTools()).tools
  assert.ok(tools.length>=13)
  const response=await client.callTool({name:'list_presets',arguments:{}})
  assert.deepEqual(response.structuredContent.result,results)
  console.log('CLI & MCP',results.length,'presets,',tools.length,'tools')
}finally{await client.close()}
const source=cli('export','scene.chrome-knot','--out','local/exports/独立网页')
assert.ok(fs.existsSync(source.entry)&&source.entry.startsWith(data+path.sep))
const report=JSON.parse(run('scripts/doctor.mjs'))
assert.ok(report.alpha.clear && report.alpha.partial && report.alpha.solid)
console.log('doctor',report.browser,report.raw)
const service=spawn(exe,['macos/service.mjs'],{cwd,env,windowsHide:true,stdio:['ignore','ignore','inherit','ipc']})
try{
  const ready=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Service timeout')),60000)
    service.once('message',m=>{clearTimeout(timer);resolve(m)})
    service.once('exit',code=>{clearTimeout(timer);reject(Error('service exited '+code))})
  })
  const status=await ready
  assert.equal(status.type,'ready',status.error)
  assert.equal(status.count,results.length)
  assert.equal(status.dataRoot,fs.realpathSync(data))
  assert.deepEqual(status.missing,[])
  const url='http://127.0.0.1:'+status.port
  const projects=await (await fetch(url+'/api/projects')).json()
  assert.equal(projects.length,1)
  const post=async body=>{
    const r=await fetch(url+'/api/import',{method:'POST',headers:{'content-type':'application/json','x-vibemotion':'studio'},body:JSON.stringify(body)})
    const result=await r.json()
    assert.ok(r.ok,result.error)
    return result
  }
  const demo=await post({op:'open',source:'demo'})
  assert.ok(demo.view.list.find(v=>v.label==='button#launch'))
  await post({op:'close',id:demo.id})
  console.log('reopen & offline picker',demo.view.list.length,'candidates')
  for(const format of ['prores4444','mp4','png']){
    // Keep the parent HTTP client responsive while the renderer owns the GPU.
    const {stdout}=await promisify(execFile)(exe,['packages/cli/index.mjs','render','text.marker-swipe','--format',format,'--width','320','--height','180','--fps','24','--duration','0.5','--out',format],
      {cwd,env,windowsHide:true,timeout:160000,encoding:'utf8'})
    const job=JSON.parse(stdout)
    assert.equal(job.status,'completed',job.error)
    assert.equal(job.actual.frames,12)
    assert.ok(job.file.startsWith(data+path.sep)&&fs.existsSync(job.file))
    const jobs=await (await fetch(url+'/api/jobs')).json()
    assert.equal(jobs.find(k=>k.id===job.id).status,'completed')
    console.log(format,job.actual.codec,job.actual.pixFmt,job.actual.frames)
  }
}finally{
  if(service.exitCode===null){
    const closed=once(service,'exit')
    if(service.connected)service.send('stop')
    const timer=setTimeout(()=>service.kill(),10000)
    const [exit]=await closed
    clearTimeout(timer)
    assert.equal(exit,0)
  }
}
for(const name of ['.tools','.cache','local','reports'])assert.equal(fs.existsSync(path.join(cwd,name)),false,name)
console.log('Desktop payload passed · '+qa)
