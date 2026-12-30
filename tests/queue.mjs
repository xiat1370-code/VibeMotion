import assert from 'node:assert/strict'
import path from 'node:path'
import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {at,root,digest,json,pretty,uid,ensure,newFile} from '../packages/core/paths.mjs'
import {projectInput} from '../packages/core/projects.mjs'
import {enqueue,cancelJob,retryJob,getStatus,terminal,listJobs} from '../packages/exporter/queue.mjs'
import {isolated} from './isolated.mjs'
isolated()
ensure(at('reports'))
const tag=uid().slice(0,8)
const client=new Client({name:'queue-qa',version:'1.0.0'})
const transport=new StdioClientTransport({env:Object.fromEntries(Object.entries(process.env).filter(([k])=>['VM_FFMPEG','VM_FFPROBE','VM_BROWSER'].includes(k))),command:process.execPath,args:[at('packages/mcp-server/index.mjs')],cwd:root})
const steps=[],events=[]
const ok=msg=>{console.log('OK',msg);steps.push(msg)}
const pathOf=id=>at('local/jobs',id+'.json')
const options={format:'png',width:320,height:180,duration:.2,fps:25,loops:2}
const src=projectInput('text.particle-deconstruct@1.0.0',{text:'冻结前'})
const output=name=>'local/exports/'+name+'-'+tag
const report={tag,steps,events}
const owned=[]
const remember=job=>{owned.push(job.id);return job}
const settle=(id)=>awaitStatus(id,terminal)
async function awaitStatus(id,condition) {
  let prev
  const until=Date.now()+270000
  while(Date.now()<until){
    const job=getStatus(id)
    if(prev!==job.status){
      events.push({id,when:new Date().toISOString(),frame:job.frame,state:job.status})
      prev=job.status
    }
    if(condition(job))return job
    if(terminal(job))throw Error(JSON.stringify(job))
    await delay(95)
  }
  throw Error('超时 '+JSON.stringify(getStatus(id)))
}
async function tool(name,args){
  const r=await client.callTool({name,arguments:args},undefined,{timeout:160000})
  assert.ok(!r.isError,JSON.stringify(r.content))
  return r.structuredContent.result
}
const runCli=(args,env={},status=0)=>{
  const r=spawnSync(process.execPath,[at('packages/cli/index.mjs'),...args,'--json'],{cwd:root,env:{...process.env,...env},encoding:'utf8',windowsHide:true,timeout:170000})
  assert.equal(r.status,status,r.stdout+r.stderr)
  return JSON.parse(r.stdout)
}
try{
  assert.equal(listJobs().filter(j=>!terminal(j)).length,0,'clean sandbox required')
  await client.connect(transport)
  const active=remember(enqueue(src,{format:'prores4444',width:960,height:540,duration:30,fps:50},output('active')))
  await awaitStatus(active.id,j=>j.status==='rendering'&&j.frame>=2)
  const queued=remember(await tool('render_preset',{project:src,settings:options,output_path:output('queued')}))
  const edited=remember(enqueue(src,options,output('edited')))
  const collision=remember(enqueue(src,options,output('collision')))
  const last=remember(enqueue(src,{...options,cpu:true},output('consistent')))
  src.layers[0].params.text='修改后'
  for(const job of [queued,edited,collision,last])assert.equal(getStatus(job.id).status,'queued')
  assert.throws(()=>enqueue(src,options,output('queued')),{code:'NO_OVERWRITE'})
  assert.equal(listJobs().filter(j=>j.status==='rendering').length,1)
  ok('来自 MCP 和本地 API 的 5 项并行提交仅 1 项占用渲染槽位，重名任务被拒绝')
  assert.equal((await tool('cancel_render',{job_id:queued.id})).status,'cancelled')
  assert.equal(getStatus(queued.id).status,'cancelled')
  fs.appendFileSync(pathOf(edited.id),'\n')
  const existing=ensure(collision.output)
  newFile(path.join(existing,'keep.txt'),'do not replace')
  const requested=runCli(['cancel',active.id])
  assert.equal(requested.status,'cancelling')
  const cancelled=await settle(active.id)
  assert.equal(cancelled.status,'cancelled')
  assert.ok(cancelled.frame>=2&&cancelled.frame<cancelled.total)
  for(const job of [active,queued]){
    assert.equal(fs.existsSync(job.output),false)
    assert.equal(fs.existsSync(at('.cache/jobs',job.id)),false)
    assert.equal(fs.existsSync(pathOf(job.id)),true)
  }
  report.cancelled=cancelled
  ok('MCP 取消排队任务、CLI 取消编码中 MOV、清理私有临时区、保留原快照')
  const tampered=await settle(edited.id),guarded=await settle(collision.id)
  assert.equal(tampered.status,'failed');assert.match(tampered.error,/快照已改变/)
  assert.throws(()=>retryJob(edited.id),/快照已改变/)
  assert.equal(guarded.status,'failed');assert.match(guarded.error,/已存在/)
  assert.equal(fs.readFileSync(path.join(existing,'keep.txt'),'utf8'),'do not replace')
  assert.deepEqual(fs.readdirSync(existing),['keep.txt'])
  ok('篡改快照不执行，也不允许重试。排队期间出现同名目录不会覆盖')
  const final=await settle(last.id)
  assert.equal(final.status,'completed',final.error)
  assert.equal(final.frame,10)
  const scene=json(path.join(final.output,'project.json'))
  assert.equal(scene.layers[0].params.text,'冻结前')
  const hashes=fs.readdirSync(final.file).sort().map(f=>digest(fs.readFileSync(path.join(final.file,f))))
  assert.equal(hashes.length,10);assert.deepEqual(hashes.slice(0,5),hashes.slice(5));assert.ok(new Set(hashes).size>=3)
  report.cpu={id:last.id,hashes,settings:json(pathOf(last.id)).settings}
  assert.throws(()=>retryJob(final.id),/失败或已取消/)
  ok('失败后继续执行，CPU 模式 25 fps、2 轮共 10 帧哈希逐帧重复，参数采用提交快照')
  const retryC=remember(await tool('retry_render',{job_id:queued.id}))
  const retryF=remember(retryJob(guarded.id))
  assert.notEqual(retryF.output,guarded.output)
  assert.notEqual(retryC.id,queued.id)
  const repeated=await settle(retryC.id),recovered=await settle(retryF.id)
  assert.equal(repeated.status,'completed',repeated.error)
  assert.equal(recovered.status,'completed',recovered.error)
  assert.equal((await tool('get_render_status',{job_id:retryF.id})).frame,10)
  assert.equal(json(pathOf(queued.id)).sha256,json(pathOf(retryC.id)).sha256)
  assert.equal(json(pathOf(guarded.id)).sha256,json(pathOf(retryF.id)).sha256)
  ok('已取消与失败任务均可新建重试，MCP 状态及快照指纹可复核')
  await delay(600)
  const missing=remember(runCli(['render','text.glyph-reveal','--duration','0.25','--fps','24','--width','320','--height','180','--format','mp4','--out',output('missing')],{VM_FFMPEG:at('.cache','no-such-encoder.exe')},2))
  assert.equal(missing.status,'failed');assert.match(missing.error,/VM_FFMPEG/)
  assert.equal(fs.existsSync(missing.output),false)
  await delay(600)
  const fixed=remember(runCli(['retry',missing.id]))
  assert.equal(fixed.status,'completed');assert.equal(fixed.actual.codec,'h264')
  report.failedEncoder=missing;report.retry=fixed
  ok('临时缺失编码器触发 CLI 退出码 2，恢复后真实 H.264 重试通过')
  assert.ok(owned.every(id=>terminal(getStatus(id))))
  assert.ok(owned.every(id=>!fs.existsSync(at('.cache/jobs',id))))
  report.passed=true
  fs.writeFileSync(at('reports/queue.json'),pretty(report))
}finally{
  for(const id of owned)if(!terminal(getStatus(id)))cancelJob(id)
  await client.close()
}
