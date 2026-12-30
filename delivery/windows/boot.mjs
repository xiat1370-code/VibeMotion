// Entry point of the private, unpack-and-run Windows build. No installation.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'

const here=fs.realpathSync(path.dirname(fileURLToPath(import.meta.url)))
const base=path.dirname(here)
const app=(...parts)=>path.join(here,...parts)
const isFile=p=>fs.statSync(p,{throwIfNoEntry:false})?.isFile()
const windows=process.env.SystemRoot||'C:\\Windows'
const www=p=>'http://127.0.0.1:'+p+'/'
const note='VibeMotion 3.0 · Windows x64 · Preview 1'

function detectBrowser(){
  const pf=process.env.ProgramFiles||'C:\\Program Files'
  const x86=process.env['ProgramFiles(x86)']||'C:\\Program Files (x86)'
  const profile=process.env.LOCALAPPDATA
  const candidates=[process.env.VM_BROWSER]
  for(const exe of ['Microsoft/Edge/Application/msedge.exe','Google/Chrome/Application/chrome.exe']){
    for(const dir of [x86,pf,profile].filter(Boolean))candidates.push(path.join(dir,exe))
  }
  return candidates.find(p=>p&&path.isAbsolute(p)&&isFile(p))
}

function init(){
  if(process.platform!=='win32'||process.arch!=='x64')throw Error('此测试包适用于 Windows x64。')
  process.chdir(here)
  const tmp=app('.cache','temp')
  fs.mkdirSync(tmp,{recursive:true})
  const check=path.join(tmp,'write-'+randomUUID())
  fs.writeFileSync(check,'ok',{flag:'wx'})
  fs.unlinkSync(check)
  process.env.TEMP=process.env.TMP=process.env.TMPDIR=tmp
  process.env.VM_FFMPEG=app('.tools','ffmpeg.exe')
  process.env.VM_FFPROBE=app('.tools','ffprobe.exe')
  process.env.ESBUILD_BINARY_PATH=app('node_modules','@esbuild','win32-x64','esbuild.exe')
  const browser=detectBrowser()
  if(browser)process.env.VM_BROWSER=browser
  return browser
}

function open(url,browser){
  if(process.env.VM_NO_OPEN==='1')return
  const child=spawn(browser||path.join(windows,'explorer.exe'),[url],{detached:true,stdio:'ignore',windowsHide:false})
  child.on('error',()=>console.log('请复制上面的地址到 Edge 或 Chrome。'))
  child.unref()
}

async function sameCopy(port){
  try {
    const res=await fetch(www(port)+'api/version',{signal:AbortSignal.timeout(1500),redirect:'error'})
    if(!res.ok||!res.headers.get('content-type')?.startsWith('application/json'))return false
    const data=await res.json()
    return data?.service==='VibeMotion'&&data.root?.toLowerCase()===here.toLowerCase()
  }catch{return false}
}

async function launch(browser){
  console.log(note+'\n正在启动本地工作台…')
  if(!browser)console.warn('未找到 Edge 或 Chrome。请安装其中一种浏览器后再测试导入和渲染。')
  const required=['dist/index.html','packages/registry/builtin.json','packages/server/index.mjs','node_modules/esbuild/lib/main.js','node_modules/@esbuild/win32-x64/esbuild.exe']
  for(const p of required)if(!isFile(app(p)))throw Error('文件缺失 '+p+'。请重新完整解压 ZIP。')
  for(const p of ['ffmpeg','ffprobe'])if(!isFile(app('.tools',p+'.exe')))console.warn('缺少视频工具 '+p+'，请用内测自检排查。')
  const {start}=await import('./packages/server/index.mjs')
  const {registry}=await import('./packages/registry/index.mjs')
  const n=registry().current.length
  const desired=Number(process.env.VM_PORT||4186)
  if(!Number.isInteger(desired)||desired<0||desired>65535)throw Error('VM_PORT 应在 0 到 65535 之间。')
  const choices=desired?Array.from({length:Math.min(12,65536-desired)},(_,i)=>desired+i):[0]
  let server
  for(const p of choices){
    try{server=await start(p);break}
    catch(e){
      if(e.code==='EADDRINUSE'&&await sameCopy(p)){
        console.log('本目录的工作台已打开  '+www(p))
        open(www(p),browser)
        return
      }
      if(e.code!=='EADDRINUSE'&&e.code!=='EACCES')throw e
    }
  }
  if(!server)server=await start(0)
  const url=www(server.address().port)
  console.log('\n已就绪  '+url+'\n可用组件  '+n+' 个   ·   仅本机可访问\n\n请保留此窗口。若未自动打开，请用 Edge 或 Chrome 访问上方网址。\n退出前先保存工作并等候导出完成，然后关闭本窗口。\n')
  const shutdown=()=>{server.close();server.closeAllConnections()}
  process.once('SIGINT',shutdown)
  process.once('SIGTERM',shutdown)
  open(url,browser)
}

