import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {DatabaseSync} from 'node:sqlite'
import {setTimeout as delay} from 'node:timers/promises'
import {at,safe,root,pretty,newFile,check,digest} from '../core/paths.mjs'
import {freezeJob} from './render.mjs'

const store=safe(at('local','jobs'),at('local','jobs','queue.sqlite'))
const db=new DatabaseSync(store)
db.exec('PRAGMA busy_timeout=10000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, payload TEXT NOT NULL, hash TEXT NOT NULL, pid INTEGER, cancel INTEGER DEFAULT 0);')
const row=id=>db.prepare('SELECT * FROM jobs WHERE id=?').get(id)
const busy=p=>{try{process.kill(p,0);return true}catch(e){return e.code==='EPERM'}}
const snapshotPath=id=>safe(at('local','jobs'),at('local','jobs',id+'.json'))
export const terminal=j=>['completed','failed','cancelled'].includes(j.status)
const unpack=r=>JSON.parse(r.payload)
function atomic(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {const result=fn();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
}
function set(id,fields,pid) {
  const old=row(id)
  const next={...unpack(old),...fields,updated:new Date().toISOString()}
  db.prepare('UPDATE jobs SET payload=?,pid=? WHERE id=?').run(JSON.stringify(next),pid,id)
  return next
}
function recover() {
  const current=db.prepare('SELECT * FROM jobs WHERE pid IS NOT NULL').all()
  let stopped=false
  for(const r of current)if(!busy(r.pid)){
    set(r.id,{status:'failed',error:'渲染进程意外结束，可重新提交快照'},null)
    stopped=true
  }
  return stopped&&!!db.prepare("SELECT 1 FROM jobs WHERE json_extract(payload,'$.status')='queued' LIMIT 1").get()
}
export function getStatus(id,checkQueue=true) {
  const found=row(id)
  check(found,'未找到渲染任务','NOT_FOUND')
  // A CLI caller can be waiting on the second job while the first worker
  // exits unexpectedly. Recover the queue even if no Studio tab is polling.
  if(checkQueue&&(found.pid?!busy(found.pid):unpack(found).status==='queued')&&atomic(recover))launchWorker()
  const updated=row(id),data=unpack(updated)
  return updated.cancel&&!terminal(data)?{...data,status:'cancelling'}:data
}
export function listJobs(limit=60) {
  if(atomic(recover))launchWorker()
  return db.prepare('SELECT id FROM jobs ORDER BY rowid DESC LIMIT ?').all(limit).map(({id})=>getStatus(id,false))
}
export function launchWorker() {
  const child=spawn(process.execPath,[at('packages','exporter','worker.mjs')],{
    cwd:root,windowsHide:true,detached:true,stdio:'ignore'})
  child.unref()
}
export function enqueue(scene,settings,out) {
  const job=freezeJob(scene,settings,out)
  const status={id:job.id,created:job.created,status:'queued',format:job.settings.format,frame:0,
    total:job.settings.totalFrames,name:scene.name,dimensions:job.settings.width+'×'+job.settings.height,
    fps:job.settings.fps,output:job.output}
  const bytes=pretty(job)
  const needsWorker=atomic(()=>{
    recover()
    const conflict=db.prepare('SELECT payload FROM jobs').all().map(unpack).some(j=>!terminal(j)&&j.output.toLowerCase()===job.output.toLowerCase())
    check(!conflict,'同名目录正在渲染中','NO_OVERWRITE')
    newFile(snapshotPath(job.id),bytes)
    db.prepare('INSERT INTO jobs(id,payload,hash) VALUES(?,?,?)').run(job.id,JSON.stringify(status),digest(bytes))
    // A worker that already owns a job drains all queued work. The SQLite
    // transaction serializes this check with job.finish() and claim().
    return !db.prepare('SELECT 1 FROM jobs WHERE pid IS NOT NULL LIMIT 1').get()
  })
  if(needsWorker)launchWorker()
  return status
}
export function cancelJob(id) {
  return atomic(()=>{
    const found=row(id)
    check(found,'未找到渲染任务')
    const j=unpack(found)
    if(terminal(j))return j
    db.prepare('UPDATE jobs SET cancel=1 WHERE id=?').run(id)
    return found.pid?{...j,status:'cancelling'}:set(id,{status:'cancelled'},null)
  })
}
function snapshot(id) {
  const found=row(id)
  check(found,'未找到任务')
  const bytes=fs.readFileSync(snapshotPath(id))
  check(digest(bytes)===found.hash,'任务快照已改变')
  return JSON.parse(bytes)
}
export function retryJob(id) {
  check(['cancelled','failed'].includes(getStatus(id).status),'只有失败或已取消的任务能重试')
  const job=snapshot(id)
  const {format,width,height,fps,duration,loops,backgroundColor,cpu}=job.settings
  return enqueue(job.scene,{format,width,height,fps,duration,loops,backgroundColor,cpu})
}
export async function waitJob(id) {
  for(;;) {
    const job=getStatus(id)
    if(terminal(job))return job
    await delay(280)
  }
}
// All clients share this transactional claim. A process holds at most one job
// and never issues GPU work before the claim has committed.
export function claim() {
  return atomic(()=>{
    recover()
    const current=db.prepare('SELECT id FROM jobs WHERE pid IS NOT NULL LIMIT 1').get()
    if(current)return null
    const item=db.prepare("SELECT id FROM jobs WHERE json_extract(payload,'$.status')='queued' ORDER BY rowid LIMIT 1").get()
    if(!item)return null
    const id=item.id
    set(id,{status:'preparing'},process.pid)
    return {
      id,load:()=>snapshot(id),
      cancel(){check(!row(id).cancel,'已取消','CANCELLED')},
      progress(status,frame){set(id,{status,frame},process.pid)},
      finish(fields){set(id,fields,null)}
    }
  })
}

