'use strict'
const {app,BrowserWindow,Menu,dialog,ipcMain,clipboard,shell}=require('electron')
const fs=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')

const root=path.resolve(__dirname,'..')
const mac=process.platform==='darwin'
const smoke=process.argv.includes('--vm-smoke')
const store=smoke ? process.env.VM_SMOKE_ROOT : path.join(app.getPath('appData'),'VibeMotion')
const cli=path.join(root,'macos','vibemotion')
const env={...process.env,VM_DATA_ROOT:store,ELECTRON_RUN_AS_NODE:'1'}
delete env.NODE_OPTIONS
delete env.NODE_PATH
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'"
let win, service, startTimer, url, closing=false, exiting=false, checking=false, helper
const message=err=>String(err?.message||err).slice(-1800)

function stop(code=0){
  if(exiting)return
  exiting=true
  clearTimeout(startTimer)
  if(helper)helper.kill()
  if(win&&!win.isDestroyed())win.destroy()
  if(!service || service.exitCode!==null || !service.pid){app.exit(code);return}
  const finish=setTimeout(()=>{service.kill();app.exit(code)},4500)
  service.once('exit',()=>{clearTimeout(finish);app.exit(code)})
  if(service.connected)service.send('stop',()=>{})
  else service.kill()
}
function fail(e){
  if(exiting)return
  if(smoke)console.error(message(e))
  else dialog.showErrorBox('VibeMotion 无法启动',message(e)+'\n请确认芯片版本、可用空间和数据目录的写入权限。')
  stop(1)
}
function limit(task,ms,reason){
  let id
  return Promise.race([task,new Promise((_,reject)=>{id=setTimeout(()=>reject(Error(reason)),ms)})]).finally(()=>clearTimeout(id))
}
async function requestClose(){
  if(closing||exiting)return
  closing=true
  try{
    if(checking&&!smoke){
      const answer=await dialog.showMessageBox(win,{type:'question',message:'工具检查或下载尚未完成，仍要退出吗？',
        buttons:['继续等待','退出'],defaultId:0,cancelId:0})
      if(answer.response!==1){closing=false;return}
    }
    if(win&&!win.isDestroyed()&&win.webContents.getURL()===url){
      await limit(win.webContents.executeJavaScript('window.vmFlushDraft?.()'),8000,'草稿保存超时')
    }
  }catch(e){
    if(smoke)return fail(e)
    const answer=await dialog.showMessageBox({type:'warning',message:'草稿还没保存成功',detail:message(e),
      buttons:['回到工作台','放弃未保存的修改并退出'],defaultId:0,cancelId:0})
    if(answer.response!==1){closing=false;return}
  }
  stop()
}
function runCheck(mode){
  return new Promise((resolve,reject)=>{
    let result='',errors=''
    const child=helper=spawn(process.execPath,[path.join(__dirname,'tools.mjs'),mode],{
      env,cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe']})
    child.stdout.on('data',b=>{result+=b})
    child.stderr.on('data',b=>{errors=(errors+b).slice(-2400)})
    child.on('error',reject)
    child.once('close',code=>{
      helper=undefined
      if(code!==0)return reject(Error(errors||'工具检查未完成'))
      try{resolve(JSON.parse(result))}catch{reject(Error('检查工具未返回可读结果'))}
    })
  })
}
async function tools(){
  if(checking||!win||exiting)return
  checking=true
  win.setProgressBar(2)
  try{
    let status=await runCheck('--check')
    if(status.missing.length){
      const a=await dialog.showMessageBox(win,{type:'question',title:'导入与导出工具',message:'部分功能需要补充工具',
        detail:status.summary+'\n\n可从官方 Chrome for Testing 和 GitHub 上的 ffmpeg-static 项目下载缺失项（最多约 170 MB）。只写入当前用户的 VM 数据目录。也可以自行安装 Chrome 和 Homebrew FFmpeg。\n不安装仍可编辑、保存和导出源码。',
        buttons:['下载缺失项','稍后再说'],defaultId:0,cancelId:1})
      if(a.response!==0)return
      win.setTitle('VibeMotion · 正在下载和验证工具…')
      status=await runCheck('--install')
    }
    if(!exiting)await dialog.showMessageBox(win,{type:status.ok?'info':'warning',
      message:status.ok?'导入与导出工具已就绪':'请检查工具配置',detail:status.summary})
  }catch(e){
    if(!exiting)await dialog.showMessageBox(win,{type:'error',message:'工具检查未完成',detail:message(e)+'\n可稍后重试。项目、编辑和源码导出不受影响。'})
  }finally{
    checking=false
    if(win&&!win.isDestroyed()){win.setTitle('VibeMotion');win.setProgressBar(-1)}
  }
}
function menu(){
  const openData=async()=>{
    const err=await shell.openPath(path.join(store,'local'))
    if(err)dialog.showErrorBox('无法打开数据目录',err)
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:'VibeMotion',submenu:[
      {role:'about',label:'关于 VibeMotion'},{type:'separator'},
      {label:'检查导入与导出工具…',click:tools},
      {label:'打开数据目录',click:()=>void openData()},
      {label:'复制 MCP 配置',click:()=>{
        clipboard.writeText(JSON.stringify({mcpServers:{vibemotion:{command:cli,args:['mcp']}}},null,2))
        void dialog.showMessageBox(win,{message:'已复制 MCP 配置',detail:'请合并到你的 Agent 设置。移动应用后请重新复制。'})
      }},{type:'separator'},...(mac?[{role:'hide',label:'隐藏 VibeMotion'},{role:'hideOthers',label:'隐藏其他应用'},{role:'unhide',label:'全部显示'},{type:'separator'}]:[]),
      {label:'退出 VibeMotion',accelerator:'CmdOrCtrl+Q',click:()=>void requestClose()}
    ]},
    {label:'编辑',submenu:[{role:'cut',label:'剪切'},{role:'copy',label:'复制'},{role:'paste',label:'粘贴'},{role:'selectAll',label:'全选'}]},
    {label:'窗口',submenu:[{role:'minimize',label:'最小化'},{role:'togglefullscreen',label:'切换全屏'},{role:'close',label:'关闭窗口'}]}
  ]))
}
async function openWindow(info){
  if(exiting||url)return
  if(!Number.isInteger(info.port)||info.port<1||info.port>65535)throw Error('本地端口无效')
  clearTimeout(startTimer)
  url='http://127.0.0.1:'+info.port+'/'
  win=new BrowserWindow({title:'VibeMotion',show:false,width:1440,height:920,minWidth:840,minHeight:620,
    backgroundColor:'#141519',webPreferences:{preload:path.join(__dirname,'preload.cjs'),
      contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false,
      backgroundThrottling:true,devTools:false,additionalArguments:['--vm-cli='+encodeURIComponent(quote(cli))]}})
  const wc=win.webContents
  wc.setWindowOpenHandler(()=>({action:'deny'}))
  wc.on('will-navigate',(e,to)=>{if(to!==url)e.preventDefault()})
  wc.on('will-redirect',e=>e.preventDefault())
  wc.on('will-attach-webview',e=>e.preventDefault())
  wc.on('render-process-gone',(_e,details)=>{if(!exiting)fail(Error('编辑窗口已退出 · '+details.reason))})
  wc.session.setPermissionRequestHandler((_wc,permission,allow)=>allow(permission==='clipboard-sanitized-write'))
  ipcMain.on('vm-tools',event=>{if(event.sender===wc&&event.senderFrame===wc.mainFrame&&wc.getURL()===url)void tools()})
  win.on('close',e=>{if(!exiting){e.preventDefault();void requestClose()}})
  menu()
  await win.loadURL(url)
  if(smoke){
    // Same renderer and native modules as the installed app. No debug port.
    const result=await limit(wc.executeJavaScript('('+selfTest.toString()+')()'),90000,'工作台自检超时')
    if(!result.bridge||result.node||!result.mounted||!result.canvas||result.count!==info.count||result.count<42)throw Error(JSON.stringify(result))
    fs.writeFileSync(path.join(store,'desktop-smoke.json'),JSON.stringify({...result,arch:process.arch,platform:process.platform}))
    await requestClose()
  }else{
    win.show()
    if(info.missing.length&& !fs.existsSync(path.join(store,'tools-prompted'))){
      fs.writeFileSync(path.join(store,'tools-prompted'),'1',{flag:'wx'})
      void tools()
    }
  }
}
async function selfTest(){
  const json=await (await fetch('/api/registry')).json()
  for(let i=0;i<200&&(!window.vmFlushDraft||!document.querySelector('canvas'));i++)await new Promise(done=>setTimeout(done,200))
  return {count:new Set(json.presets.map(m=>m.id)).size,bridge:!!window.vmDesktop?.cli,
    node:!!window.require||!!window.process,mounted:!!window.vmFlushDraft,canvas:!!document.querySelector('canvas')}
}
function launch(){
  startTimer=setTimeout(()=>fail(Error('本机服务启动超时')),90000)
  service=spawn(process.execPath,[path.join(__dirname,'service.mjs')],{
    cwd:root,env,stdio:['ignore','ignore','pipe','ipc'],windowsHide:true})
  let errors=''
  service.stderr.on('data',b=>{errors=(errors+b).slice(-1600)})
  service.on('error',fail)
  service.on('exit',code=>{if(!exiting)fail(Error(errors||'本机服务意外结束（'+code+'）'))})
  service.on('message',info=>{
    if(info.type==='failed')fail(Error(info.error))
    if(info.type==='ready')openWindow(info).catch(fail)
  })
}
try{
  if(!store||!path.isAbsolute(store))throw Error('无效的本地数据目录')
  fs.mkdirSync(store,{recursive:true,mode:0o700})
  if(!fs.lstatSync(store).isDirectory())throw Error('数据目录必须是本地文件夹')
  app.setName('VibeMotion')
  app.setPath('userData',store)
  // Keep Chromium cache and browser state separate from the user's projects.
  const web=path.join(store,'Web')
  fs.mkdirSync(web,{recursive:true,mode:0o700})
  app.setPath('sessionData',web)
  app.enableSandbox()
  if(!app.requestSingleInstanceLock())app.exit(0)
  else{
    const show=()=>{if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.show();win.focus()}}
    app.on('second-instance',show)
    app.on('activate',show)
    app.on('before-quit',e=>{if(!exiting){e.preventDefault();void requestClose()}})
    app.whenReady().then(launch).catch(fail)
  }
}catch(e){fail(e)}