// The GUI owns this pipe. When it closes, the server and browser picker
// release their handles. The independent export worker can finish its jobs.
async function desktop(){
  if(!isFile(app('dist','index.html')))throw Error('缺少工作台文件。请重新完整解压，或运行内测自检。')
  const {start}=await import('./packages/server/index.mjs')
  const server=await start(4186).catch(err=>{
    if(!['EADDRINUSE','EACCES'].includes(err.code))throw err
    return start(0)
  })
  let closing=false
  const stop=()=>{
    if(closing)return
    closing=true
    server.close()
    server.closeAllConnections()
    setTimeout(()=>process.exit(0),4000).unref()
  }
  process.stdin.once('end',stop).once('error',stop).resume()
  process.once('SIGTERM',stop)
  process.stdout.write('VMREADY '+server.address().port+'\n')
}

function agentConfig(){
  const opt={command:app('runtime','node.exe'),args:[app('boot.mjs'),'mcp'],cwd:here}
  const payload=JSON.stringify({mcpServers:{vibemotion:opt}},null,2)
  const toml=['[mcp_servers.vibemotion]','command = '+JSON.stringify(opt.command),'args = '+JSON.stringify(opt.args),'cwd = '+JSON.stringify(here),'startup_timeout_sec = 45','tool_timeout_sec = 180'].join('\r\n')
  const dest=path.join(base,'工具','Agent-'+Date.now())
  fs.mkdirSync(dest)
  for(const [name,text] of [['mcp.json',payload],['codex.toml',toml]]){
    fs.writeFileSync(path.join(dest,name),text+'\r\n',{encoding:'utf8',flag:'wx'})
  }
  console.log('已为当前目录生成两个配置示例，未更改任何客户端设置。\n'+dest+'\n按客户端选择其一，合并到原配置后重启客户端。\n移动文件夹后请重新生成。文件含本机路径，不要发给其他人。')
}

try{
  const browser=init()
  const mode=process.argv[2]||'studio'
  if(mode==='desktop')await desktop()
  else if(mode==='studio')await launch(browser)
  else if(mode==='check')await (await import('./check.mjs')).diagnose({here,base,browser,note})
  else if(mode==='agent-config')agentConfig()
  else if(mode==='mcp')await import('./packages/mcp-server/index.mjs')
  else if(mode==='cli'){
    process.argv.splice(2,1)
    await import('./packages/cli/index.mjs')
  }else throw Error('未知启动方式。')
}catch(e){
  console.error('\n'+(e.message||String(e)))
  if(['EPERM','EACCES','EROFS'].includes(e.code))console.error('请解压到你能写入的普通本地文件夹，例如 D:\\VibeMotion。')
  else if(e.code==='ERR_MODULE_NOT_FOUND'||e.code==='MODULE_NOT_FOUND')console.error('请先完整解压缩到一个新目录，保留 app 下所有文件。')
  process.exitCode=1
}
