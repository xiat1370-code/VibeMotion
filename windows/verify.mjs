import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {once} from 'node:events'
import {spawn,spawnSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {chromium} from 'playwright-core'
import {createHash} from 'node:crypto'
const root=fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)))
const stage=process.argv[2]
assert(/^installer-qa-[a-z0-9_-]+$/.test(stage))
const dir=path.join(root,'.cache',stage)
const base=fs.realpathSync(path.join(dir,process.argv[3]==='portable'?'VibeMotion':'模拟用户 安装'))
assert(base.startsWith(dir+path.sep))
const app=path.join(base,'app')
const builtins=JSON.parse(fs.readFileSync(path.join(app,'packages/registry/builtin.json'),'utf8'))
const expectedIds=[...new Set(builtins.map(x=>x.key.split('@')[0]))].sort()
const node=path.join(app,'runtime','node.exe')
const boot=path.join(app,'boot.mjs')
const report=path.join(dir,'qa-'+path.basename(base))
const tmp=path.join(app,'.cache','temp')
for(const d of [report,tmp])fs.mkdirSync(d,{recursive:true})
const record={checks:[],exports:[],time:new Date().toISOString(),pass:false}
const ok=s=>{record.checks.push(s);console.log('OK',s)}
const system=process.env.SystemRoot
const edge=path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe')
const chrome=path.join(process.env.ProgramFiles,'Google/Chrome/Application/chrome.exe')
const browserPath=process.argv[3]==='portable'?chrome:edge
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(systemroot|windir|comspec|userprofile|programfiles|programfiles\(x86\)|localappdata|appdata|programdata|processor_architecture|pathext|number_of_processors|homedrive|homepath)$/i.test(k)))
Object.assign(env,{PATH:path.join(system,'System32'),TMP:tmp,TEMP:tmp,VM_NO_OPEN:'1',VM_BROWSER:browserPath})
const quiet={windowsHide:true,env,cwd:base}
const call=(f,args,cwd=base)=>{
  const r=spawnSync(f,args,{...quiet,cwd,encoding:'utf8',input:'\r\n',timeout:150000,maxBuffer:8*1024*1024})
  assert.equal(r.status,0,(r.stdout+'\n'+r.stderr+'\n'+r.error).slice(-1200))
  return r.stdout
}
const dc=(name,cwd=base,...args)=>call(path.join(system,'System32','cmd.exe'),['/d','/c','call',name,...args],cwd)
const cli=(...args)=>JSON.parse(call(node,[boot,'cli',...args]))
const wr=(name,data)=>fs.writeFileSync(path.join(report,name),data)
const unique=Date.now().toString(36)
let server,browser,mcp,page
async function launch(){
  const p=spawn(node,[boot,'desktop'],{...quiet,stdio:['pipe','pipe','pipe']})
  server=p
  return new Promise((ok,no)=>{
    let lines=''
    const timer=setTimeout(()=>{no(Error('startup timeout '+lines.slice(-300)))},90000)
    const read=b=>{
      lines+=b.toString()
      const m=lines.match(/VMREADY (\d+)/)
      if(m){clearTimeout(timer);ok('http://127.0.0.1:'+m[1])}
    }
    p.on('error',e=>{clearTimeout(timer);no(e)})
    p.on('exit',n=>{clearTimeout(timer);no(Error('exit '+n+' '+lines.slice(-300)))})
    p.stdout.on('data',read);p.stderr.on('data',read)
  })
}
async function stop(){
  if(server&&server.exitCode===null){
    const end=once(server,'exit')
    server.stdin.end()
    const timer=setTimeout(()=>server.kill(),10000)
    await end
    clearTimeout(timer)
  }
  server=undefined
}
const api=async(origin,route,body)=>{
 const response=await fetch(origin+'/api/'+route,body?{method:'POST',headers:{'content-type':'application/json','x-vibemotion':'studio'},body:JSON.stringify(body)}:undefined)
 const result=await response.json()
 assert.equal(response.status,200,JSON.stringify(result).slice(0,450))
 return result
}
const digest=d=>createHash('sha256').update(d).digest('hex')

