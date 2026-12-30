import assert from 'node:assert/strict'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
import fs from 'node:fs'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {at,root} from '../packages/core/paths.mjs'
import {testStudio} from './v2-browser.mjs'
const run=promisify(execFile)
const cli=async(...args)=>{
  const {stdout}=await run(process.execPath,[at('packages','cli/index.mjs'),...args,'--json'],{cwd:root,windowsHide:true,timeout:12000,encoding:'utf8'}).catch(e=>e)
  return JSON.parse(stdout)
}
await testStudio('v3-live',async({page,button,click,field,fill,http,wait,snap,step,hash})=>{
 const mcp=new Client({name:'v3-live-test',version:'1.0.0'})
 const t=new StdioClientTransport({command:process.execPath,args:[at('packages','mcp-server/index.mjs')],cwd:root})
 const tool=async(name,args={})=>{
   const r=await mcp.callTool({name,arguments:args},undefined,{timeout:14000})
   if(r.isError)return JSON.parse(r.content[0].text)
   return r.structuredContent.result
 }
 const apply=(action,rev,other={})=>tool('update_studio',{action,revision:rev,...other})
 const read=()=>tool('get_studio_state')
 try{
   await mcp.connect(t)
   assert.equal((await mcp.listTools()).tools.length,13)
   assert.equal((await read()).code,'STUDIO_OFF')
   assert.equal((await cli('studio')).code,'STUDIO_OFF')
   await assert.rejects(http('live',{op:'start',owner:crypto.randomUUID()}),/只能由当前/)
   await click('预览 液态玻璃');await click('加载折射试片');await field('卡片标题').waitFor()
   await click('Agent 实时控制');await click('开启本次会话')
   const original=await cli('studio')
   assert.equal(original.params.text,'Prism',JSON.stringify(original))
   assert.ok(!JSON.stringify(original).includes('data:image/'))
   const hash1=await hash()
   const a=await apply('set',original.revision,{params:{text:'工作台联调',refract:87}})
   assert.equal(a.params?.text,'工作台联调',JSON.stringify(a))
   assert.equal(await field('卡片标题').inputValue(),a.params.text)
   await wait(250);assert.notEqual(await hash(),hash1)
   assert.match((await apply('undo',original.revision)).error,/画布已变化/)
   assert((await apply('set',a.revision,{params:{refract:1000000}})).error)
   assert.equal((await read()).params.refract,87)
   const cliUpdate=await cli('apply','set','--revision',a.revision,'--params',JSON.stringify({text:'本地 CLI'}))
   assert.equal(cliUpdate.params?.text,'本地 CLI',JSON.stringify(cliUpdate))
   step('13 个 MCP 工具，初始关闭、拒绝非工作台授权、仅发送参数和图层、实际 CLI 和 MCP 调参，过期修订和越界参数拒绝')
   const b=await apply('add',cliUpdate.revision,{id:'fx.energy-beam',version:'1.1.0',params:{color:'#00FFCC'}})
   assert.equal(b.layers?.length,2,JSON.stringify(b))
   const c=await apply('select',b.revision,{layer_uid:original.selected})
   assert.equal(c.selected,original.selected)
   const d=await apply('seek',c.revision,{time:1.25})
   assert.equal(d.time,1.25)
   const e=await apply('play',d.revision)
   assert(e.playing)
   await wait(240)
   const f=await apply('pause',e.revision)
   assert(f.time>1.25&&!f.playing)
   const g=await apply('undo',f.revision)
   assert.equal(g.layers.length,1)
   const h=await apply('redo',g.revision)
   assert.equal(h.layers.length,2)
   await fill('卡片标题','以本地编辑为准')
   assert.match((await apply('set',h.revision,{params:{text:'异步迟到的指令'}})).error,/画布已变化/)
   assert.equal((await read()).params.text,'以本地编辑为准')
   await click('Agent 实时控制')
   await snap('control')
   const modal=await read()
   assert(modal.editingBlocked)
   assert((await apply('undo',modal.revision)).error)
   await click('停止本次控制');await wait(180)
   assert.equal((await read()).code,'STUDIO_OFF')
   assert.ok(!fs.existsSync(at('.cache','live-session.json')))
   assert.equal(await field('卡片标题').inputValue(),'以本地编辑为准')
   await click('Agent 实时控制');await click('开启本次会话');await wait(250)
   assert((await read()).revision)
   await page.reload();await button('Agent 实时控制').waitFor()
   assert.equal((await cli('studio')).code,'STUDIO_OFF')
   step('指定版本叠加、选择、定位、播放、暂停、撤销重做；本地编辑优先、弹窗阻断、停止及重新打开后自动断开')
 }finally{await mcp.close()}
})
