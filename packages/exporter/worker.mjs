import {claim} from './queue.mjs'
import {execute} from './render.mjs'
import {messageFor} from '../registry/schema.mjs'
import {browserSession} from '../core/environment.mjs'

// Reuse the browser process only while this worker owns a sequence of jobs.
// openSurface always allocates a fresh offline context, canvas and clock.
let browser,cpu
async function acquire(mode){
  if(browser?.isConnected()&&cpu===mode)return browser
  await browser?.close().catch(()=>{})
  cpu=mode
  browser=await browserSession({cpu})
  return browser
}
try{
  for(let job=claim();job;job=claim()) {
    try{
      const result=await execute(job.load(),job.progress,job.cancel,acquire)
      job.finish({status:'completed',...result})
    }catch(e){
      job.finish({status:e.code==='CANCELLED'?'cancelled':'failed',error:messageFor(e)})
    }
  }
}finally{await browser?.close().catch(()=>{})}
