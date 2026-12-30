// Exercise failures without filling the user's disk, stopping any live process
// or changing host settings. The worker recovery fixture lives in a QA DB only.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {DatabaseSync} from 'node:sqlite'
import {setTimeout as delay} from 'node:timers/promises'
import {at,uid,digest,pretty,newFile,ensure} from '../packages/core/paths.mjs'
import {projectInput,listProjects,saveProject} from '../packages/core/projects.mjs'
import {execute,freezeJob} from '../packages/exporter/render.mjs'
import {getStatus,listJobs,terminal,retryJob} from '../packages/exporter/queue.mjs'
import {verify} from '../packages/exporter/verify.mjs'
import {isolated} from './isolated.mjs'
import {plate,uri} from './fixtures.mjs'
isolated()
const tag=uid().slice(0,8),report={run:tag,exceptions:[]}
ensure(at('reports'))
const expect=(name,extra)=>{console.log('OK',name);report.exceptions.push({name,...extra})}
const scene=projectInput('text.glyph-reveal@1.0.0')
const settings={width:384,height:216,duration:.25,fps:24,format:'png'}
const fresh=(name,p=scene,extra={})=>freezeJob(p,{...settings,...extra},'fault-'+name+'-'+tag)
const noop=()=>{}
async function denied(label,job,pattern,step=noop,cancel=noop){
  let seen
  await assert.rejects(execute(job,step,cancel),err=>{seen=err;return pattern.test(err.message)})
  assert.equal(fs.existsSync(job.output),false)
  assert.equal(fs.existsSync(at('.cache/jobs',job.id)),false)
  expect(label,{message:seen.message.slice(0,230),noPublishedDirectory:true,cleaned:true})
}
const folder=ensure(at('local','exports','fault-proof-'+tag))
const sentinel=path.join(folder,'keep.txt')
newFile(sentinel,'keep')
assert.equal(listJobs().filter(j=>!terminal(j)).length,0)
const stat=fs.statfsSync
try{
  const low=fresh('low')
  fs.statfsSync=()=>({bavail:0,bsize:4096})
  await denied('模拟入队后可用空间不足',low,/磁盘空间不足/)
}finally{fs.statfsSync=stat}
try{
  let rendered=0
  fs.statfsSync=(file,...args)=>String(file).includes(path.join('.cache','jobs'))?{bavail:100,bsize:4096}:stat(file,...args)
  await denied('模拟渲染开始后剩余低于 128 MiB',fresh('loss',scene,{format:'prores4444'}),/128 MiB/,(s,n)=>{if(s==='rendering')rendered=n})
  assert.equal(rendered,1)
}finally{fs.statfsSync=stat}
for(const name of ['VM_FFPROBE','VM_BROWSER']){
  const old=process.env[name]
  try{
    process.env[name]=at('.cache','absent-'+tag+'.exe')
    await denied('仅在测试进程临时指定不存在的 '+name,fresh(name),new RegExp(name))
  }finally{if(old===undefined)delete process.env[name];else process.env[name]=old}
}
const damaged=plate()
const compressed=damaged.indexOf('IDAT')+4
assert.ok(compressed>4)
damaged.fill(0,compressed,compressed+8)
const corrupt=structuredClone(scene)
corrupt.assets.backdrop={name:'bad.png',uri:uri('image/png',damaged),license:'generated'}
corrupt.backgroundMode='image'
assert.throws(()=>fresh('bad',corrupt,{format:'mp4'}),/PNG 数据校验失败/)
expect('PNG 尺寸和区块长度有效，IDAT 数据损坏，冻结前拒绝',{queued:false})
// Simulate an image decoder failure *after* the job snapshot is accepted.
const badJPEG=Buffer.from('ffd8ffc00011080006000603012200021101031101ffd9','hex')
corrupt.assets.backdrop={name:'bad.jpg',uri:uri('image/jpeg',badJPEG),license:'generated'}
await denied('JPEG 只有有效尺寸和结束标记，实际像素不能解码',fresh('invalid',corrupt,{format:'mp4'}),/decode|decode.*image|解码/i)
const tamper=fresh('version')
tamper.components[0].hash='a'.repeat(64)
await denied('组件内容指纹不符',tamper,/组件内容发生变化/)
const bad=fresh('digest')
bad.scene.layers[0].params.text='modified'
await denied('渲染快照散列不符',bad,/快照校验失败/)
let stage=''
await denied('在解码验证开始时取消',fresh('verify'),/验证时取消/,s=>{stage=s},()=>{if(stage==='verifying')throw Error('验证时取消')})
const good=saveProject({...scene,name:'健康的对照项目 '+tag},'variant')
const file=at('local/projects','invalid-'+tag+'.json')
newFile(file,'{"invalid":')
const item=listProjects().find(p=>p.id===path.basename(file))
assert.ok(item.error)
assert.throws(()=>projectInput(path.basename(file)))
assert.ok(listProjects().some(p=>!p.error&&p.id===good.id))
assert.equal(projectInput(good.id).name,'健康的对照项目 '+tag)
expect('损坏的方案显示独立错误，其他方案仍可读取',{entry:item.id})
const fail=fresh('interrupted'),next=fresh('next')
const emptyChild=spawnSync(process.execPath,['-e','process.exit(0)'],{windowsHide:true})
assert.equal(emptyChild.status,0)
assert.ok(emptyChild.pid>0)
assert.throws(()=>process.kill(emptyChild.pid,0),{code:'ESRCH'})
const db=new DatabaseSync(at('local/jobs/queue.sqlite'))
try{
  for(const [job,pid] of [[fail,emptyChild.pid],[next,null]]){
    const payload=pretty(job)
    newFile(at('local/jobs',job.id+'.json'),payload)
    const status={id:job.id,created:job.created,status:pid?'preparing':'queued',format:job.settings.format,frame:0,
      total:job.settings.totalFrames,name:job.scene.name,dimensions:'384×216',fps:24,output:job.output}
    db.prepare('INSERT INTO jobs(id,payload,hash,pid) VALUES(?,?,?,?)').run(job.id,JSON.stringify(status),digest(payload),pid)
  }
}finally{db.close()}
async function watch(id){
  for(let i=0;i<1050;i++){
    const state=getStatus(id)
    if(terminal(state))return state
    await delay(200)
  }
  throw Error('Worker restart timed out '+id)
}
// Only query the waiting job. No list call or UI heartbeat may rescue it.
const ok=await watch(next.id)
assert.equal(ok.status,'completed',ok.error)
const interrupted=getStatus(fail.id)
assert.equal(interrupted.status,'failed')
assert.match(interrupted.error,/意外结束/)
const resumed=await watch(retryJob(fail.id).id)
assert.equal(resumed.status,'completed',resumed.error)
const hashes=dir=>fs.readdirSync(dir).sort().map(name=>digest(fs.readFileSync(path.join(dir,name))))
assert.deepEqual(hashes(ok.file),hashes(resumed.file))
expect('模拟已退出的工作进程，轮询后续任务可自动恢复，原快照重试一致',{interrupted:fail.id,next:next.id,retry:resumed.id})
const source=fs.readFileSync(path.join(ok.file,'frame_000000.png'))
const prepared=new Map([[0,source]])
assert.throws(()=>verify(ok.file,{...next.settings,totalFrames:7},prepared,noop),/RGBA/)
assert.throws(()=>verify(ok.file,{...next.settings,width:385},prepared,noop),/尺寸/)
expect('对实际序列使用错误的声明帧数和分辨率会被验证器拒绝',{})
assert.equal(fs.readFileSync(sentinel,'utf8'),'keep')
report.passed=true
fs.writeFileSync(at('reports/faults.json'),pretty(report))
