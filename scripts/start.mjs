import fs from 'node:fs'
import path from 'node:path'
import {spawn,spawnSync} from 'node:child_process'
import {at,root,check,json} from '../packages/core/paths.mjs'
const port=Number(process.env.VM_PORT||4186)
const open=process.argv.includes('--open')&&process.env.VM_NO_OPEN!=='1'
const address=n=>'http://127.0.0.1:'+n+'/'
function openBrowser(url){
  if(!open||!['win32','darwin'].includes(process.platform))return
  const child=spawn(process.platform==='darwin'?'/usr/bin/open':path.join(process.env.SystemRoot,'explorer.exe'),[url],{windowsHide:true,detached:true,stdio:'ignore'})
  child.on('error',()=>console.log('请在浏览器打开 '+url))
  child.unref()
}
function npm(...args){
  let script=process.env.npm_execpath
  if(!script||!path.isAbsolute(script)||!fs.existsSync(script))script=path.join(path.dirname(process.execPath),'node_modules','npm','bin','npm-cli.js')
  check(fs.existsSync(script),'未找到 npm。请用 Node.js 自带的 npm 运行 npm start')
  const r=spawnSync(process.execPath,[script,...args],{cwd:root,windowsHide:true,stdio:'inherit'})
  if(r.error)throw r.error
  check(r.status===0,'npm '+args.join(' ')+' 未通过。请查看上方错误及 README.md')
}
function needsBuild(){
  const entry=at('dist','index.html')
  if(!fs.existsSync(entry))return true
  const time=fs.statSync(entry).mtimeMs
  const stale=f=>fs.statSync(f).mtimeMs>time
  const files=fs.readdirSync(at('apps','studio'),{recursive:true}).map(f=>at('apps','studio',f))
  for(const f of ['packages/renderer/motion.mjs','packages/renderer/math.mjs','packages/renderer/project.mjs','packages/renderer/backdrop.mjs','packages/renderer/backdrop-info.mjs',
    'packages/registry/search.mjs','packages/registry/arrivals.mjs','windows/guide.html','vite.config.ts','tsconfig.json','package-lock.json'])files.push(at(f))
  return files.some(stale)||[...fs.readFileSync(entry,'utf8').matchAll(/["']\/(assets\/[^"']+)["']/g)].some(m=>!fs.existsSync(at('dist',m[1])))
}
async function boot(){
  const [major,minor]=process.versions.node.split('.').map(Number)
  check(major>22||major===22&&minor>=13,'Node.js 至少需要 22.13，建议使用已测试的 26.13 或兼容版本')
  check(Number.isInteger(port)&&port>=0&&port<=65535,'VM_PORT 不是有效端口')
  if(port){
    let found
    try{
      const r=await fetch(address(port)+'api/version',{redirect:'error',signal:AbortSignal.timeout(1800)})
      if(r.ok)found=await r.json()
    }catch{}
    if(found?.service==='VibeMotion'&&found.root===root){
      console.log('本项目已在运行 '+address(port))
      openBrowser(address(port));return
    }
  }
  const pkg=json(at('package.json'))
  if(!fs.existsSync(at('node_modules'))){
    console.log('首次启动，按 package-lock.json 安装本地依赖…')
    npm('ci','--ignore-scripts','--prefer-offline','--include=optional','--include=dev')
  }
  const invalid=Object.entries({...pkg.dependencies,...pkg.devDependencies}).filter(([name,version])=>{
    const file=at('node_modules',name,'package.json')
    return !fs.existsSync(file)||json(file).version!==version
  })
  check(!invalid.length,'依赖缺失或版本不符 '+invalid.map(([n])=>n).join('、')+'。请在本目录运行 npm ci --ignore-scripts')
  if(needsBuild())npm('run','build')
  try{
    const {locate}=await import('../packages/core/environment.mjs')
    for(const name of ['browser','ffmpeg','ffprobe'])locate(name)
  }catch(error){
    console.warn('部分导出依赖未就绪，编辑与源码导出仍可使用。请运行 npm run setup 和 npm run doctor。\n'+error.message)
  }
  const {start}=await import('../packages/server/index.mjs')
  const server=await start(port)
  const url=address(server.address().port)
  console.log('VibeMotion Library  '+url+'\nCtrl+C 停止本地服务。已提交的独立渲染任务仍可继续。')
  openBrowser(url)
  const shutdown=()=>{server.close();server.closeAllConnections()}
  process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown)
}
try{await boot()}
catch(error){
  console.error(error.code==='EADDRINUSE'?'端口 '+port+' 正在使用。可用 VM_PORT 选择其他本机端口。':error.message)
  process.exitCode=1
}
