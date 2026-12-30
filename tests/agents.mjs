import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {at,root,uid,pretty,digest,ensure} from '../packages/core/paths.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {registry} from '../packages/registry/index.mjs'

ensure(at('reports'))
const client=new Client({name:'vibemotion-acceptance',version:'1.0.0'})
const transport=new StdioClientTransport({env:Object.fromEntries(Object.entries(process.env).filter(([k])=>['VM_FFMPEG','VM_FFPROBE','VM_BROWSER'].includes(k))),command:process.execPath,args:[at('packages','mcp-server','index.mjs')],cwd:root})
const cli=(...args)=>{
  const r=spawnSync(process.execPath,[at('packages','cli/index.mjs'),...args,'--json'],{cwd:root,windowsHide:true,encoding:'utf8'})
  assert.equal(r.status,0,r.stdout+r.stderr)
  return JSON.parse(r.stdout)
}
async function mcp(name,args){
  const r=await client.callTool({name,arguments:args},undefined,{timeout:160000})
  assert(!r.isError,JSON.stringify(r.content))
  return r.structuredContent.result
}
const tag=uid().slice(0,8)
const report={run:tag,client:'@modelcontextprotocol/sdk · Client / StdioClientTransport',standalone:[]}
const browser=await browserSession()
try {
  await client.connect(transport)
  report.server=client.getServerVersion()
  report.tools=(await client.listTools()).tools.map(t=>t.name)
  report.cli=cli('search','粒子 解构 标题')
  report.mcp=await mcp('search_presets',{query:'粒子标题',filters:{category:'text'}})
  assert(report.cli[0].id==='text.particle-deconstruct'&&report.mcp[0].id===report.cli[0].id)
  const presets=await mcp('list_presets',{})
  assert.equal(presets.length,registry().current.length)
  for(const [n,preset] of presets.entries()) {
    const {id,version}=preset,key=id+'@'+version
    const spec=await mcp('get_preset',{id,version})
    assert.deepEqual(spec,cli('info',key))
    const clients=n===0?['cli','mcp']:[n%2?'mcp':'cli']
    for(const via of clients){
      const out='local/exports/agents-'+tag+'/'+via+'-'+id
      const exported=via==='cli'?cli('export',key,'--out',out,'--params',JSON.stringify(spec.exampleParams)):
        await mcp('export_preset',{id,version,output_dir:out,params:spec.exampleParams})
      const page=await browser.newPage()
      const faults=[]
      page.on('pageerror',e=>faults.push(e.message))
      page.on('request',r=>{if(/^https?:/.test(r.url()))faults.push(r.url())})
      await page.context().setOffline(true)
      await page.goto(pathToFileURL(exported.entry).href)
      await page.waitForFunction(()=>!!globalThis.motion,null,{timeout:60000})
      const hashes=[]
      for(const u of [.1,.3,.67,.1]) {
        const frame=await page.evaluate(phase=>{
          motion.pause();motion.resize(640,360);motion.setTime(phase*motion.project.timeline.duration)
          return document.querySelector('canvas').toDataURL()
        },u)
        hashes.push(digest(frame))
      }
      assert.equal(hashes[0],hashes[3])
      assert(new Set(hashes).size>=2)
      assert.deepEqual(faults,[])
      const params=await page.evaluate(()=>motion.project.layers[0].params)
      for(const [k,v] of Object.entries(spec.exampleParams))assert.equal(params[k],v)
      report.standalone.push({key,via,entry:exported.entry,params,hashes,offline:true})
      console.log(via,key,'OK')
      await page.close()
    }
  }
  const job=await mcp('render_preset',{project:'text.glyph-reveal@1.0.0',settings:{width:320,height:180,fps:24,duration:.5,format:'png'},output_path:'mcp-render-'+tag})
  let status
  do{
    await new Promise(resolve=>setTimeout(resolve,500))
    status=await mcp('get_render_status',{job_id:job.id})
  }while(!['completed','failed','cancelled'].includes(status.status))
  assert.equal(status.status,'completed',JSON.stringify(status))
  report.render=status
  fs.writeFileSync(at('reports','agents-'+presets.length+'.json'),pretty(report))
}finally{await client.close();await browser.close()}

