import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {at,root,uid,json,newFile,pretty,digest,ensure} from '../packages/core/paths.mjs'
import {registry} from '../packages/registry/index.mjs'
import {projectInput,saveProject} from '../packages/core/projects.mjs'
import {projectOf} from '../packages/renderer/project.mjs'
import {start} from '../packages/server/index.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {isolated} from './isolated.mjs'
isolated()
const tag=uid().slice(0,8)
// On repeat runs keep previous approval receipts in the sandbox only.
for(const v of ['1.0.0','1.1.0']){
  const key='fx.orbit-dot@'+v
  const receipt=at('local/registry',digest(key)+'.json')
  if(fs.existsSync(receipt)){
    assert.equal(json(receipt).key,key)
    fs.renameSync(receipt,receipt+'.previous-'+tag)
  }
}
const steps=[]
const ok=label=>{steps.push(label);console.log('OK',label)}
const client=new Client({name:'vibemotion-qa',version:'1.0.0'})
const transport=new StdioClientTransport({env:Object.fromEntries(Object.entries(process.env).filter(([k])=>['VM_FFMPEG','VM_FFPROBE','VM_BROWSER'].includes(k))),command:process.execPath,args:[at('packages','mcp-server','index.mjs')],cwd:root})
const cli=(expected,...args)=>{
  const r=spawnSync(process.execPath,[at('packages','cli/index.mjs'),...args,'--json'],{cwd:root,windowsHide:true,timeout:160000,encoding:'utf8'})
  assert.equal(r.status,expected,r.stderr+r.stdout)
  assert.equal(r.stdout.trim().split('\n').length,1)
  const data=JSON.parse(r.stdout)
  if(expected){assert.ok(data.error&&data.code,JSON.stringify(data))}
  return data
}
async function mcp(name,args,negative=false){
  const r=await client.callTool({name,arguments:args},undefined,{timeout:160000})
  assert.equal(!!r.isError,negative,JSON.stringify(r.content).slice(0,500))
  return negative?r.content[0].text:r.structuredContent.result
}
const trial=(name,id='fx.orbit-dot',version='1.0.0',source=null,change=()=>{})=>{
  const folder='local/inbox/'+tag+'-'+name
  const template=at('examples/fx.orbit-dot')
  fs.cpSync(template,at(folder),{recursive:true,errorOnExist:true,force:false})
  const file=at(folder,'manifest.json')
  const m=json(file)
  m.id=id;m.version=version
  change(m)
  fs.writeFileSync(file,pretty(m))
  if(source)fs.writeFileSync(at(folder,'index.mjs'),source)
  return folder
}
ensure(at('reports','screenshots'))
const report={run:tag,steps}
const server=await start(0)
const url='http://127.0.0.1:'+server.address().port
const browser=await browserSession()
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
page.setDefaultTimeout(85000)
const warnings=[]
page.on('pageerror',e=>warnings.push(e.message))
const btn=name=>page.getByRole('button',{name,exact:true})
const canvas=()=>page.locator('canvas').evaluate(c=>c.toDataURL())
const headers={'content-type':'application/json','x-vibemotion':'studio'}
async function launch(){
  await page.goto(url,{timeout:120000,waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>Number(document.querySelector('.ruler input')?.value)>0)
  await page.locator('.frame-alert').waitFor({state:'hidden'})
}
try{
  await client.connect(transport)
  const before=registry(true),initial=before.hash
  const pins=json(at('packages/registry/builtin.json'))
  const stock=new Set(pins.map(p=>p.key.split('@')[0])).size
  assert(stock>=42)
  assert.equal(before.current.length,stock)
  await launch()
  assert.equal(await page.locator('.preset-pick').count(),stock)
  assert.equal((await fetch(url+'/api/registry',{headers:{origin:'https://other.example'}})).status,403)
  assert.equal((await fetch(url+'/api/save',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})).status,400)
  assert.equal((await fetch(url+'/api/save',{method:'POST',headers,body:'bad json'})).status,400)
  assert.equal((await fetch(url+'/api/check',{method:'POST',headers,body:'{"project":{"schemaVersion":33}}'})).status,400)
  assert.equal((await fetch(url+'/api/project?id=..%2F..%2Fpackage.json')).status,400)
  assert.equal((await fetch(url+'/packages/cli/index.mjs')).status,404)
  assert.equal((await fetch(url+'/api/download?id=invalid')).status,400)
  assert.equal((await fetch(url+'/api/registry')).headers.get('access-control-allow-origin'),null)
  assert.match((await fetch(url)).headers.get('content-security-policy'),/frame-ancestors 'none'/)
  ok('回环地址、跨源请求、缺失请求标记、未知端点、错误 JSON 及越界项目路径')
  for(const args of [['run','test'],['info','fx.missing'],['info','fx.orbit-dot@1.2.3'],['search','beam','--limit','-1'],
     ['export','text.glyph-reveal','--out','../escape'],['info','text.glyph-reveal','--out','unused'],
     ['export','text.glyph-reveal','--out','mybad','--params','{"speed":2000}'],
     ['export','text.glyph-reveal','--out','mybad','--params','{"__proto__":"no"}'],
     ['render','text.glyph-reveal','--format','mp4','--width','111'],['render','ui.liquid-glass-card','--cpu'],
     ['validate','local/exports'],['render','local/projects/../../package.json'],['status',uid()]]){
    cli(1,...args)
  }
  assert.ok(!fs.existsSync(at('local/exports/mybad')))
  const sentinel=ensure(at('local/exports','protected-'+tag))
  newFile(path.join(sentinel,'own.txt'),'intact')
  assert.equal(cli(1,'export','text.glyph-reveal','--out',sentinel).code,'NO_OVERWRITE')
  assert.equal(cli(1,'render','fx.energy-beam','--out',sentinel).code,'NO_OVERWRITE')
  assert.equal(fs.readFileSync(path.join(sentinel,'own.txt'),'utf8'),'intact')
  ok('CLI 退出码与单行 JSON、无效选项、未知版本、非法参数、错误任务、越界路径、目标不覆盖')
  await mcp('export_preset',{id:'text.glyph-reveal',output_dir:sentinel},true)
  await mcp('export_preset',{id:'text.glyph-reveal',output_dir:'local/exports/../../escape'},true)
  await mcp('export_preset',{id:'text.glyph-reveal',params:{font:'missing'},output_dir:'bad'},true)
  await mcp('get_preset',{id:'fx.energy-beam',version:'0.0.0'},true)
  await mcp('get_preset',{id:'bad'},true)
  await mcp('render_preset',{project:'text.glyph-reveal',settings:{format:'unsupported'}},true)
  await mcp('validate_preset',{path:'local/registry'},true)
  ok('真实 MCP stdio 错误返回、版本、参数、路径与重复输出保护')
  const throws=trial('static','fx.invalid-static','1.0.0',"throw Error('must never run in validation');export default function never(){}")
  assert.equal(cli(0,'validate',throws).executed,false)
  const pending=trial('pending')
  const result=await mcp('validate_preset',{path:pending})
  assert.equal(result.status,'validated')
  assert.equal(result.executed,false)
  const denied=await mcp('register_preset',{path:pending,approved_sha256:'0'.repeat(64)},true)
  assert.match(denied,/NEEDS_APPROVAL/)
  const invalid=trial('external','fx.invalid-dep','1.0.0',"import 'unknown-module';export default function never(){}")
  assert.match(cli(1,'validate',invalid).error,/不允许的组件依赖/)
  const extra=trial('extra','fx.extra')
  newFile(at(extra,'draft.txt'),'extra content')
  cli(1,'validate',extra)
  cli(1,'validate',trial('license','fx.bad-license','1.0.0',null,m=>m.license='unknown'))
  const empty=trial('no-motion','fx.no-motion','1.0.0','export default function still(){return {draw(){}}}')
  const h=cli(0,'validate',empty).sha256
  assert.match(cli(1,'register',empty,'--approve-sha256',h).error,/可见运动/)
  assert.equal(registry(true).hash,initial)
  assert.equal((await mcp('list_presets',{})).length,stock)
  ok('待审核不执行、拒绝错误指纹、外部依赖、未知许可、多余文件和空动画，失败保持旧索引')
  const approval=await mcp('register_preset',{path:pending,approved_sha256:result.sha256})
  assert.ok(approval.report.repeatable&&approval.report.changed)
  assert.equal(cli(1,'register',pending,'--approve-sha256',result.sha256).code,'DUPLICATE')
  await page.evaluate(()=>{window.qaWindowMarker='same-document';window.dispatchEvent(new Event('focus'))})
  await btn('同步新组件').waitFor()
  await btn('同步新组件').click()
  await btn('预览 环行光点').waitFor()
  assert.equal(await page.locator('.preset-pick').count(),stock+1)
  assert.equal(await page.evaluate(()=>window.qaWindowMarker),'same-document','同步组件不得刷新整个页面')
  await btn('预览 环行光点').click()
  const image=btn('预览 环行光点').locator('img')
  await image.evaluate(img=>img.decode())
  assert.equal(await image.evaluate(img=>img.naturalWidth),400)
  assert.equal((await fetch(url+'/api/thumb/'+result.sha256)).status,200)
  const first=await canvas();await btn('下一帧').click()
  assert.notEqual(await canvas(),first)
  const m=registry(true).manifest('fx.orbit-dot@1.0.0')
  const saved=saveProject({...projectOf(m,{size:32}),name:'环行光点 '+tag},'variant')
  ok('同一 Studio 收到更新提示、自生成 400×250 缩略图，追加的第 '+(stock+1)+' 项可立即预览并逐帧更新')
  const upgrade=trial('upgrade','fx.orbit-dot','1.1.0',null,m=>{m.name='环行光点增强版';m.parameterSchema.size.default=48})
  const updateApproval=cli(0,'validate',upgrade)
  assert.equal(cli(0,'register',upgrade,'--approve-sha256',updateApproval.sha256).status,'registered')
  const lib=registry(true)
  assert.equal(lib.current.length,stock+1)
  assert.equal(before.all.length,pins.length)
  assert.equal(lib.all.length,before.all.length+2)
  assert.equal(lib.resolve('fx.orbit-dot').key,'fx.orbit-dot@1.1.0')
  assert.equal((await mcp('get_preset',{id:'fx.orbit-dot'})).version,'1.1.0')
  assert.equal((await mcp('search_presets',{query:'光点'}))[0].version,'1.1.0')
  const old=projectInput(saved.id)
  assert.equal(old.layers[0].version,'1.0.0')
  assert.equal(old.layers[0].params.size,32)
  await launch()
  await btn('预览 环行光点增强版').click();await btn('图层').click()
  const version=page.getByLabel('组件版本',{exact:true})
  assert.equal(await version.inputValue(),'1.1.0')
  await version.selectOption('1.0.0')
  assert.equal(await version.inputValue(),'1.0.0')
  await btn('参数').click()
  assert.equal(m.parameterSchema.size.default,24)
  assert.equal(lib.manifest('fx.orbit-dot@1.1.0').parameterSchema.size.default,48)
  assert.equal(await page.getByLabel('光点半径',{exact:true}).inputValue(),'48','切换版本保留范围内的半径')
  await btn('我的项目').click()
  const loaded=page.waitForResponse(r=>r.url().endsWith('/api/project?id='+saved.id)||r.url().endsWith('/api/workspace')&&r.request().postDataJSON()?.op==='open'&&r.request().postDataJSON().id===saved.id)
  await page.locator('.saved-item').filter({hasText:saved.name}).getByText('打开',{exact:true}).click()
  assert.equal((await loaded).status(),200)
  await page.locator('dialog').waitFor({state:'detached'})
  assert.equal(await page.getByLabel('光点半径',{exact:true}).inputValue(),'32')
  await page.screenshot({path:at('reports/screenshots','new-version.png')})
  ok('同 ID 升级到 1.1.0，切换版本保留兼容值，重开历史方案仍锁定 1.0.0 和原参数')
  const pack=cli(0,'export','fx.orbit-dot@1.0.0','--out','dot-'+tag)
  const standalone=await browser.newPage({reducedMotion:'reduce'})
  await standalone.context().setOffline(true);await standalone.goto(pathToFileURL(pack.entry).href)
  await standalone.waitForFunction(()=>!!globalThis.motion)
  assert.equal(await standalone.evaluate(()=>motion.project.layers[0].version),'1.0.0')
  await standalone.close()
  const approvedFile=at('local/registry',result.sha256,'index.mjs')
  const bytes=fs.readFileSync(approvedFile)
  try{
    fs.appendFileSync(approvedFile,'\n// QA modified copy\n')
    assert.throws(()=>registry(true),{code:'PIN_MISMATCH'})
  }finally{fs.writeFileSync(approvedFile,bytes)}
  assert.equal(registry(true).hash,lib.hash)
  assert.equal(registry(true).rows.get(m.id+'@1.0.0').hash,result.sha256)
  ok('历史包独立离线启动、注册副本校验与恢复')
  assert.deepEqual(warnings,[])
  Object.assign(report,{editorCount:lib.current.length,versions:lib.all.length,before:initial,after:lib.hash,sample:approval,oldVersion:saved,passed:true})
  fs.writeFileSync(at('reports/boundaries.json'),pretty(report))
} catch(e){
  await page.screenshot({path:at('reports/screenshots','boundary-error.png')}).catch(()=>{})
  throw e
} finally{
  await client.close();await browser.close()
  server.closeAllConnections();server.close()
}
