import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {at,root,uid,pretty,ensure} from '../packages/core/paths.mjs'
import {latest} from '../packages/registry/search.mjs'
import {projectOf} from '../packages/renderer/project.mjs'
import {isolated} from './isolated.mjs'
isolated()
ensure(at('reports'))
const report={ports:[],time:new Date().toISOString()}
async function boot(run) {
  const child=spawn(process.execPath,[at('scripts/start.mjs')],{env:{...process.env,VM_PORT:'0'},cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']})
  let text=''
  const closed=once(child,'exit')
  try{
    const url=await new Promise((resolve,reject)=>{
      const guard=setTimeout(()=>reject(Error('boot timeout '+text.slice(-500))),120000)
      child.stdout.on('data',b=>{
        text+=b
        const hit=text.match(/http:\/\/127\.0\.0\.1:\d+\//)
        if(hit){clearTimeout(guard);resolve(hit[0])}
      })
      child.stderr.on('data',b=>{text+=b})
      child.on('exit',()=>{clearTimeout(guard);reject(Error('server startup failed '+text.slice(-500)))})
    })
    report.ports.push(new URL(url).port)
    const version=await (await fetch(url+'api/version')).json()
    assert.equal(version.root,root)
    const lib=await (await fetch(url+'api/registry')).json()
    assert.equal(version.version,JSON.parse(fs.readFileSync(at('package.json'),'utf8')).version)
    const pins=JSON.parse(fs.readFileSync(at('packages/registry/builtin.json'),'utf8'))
    assert.equal(lib.presets.length,pins.length)
    assert.deepEqual(new Set(lib.presets.map(p=>p.id+'@'+p.version)),new Set(pins.map(p=>p.key)))
    const now=latest(lib.presets)
    assert.ok(now.length>=42)
    assert.equal(now.length,new Set(pins.map(p=>p.key.split('@')[0])).size)
    assert.ok(now.filter(m=>m.version==='1.1.0').length>=12)
    assert.equal((await fetch(url)).status,200)
    assert.equal((await fetch(url+'api/runtime.js')).status,200)
    await run(url,lib)
  }finally{
    if(child.exitCode===null)child.kill('SIGTERM')
    await closed
  }
}
let saved
await boot(async(url,lib)=>{
  const project=projectOf(lib.presets[0],{text:'重启后仍在'})
  project.name='安装测试 '+uid().slice(0,7)
  const response=await fetch(url+'api/save',{method:'POST',headers:{'Content-Type':'application/json','X-VibeMotion':'studio'},body:JSON.stringify({project,kind:'variant'})})
  assert.ok(response.ok)
  saved=await response.json()
  const r=spawnSync(process.execPath,[at('scripts/start.mjs')],{env:{...process.env,VM_PORT:new URL(url).port},encoding:'utf8',timeout:120000,windowsHide:true})
  // The child may only exit successfully if it recognizes this project's server.
  assert.equal(r.status,0,r.stderr)
  assert.match(r.stdout,/已在运行/)
  report.reuseChecked=true
  if(process.platform==='win32'){
    const launch=spawnSync(path.join(process.env.SystemRoot,'System32','cmd.exe'),['/d','/c','npm.cmd start --silent'],{
      env:{...process.env,VM_PORT:new URL(url).port,VM_NO_OPEN:'1'},cwd:root,encoding:'utf8',timeout:120000,windowsHide:true})
    assert.equal(launch.status,0,launch.stdout+launch.stderr)
    assert.match(launch.stdout,/已在运行/)
    assert.ok(launch.stdout.includes(url))
    report.windowsLauncher='npm start reused local service with VM_NO_OPEN=1'
  }
})
await boot(async url=>{
  const p=await (await fetch(url+'api/project?id='+saved.id)).json()
  assert.equal(p.name,saved.name)
  assert.equal(p.layers[0].params.text,'重启后仍在')
  report.restored=saved
})
const blocked=http.createServer((req,res)=>{res.end('{"service":"other"}')})
await new Promise(resolve=>blocked.listen(0,'127.0.0.1',resolve))
try{
  for(const [port,expected] of [[String(blocked.address().port),/正在使用/],['70000',/有效端口/]]){
    const child=spawn(process.execPath,[at('scripts/start.mjs')],{
      env:{...process.env,VM_PORT:port,VM_NO_OPEN:'1'},cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']})
    let log=''
    child.stderr.on('data',buf=>{log+=buf})
    const timeout=setTimeout(()=>child.kill(),20000)
    const [exit]=await once(child,'close')
    clearTimeout(timeout)
    assert.equal(exit,1,log)
    assert.match(log,expected)
  }
  report.unrelatedPortRefused=true;report.invalidPortRefused=true
}finally{blocked.closeAllConnections();blocked.close()}
report.passed=true
fs.writeFileSync(at('reports','restart.json'),pretty(report))
console.log('Start, reuse, stop and restore after restart OK')