const tag=unique
record.offsite=[]
record.errors=[]
const data=record
try{
  const guard=path.join(report,'guard.mjs')
  wr('guard.mjs',[
    "import {registerHooks} from 'node:module'",
    "import {fileURLToPath} from 'node:url'",
    "const allowed="+JSON.stringify(app+path.sep),
    "registerHooks({resolve(spec,c,next){const r=next(spec,c); if(r.url.startsWith('file:')&&!fileURLToPath(r.url).startsWith(allowed))throw Error('Not portable '+r.url);return r}})"
  ].join('\n'))
  call(node,['--import',pathToFileURL(guard).href,'--input-type=module','-e',[
    "import './packages/server/index.mjs';import './packages/cli/index.mjs';import 'playwright-core';import 'three'",
    "import {studioBundle} from './packages/exporter/source.mjs'",
    "await studioBundle()"
  ].join('\n')],app)
  const cliIds=JSON.parse(dc('app\\vibemotion.cmd',base,'list','--json')).map(x=>x.id)
  assert.deepEqual(cliIds.filter(x=>expectedIds.includes(x)).sort(),expectedIds)
  const manifest=cli('info','ui.liquid-glass-card@1.1.2')
  assert.equal(manifest.license,'LicenseRef-VibeMotion-Free-Use-1.0')
  assert.equal(cli('info','ui.liquid-glass-card@1.1.0').version,'1.1.0')
  assert.equal(manifest.name,'液态玻璃')
  assert.equal(manifest.parameterSchema.refract.max>=128,true)
  dc('生成 Agent 配置.cmd',path.join(base,'工具'))
  const cfgFolder=fs.readdirSync(path.join(base,'工具')).filter(n=>/^Agent-\d+$/.test(n)).sort().pop()
  const cfg=JSON.parse(fs.readFileSync(path.join(base,'工具',cfgFolder,'mcp.json'),'utf8')).mcpServers.vibemotion
  assert.deepEqual(cfg,{command:node,args:[boot,'mcp'],cwd:app})
  ok('isolated dependency graph, CLI launcher and generated MCP config')
  mcp=new Client({name:'beta-local-qa',version:'1.0'})
  await mcp.connect(new StdioClientTransport({...cfg,env}))
  const calls=new Set()
  const invoke=async(name,args)=>{
    const r=await mcp.callTool({name,arguments:args},undefined,{timeout:240000})
    assert(!r.isError,JSON.stringify(r.content).slice(-800))
    calls.add(name)
    return r.structuredContent.result
  }
  data.tools=(await mcp.listTools()).tools.map(t=>t.name)
  assert.equal(data.tools.length,13)
  assert.deepEqual(await invoke('get_preset',{id:manifest.id,version:manifest.version}),manifest)
  assert.equal((await invoke('search_presets',{query:'液态玻璃'}))[0].id,manifest.id)
  const hits=cli('search','上新','--limit','100')
  assert.equal(hits.length,30)
  assert.deepEqual(hits,await invoke('search_presets',{query:'上新',limit:100}))
  assert.ok(hits.every(p=>expectedIds.includes(p.id)))
  const current=await invoke('get_preset',{id:'scene.chrome-knot',version:'1.0.2'})
  assert.deepEqual(current,cli('info','scene.chrome-knot@1.0.2'))
  assert.equal(current.name,'镜面扭结')
  data.arrivals=hits.map(p=>p.id)
  ok('All 30 arrivals and a new 3D preset match between the packaged CLI and MCP')
  const src=await invoke('export_preset',{id:'text.glyph-reveal',version:'1.1.2',params:{text:'朋友内测'},output_dir:'agent-'+tag})
  assert.ok(src.entry.startsWith(app+path.sep))
  const license=fs.readFileSync(path.join(base,'LICENSE.txt'),'utf8')
  assert.match(license,/^VibeMotion 个人及商业项目免费使用许可/)
  for(const file of ['licenses/VibeMotion.txt','presets/text.glyph-reveal@1.1.2/LICENSE.txt']){
    assert.equal(fs.readFileSync(path.join(src.directory,file),'utf8'),license)
  }
  assert.ok(fs.readFileSync(path.join(src.directory,'vibemotion.js'),'utf8').includes(license))
  assert.equal(JSON.parse(fs.readFileSync(path.join(src.directory,'scene.json'),'utf8')).layers[0].params.text,'朋友内测')
  const refused=await mcp.callTool({name:'export_preset',arguments:{id:'text.glyph-reveal',output_dir:'agent-'+tag}})
  assert.equal(refused.isError,true)
  ok('13 MCP tools, live search, exact version parameters, source export and no-overwrite')
  const origin=await launch()
  assert.equal((await api(origin,'version')).root,app)
  assert.equal((await fetch(origin+'/api/version',{headers:{Origin:'https://invalid.example'}})).status,403)
  const stock=await api(origin,'registry')
  const actualKeys=new Set(stock.presets.map(p=>p.id+'@'+p.version))
  for(const record of builtins)assert(actualKeys.has(record.key),record.key)
  if(!process.env.VM_QA_AGAIN){
    assert.equal(stock.presets.length,builtins.length)
    assert.equal((await api(origin,'collection')).items.length,0)
    assert.equal((await api(origin,'projects')).length,0)
    assert.equal((await api(origin,'jobs')).length,0)
  }
  ok('local-only server, origin check, clean library and user data')
  const executablePath=browserPath
  browser=await chromium.launch({executablePath,env,chromiumSandbox:true,headless:true,args:['--no-first-run','--disable-background-networking','--disable-sync','--disable-component-update','--force-color-profile=srgb']})
  data.browser=browser.version()
  const context=await browser.newContext({viewport:{width:1440,height:960},locale:'zh-CN',reducedMotion:'reduce',acceptDownloads:true})
  await context.route('**/*',r=>{
    const u=new URL(r.request().url())
    if(['http:','https:'].includes(u.protocol)&&u.origin!==origin){
      data.offsite.push(u.hostname);return r.abort()
    }
    return r.continue()
  })
  function attach(p){
    p.on('pageerror',e=>data.errors.push(String(e.message).slice(0,160)))
    p.on('console',m=>{if(m.type()==='error')data.errors.push(m.text().slice(0,165))})
  }
  const snap=async(name,p=page)=>p.screenshot({path:path.join(report,name+'.png')})
  page=await context.newPage()
  attach(page)
  page.setDefaultTimeout(45000)

  if(fs.existsSync(path.join(base,'使用说明.html'))){
    await page.goto(pathToFileURL(path.join(base,'使用说明.html')).href)
    for(const width of [1200,390]){
      await page.setViewportSize({width,height:850})
      await snap('guide-'+width)
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    }
    await page.locator('input[type=checkbox]').first().check()
    await page.setViewportSize({width:1440,height:960})
    ok('offline guide, desktop and phone layout')
  }
  await page.goto(pathToFileURL(src.entry).href)
  await page.waitForFunction(()=>!!globalThis.motion)
  const standaloneHash=async t=>digest(await page.evaluate(t=>{window.motion.setTime(t);return document.querySelector('canvas').toDataURL()},t))
  const first=await standaloneHash(.05)
  assert.notEqual(first,await standaloneHash(1.4))
  assert.equal(first,await standaloneHash(.05))
  assert.equal(await page.locator('output').textContent(),'')
  ok('standalone source runs from file without web access and seeks deterministically')
  await page.goto(origin,{waitUntil:'domcontentloaded',timeout:105000})
  const button=(name,w=page)=>w.getByRole('button',{name,exact:true})
  const field=name=>page.getByLabel(name,{exact:true})
  const fill=async(name,v)=>{await field(name).fill(String(v));await field(name).blur()}
  const click=name=>button(name).click()
  const dialog=page.locator('dialog')
  const hash=async()=>digest(await page.locator('.canvas-wrap canvas').evaluate(c=>c.toDataURL()))
  await click('全部组件')
  assert.equal(await page.locator('.library .preset-pick').count(),cliIds.length)
  await click('上新')
  assert.equal(await page.locator('.library .preset-pick').count(),hits.length)
  await click('预览 手绘划重点')
  await field('文字').waitFor()
  const ink=await hash()
  await fill('文字','现在试一下')
  await wait(300)
  assert.notEqual(await hash(),ink)
  assert.equal(await field('文字').inputValue(),'现在试一下')
  assert.equal(await page.locator('.frame-alert').count(),0)
  await snap('new-presets')
  await click('全部组件')
  ok('New arrivals tab, editable Chinese title and return to full library')
  await click('快捷操作');await click('使用指南与内测清单')
  const guideFrame=page.locator('.manual-frame')
  await guideFrame.locator('#glass h2').waitFor()
  await guideFrame.locator('a[href="#glass"]').click()
  assert(await guideFrame.evaluate(el=>el.scrollTop>0))
  await snap('help')
  await click('回到工作台')
  await click('预览 液态玻璃');await click('加载折射试片')
  await field('卡片标题').waitFor()
  assert.equal((await mcp.callTool({name:'get_studio_state',arguments:{}})).isError,true)
  await click('Agent 实时控制');await click('开启本次会话')
  await dialog.waitFor({state:'detached'})
  const original=await invoke('get_studio_state',{})
  assert.equal(original.params.text,'Prism')
  await wait(400)
  const before=await hash()
  const changed=await invoke('update_studio',{action:'set',revision:original.revision,params:{text:'朋友内测',refract:83}})
  assert.equal(changed.params.text,'朋友内测')
  assert.equal(await field('卡片标题').inputValue(),'朋友内测')
  await wait(300)
  assert.notEqual(await hash(),before)
  await click('Agent 实时控制');await click('停止本次控制')
  await fill('卡片标题','测试 '+tag)
  const savedName='发布验证 '+tag
  await page.keyboard.press('Control+s');await fill('保存名称',savedName)
  const storing=page.waitForResponse(r=>r.url()===origin+'/api/workspace'&&r.request().postDataJSON().op==='store')
  await click('确认保存')
  const saved=await (await storing).json()
  assert(saved.id,JSON.stringify(saved))
  await button('保存项目').waitFor()
  await snap('prism')
  ok('local Agent opt-in, live edit in real UI, save project')
  await invoke('list_presets',{})
  await click('导出')
  await dialog.locator('.format').filter({hasText:'PNG'}).click()
  await field('分辨率').selectOption('custom')
  await fill('画布宽度',480)
  await fill('画布高度',270)
  await fill('导出时长',.5)
  const [queued]=await Promise.all([page.waitForResponse(r=>r.url()===origin+'/api/jobs'&&r.request().method()==='POST'),click('加入导出队列')])
  const png=await queued.json()
  assert(png.id,JSON.stringify(png))
  const mov=await invoke('render_preset',{project:'fx.energy-beam@1.1.0',settings:{width:1280,height:720,format:'prores4444',duration:1,fps:30},output_path:'mov-'+tag})
  const mp4=cli('render',saved.id,'--format','mp4','--width','640','--height','360','--duration','0.5','--fps','30','--out','mp4-'+tag,'--async')
  data.exports=[]
  for(const j of [png,mov,mp4]){
    let result
    for(let i=0;i<320;i++){
      result=await invoke('get_render_status',{job_id:j.id})
      if(['failed','cancelled','completed'].includes(result.status))break
      await wait(500)
    }
    assert.equal(result.status,'completed',result.error)
    assert(fs.existsSync(result.file)&&result.output.startsWith(app+path.sep))
    const record=JSON.parse(fs.readFileSync(path.join(result.output,'report.json'),'utf8'))
    const s=record.samples
    assert(record.actual.frames===j.total&&s.length>0)
    if(j===mp4)assert(s.every(x=>x.alpha.min===255))
    else{
      assert(s.some(x=>x.alpha.clear&&x.alpha.partial))
      assert(s.every(x=>x.alphaDelta.max<=(j===png?0:2)))
    }
    data.exports.push({format:j.format,codec:record.actual.codec,frameCount:record.actual.frames,dimensions:j.dimensions,alphaError:j===mp4?null:Math.max(...s.map(t=>t.alphaDelta.max))})
    ok('queue completed '+j.format+' '+record.actual.frames+' frames')
  }
  if(await dialog.isVisible())await click('关闭窗口')
  const btn=button
  await click('导入组件')
  await click('本地文件')
  const [picker]=await Promise.all([page.waitForEvent('filechooser'),click('选择文件夹')])
  await picker.setFiles(path.join(base,'练习素材','三点弹跳'))
  await click('解析并预览')
  await btn('选取 svg#three-dots').click({timeout:110000})
  await click('编辑所选 3 项')
  await fill('导入名称','三点弹跳')
  await wait(250)
  const canvas=dialog.locator('canvas')
  const one=await canvas.evaluate(c=>c.toDataURL())
  await field('转换预览时间').fill('0.123')
  await wait(200)
  assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),one)
  await snap('dots')
  await click('检查入库内容')
  await btn('验证并加入个人库').waitFor()
  assert((await dialog.innerText()).includes('9 个参数'))
  await click('查看生成源码')
  await field('审阅文件').selectOption('LICENSE.txt')
  assert((await dialog.locator('pre').last().textContent()).includes('Utkarsh Verma'))
  await click('关闭窗口')
  ok('bundled SVG folder → full group → 9 controls, animation and MIT attribution')
  const sample=path.join(base,'练习素材','Prism-个人库示例.json')
  assert.equal(digest(fs.readFileSync(sample)),digest(fs.readFileSync(path.join(root,'samples/V2/Prism/VibeMotion-Prism-library.json'))))
  const manifestData=JSON.parse(fs.readFileSync(sample,'utf8'))
  assert.equal(manifestData.packages.length,1)
  assert.equal(manifestData.packages[0].hash,'ad242227e266c4db67381238a405a6dd0624f110cbbda72d148ba1a5c152917f')
  if(!(await api(origin,'collection')).items.some(r=>r.name==='Prism · 流光')){
    await click('管理个人库')
    await field('选择个人库备份').setInputFiles(path.join(base,'练习素材','Prism-个人库示例.json'))
    await btn('确认恢复').waitFor({timeout:90000})
    await click('确认恢复')
    await dialog.locator('.catalog-list').waitFor({timeout:150000})
    await click('关闭窗口')
  }
  const entry=(await api(origin,'collection')).items.find(r=>r.name==='Prism · 流光')
  assert(entry&&entry.thumbnail)
  await click('个人库')
  await click('预览预设 '+entry.name)
  await click('图层');await wait(300)
  assert.equal(await page.locator('.layer-row').count(),3)
  assert.equal(await page.locator('.frame-alert').count(),0)
  await snap('example')
  assert((await invoke('list_presets',{})).length>=expectedIds.length+1)
  ok('bundled personal library migration, three-layer animated example available to Agent')
  await browser.close();browser=null
  // This is a reviewed, project-owned six-file fixture. Never register third-party input here.
  const packPath='local/inbox/fx.orbit-dot'
  const pack=path.join(app,packPath)
  const pin='dac9d0476e0515ea8f8586ce9e5031686e1bf88609308ee226de754dfbca981e'
  if(!fs.existsSync(pack))fs.cpSync(path.join(root,'examples','fx.orbit-dot'),pack,{recursive:true,force:false,errorOnExist:true})
  const validated=await invoke('validate_preset',{path:packPath})
  assert.equal(validated.executed,false)
  assert.equal(validated.sha256,pin)
  const reject=await mcp.callTool({name:'register_preset',arguments:{path:packPath,approved_sha256:'0'.repeat(64)}})
  assert.equal(reject.isError,true)
  if(!(await invoke('list_presets',{})).some(p=>p.id==='fx.orbit-dot')){
    const x=await invoke('register_preset',{path:packPath,approved_sha256:pin})
    assert.equal(x.status,'registered')
    assert.equal(x.report.repeatable,true)
    assert.equal(x.report.changed,true)
  }
  assert((await api(origin,'registry')).presets.some(p=>p.id==='fx.orbit-dot'))
  ok('verified private test fixture, refused invalid approval, valid registration available to Studio')
  const extra=await invoke('render_preset',{project:'fx.orbit-dot@1.0.0',settings:{width:320,height:180,duration:0.6,fps:30,format:'png',cpu:true},output_path:'retry-'+tag})
  await invoke('cancel_render',{job_id:extra.id})
  const finish=async j=>{
    for(let i=0;i<380;i++){
      const result=await invoke('get_render_status',{job_id:j.id})
      if(['failed','cancelled','completed'].includes(result.status))return result
      await wait(350)
    }
    throw Error('Queue timeout')
  }
  assert.equal((await finish(extra)).status,'cancelled')
  const retry=await invoke('retry_render',{job_id:extra.id})
  assert.notEqual(retry.id,extra.id)
  assert.equal((await finish(retry)).status,'completed')
  assert((await invoke('list_renders',{})).some(r=>r.id===retry.id))
  data.calls=[...calls].sort()
  assert.deepEqual(data.calls,[...data.tools].sort())
  ok('cancel and retry from snapshot, CPU rendering, actual MCP calls')
  await stop()
  const restart=await launch()
  const reopened=await api(restart,'project?id='+saved.id)
  assert.equal(reopened.name,savedName)
  assert.equal(reopened.layers[0].params.text,'测试 '+tag)
  assert.equal((await api(restart,'jobs')).filter(r=>[png.id,mov.id,mp4.id].includes(r.id)&&r.status==='completed').length,3)
  ok('saved project and export queue survive a restart')
  await stop()
  await mcp.close()
  mcp=undefined
  const diagnostics=call(node,[boot,'check'])
  assert.match(diagnostics,/检查完成\s+0 项未通过/)
  ok('built-in offline self-diagnostic')
  assert.deepEqual(record.offsite,[])
  assert.deepEqual(record.errors,[])
  record.pass=true
  console.log('PASSED',record.checks.length,record.exports)
}catch(e){
  record.failure=e.message.slice(0,420)
  console.error('FAILED',String(e.stack).slice(-1300),JSON.stringify(record.errors).slice(-500))
  if(page&&!page.isClosed())await page.screenshot({path:path.join(report,'failed.png')}).catch(()=>{})
  process.exitCode=1
}finally{
  if(browser)await browser.close().catch(()=>{})
  if(mcp)await mcp.close().catch(()=>{})
  await stop()
  wr('test.json',JSON.stringify(record,null,2))
  fs.copyFileSync(path.join(report,'test.json'),path.join(root,'reports','v3-package-'+process.argv[3]+'.json'))
}
