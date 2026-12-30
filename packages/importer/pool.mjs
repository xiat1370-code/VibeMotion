import {browserSession} from '../core/environment.mjs'
import {check} from '../core/paths.mjs'

// Offline snippets and verified Canvas templates can share an idle browser
// process. Each open creates a fresh, disposable context. Live sites always
// get their own process and are never served from this pool.
export function offlinePool(){
  let task,users=0,timer,closed=false
  const stop=()=>{
    clearTimeout(timer)
    const p=task
    task=undefined
    if(p)void p.then(b=>b.close()).catch(()=>{})
  }
  async function lease(){
    check(!closed,'验证窗口已经关闭')
    clearTimeout(timer)
    users++
    let disposed=false
    const release=()=>{
      if(disposed)return
      disposed=true
      if(--users===0){
        if(closed){stop();return}
        timer=setTimeout(stop,8000)
        timer.unref()
      }
    }
    try{
      if(!task){
        const pending=browserSession({cpu:true,picker:true})
        task=pending
        const forget=()=>{if(task===pending)task=undefined}
        pending.then(b=>b.once('disconnected',forget),forget)
      }
      const browser=await task
      check(!closed&&browser.isConnected(),'预览已关闭，请重试')
      return {browser,release}
    }catch(e){release();throw e}
  }
  async function use(fn){
    const {browser,release}=await lease()
    try{return await fn(browser)}finally{release()}
  }
  return {lease,use,close(){closed=true;stop()}}
}
