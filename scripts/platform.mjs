import {existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const [action,...args]=process.argv.slice(2)
const darwin=process.platform==='darwin', win=process.platform==='win32'
function run(bin,argv){
  const result=spawnSync(bin,argv,{cwd:root,windowsHide:true,stdio:'inherit'})
  if(result.error?.code==='ENOENT')throw Error('未找到 '+bin+'。构建分发包需要 Python 3.11 或以上。')
  if(result.error)throw result.error
  if(result.status!==0)process.exit(result.status||1)
}
const py=(...argv)=>run(win?'python':'python3',['-X','utf8',...argv])
const node=(...argv)=>run(process.execPath,argv)
function dispatch(){
  if(action==='setup'){
    if(darwin)return node('macos/tools.mjs','--install')
    if(win&&existsSync(new URL('../windows/runtime-pack.zip',import.meta.url)))return py('windows/tools.py')
    // The public source tree never contains the private Windows runtime archive.
    return node('scripts/doctor.mjs')
  }
  if(action==='source')return py('scripts/public_source.py',...args)
  if(action==='qa')return py('tests/v3-run.py',...args)
  if(action==='matrix')return py('tests/v3-matrix.py',...args)
  if(action==='qa-mac')return py('macos/verify.py',...args)
  if(action==='pack-mac')return py('macos/build.py',...args)
  if(action==='release-mac'||(darwin&&['desktop','release'].includes(action))){
    if(!darwin)throw Error('DMG 必须在 Mac 上构建。其他系统请用 npm run pack:mac -- --arch all 生成安装 ZIP。')
    if(action==='release')node(process.env.npm_execpath,'run','build')
    return py('macos/build.py',action==='desktop'?'--app':'--dmg',...args)
  }
  if(!win)throw Error('该桌面构建支持 macOS 和 Windows x64')
  if(!existsSync(new URL('../windows/runtime-pack.zip',import.meta.url)))throw Error('Windows 桌面打包需要独立的 windows/runtime-pack.zip。可用 npm start 运行源码工作台。')
  if(action==='desktop')return py('windows/stage.py')
  if(action==='release')return py('windows/release.py')
  throw Error('未知平台命令')
}
try{dispatch()}catch(e){console.error(e.message);process.exitCode=1}
