// The studio owns the channel. One outstanding action, an expiring local
// capability and an exact revision prevent queued or late edits crossing tabs.
import fs from 'node:fs'
import {z} from 'zod'
import {at,check,dataRoot,safe,uid} from './paths.mjs'
import {id,version,paramMap,plainKeys} from '../registry/schema.mjs'
const mark=at('.cache','live-session.json')
const ticket=z.strictObject({port:z.int().min(1).max(65535),token:z.uuid(),pid:z.int().positive()})
const missing='工作台未授权。请在同一份 VibeMotion 的 Agent 面板中开启本次会话。'
const types=['set','add','select','seek','play','pause','undo','redo']
export const command=z.strictObject({action:z.enum(types),revision:z.uuid(),params:paramMap.optional(),id:id.optional(),version:version.optional(),
  layer_uid:z.string().min(1).max(100).optional(),time:z.number().min(0).max(300).optional()})
function parse(raw){
  plainKeys(raw)
  const c=command.parse(raw)
  const options={add:['id','version','params'],set:['params'],select:['layer_uid'],seek:['time']}
  check(Object.keys(c).every(k=>c[k]===undefined||['action','revision',...(options[c.action]||[])].includes(k)),'该动作包含无关字段')
  if(c.action==='set')check(c.params&&Object.keys(c.params).length,'请提供当前图层的参数')
  if(c.action==='add')check(c.id&&c.version,'叠加组件需要明确的 id 和 version')
  if(c.action==='select')check(c.layer_uid,'请提供 layer_uid')
  if(c.action==='seek')check(c.time!=null,'请提供时间（秒）')
  return c
}
function readTicket(){
  const p=safe(dataRoot,mark)
  if(!fs.existsSync(p))return null
  check(fs.statSync(p).size<512,'本地会话凭证无效')
  return ticket.parse(JSON.parse(fs.readFileSync(p,'utf8')))
}
export async function studioRequest(raw){
  const command=raw?parse(raw):null
  const state=readTicket()
  check(state,missing,'STUDIO_OFF')
  let response
  try{
    response=await fetch('http://127.0.0.1:'+state.port+'/api/live',{method:'POST',redirect:'error',signal:AbortSignal.timeout(6500),
      headers:{'content-type':'application/json','x-vibemotion':'studio'},body:JSON.stringify({op:'request',token:state.token,command})})
  }catch{throw Error('无法连接工作台。请检查当前会话，重新读取画布状态后再操作。')}
  const data=await response.json()
  check(response.ok&&!data.error,data.error||'工作台响应异常',data.code||'STUDIO_ERROR')
  return data
}
export function liveBridge(port){
  let session=null,expire,poll,active
  const settle=(pending,result)=>{
    if(!pending)return
    clearTimeout(pending.timer)
    pending.resolve(result)
  }
  function close(){
    clearTimeout(expire)
    settle(active,{error:'工作台已停止控制，请重新读取画布状态',code:'STUDIO_OFF'})
    settle(poll,{off:true})
    if(session)try{if(readTicket()?.token===session.token)fs.unlinkSync(safe(dataRoot,mark))}catch{}
    session=undefined;active=undefined;poll=undefined
  }
  function refresh(){
    clearTimeout(expire)
    expire=setTimeout(close,18000)
    expire.unref()
  }
  function dispatch(){
    if(poll&&active&&!active.sent){
      active.sent=true
      settle(poll,{id:active.id,command:active.command,deadline:active.deadline})
      poll=undefined
    }
  }
  function action(input,ui){
    check(input&&typeof input==='object','缺少会话操作')
    if(input.op==='request'){
      check(session&&session.token===input.token,missing,'STUDIO_OFF')
      check(!active,'工作台正处理另一请求，请稍后重试','STUDIO_BUSY')
      const command=input.command===null?null:parse(input.command)
      return new Promise(resolve=>{
        const timer=setTimeout(()=>{
          settle(active,{error:'工作台未及时应答，请先读取最新状态。',code:'STUDIO_TIMEOUT'})
          active=undefined
        },4800)
        active={command,id:uid(),resolve,timer,deadline:Date.now()+4200}
        dispatch()
      })
    }
    check(ui,'只能由当前工作台授权','FORBIDDEN')
    const owner=z.uuid().parse(input.owner)
    if(input.op==='start'){
      if(session){check(session.owner===owner,'另一个窗口已开启控制');refresh();return {ok:true}}
      const current=readTicket()
      if(current&&current.pid!==process.pid){
        let running=true
        try{process.kill(current.pid,0)}catch(e){if(e.code==='ESRCH')running=false}
        check(!running,'另一份工作台正在使用此项目的控制通道')
      }
      if(current)fs.unlinkSync(safe(dataRoot,mark))
      const token=uid()
      fs.writeFileSync(safe(dataRoot,mark),JSON.stringify({port:port(),token,pid:process.pid}),{flag:'wx',mode:0o600})
      session={owner,token}
      refresh()
      return {ok:true}
    }
    check(session&&owner===session.owner,'会话已断开，请重新开启 Agent 控制')
    if(input.op==='stop'){close();return {ok:true}}
    refresh()
    if(input.op==='next'){
      check(!poll,'请等待前一个请求结束')
      return new Promise(resolve=>{
        const timer=setTimeout(()=>{settle(poll,{idle:true});poll=undefined},6000)
        poll={resolve,timer}
        dispatch()
      })
    }
    if(input.op==='reply'){
      if(!active||input.id!==active.id)return {expired:true}
      const out=input.error?{error:String(input.error).slice(0,480),code:'STUDIO_REJECTED'}:input.state
      check(out&&JSON.stringify(out).length<300000,'返回的画布状态过大')
      settle(active,out);active=undefined
      return {ok:true}
    }
    throw Error('未知的会话操作')
  }
  return {action,close}
}
