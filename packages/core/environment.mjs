import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { at, check } from './paths.mjs'

export function run(bin, args, opts = {}) {
  const result = spawnSync(bin, args, { windowsHide:true, timeout:60_000, maxBuffer:128*1024*1024, ...opts })
  if (result.error) throw result.error
  check(result.status === 0, path.basename(bin) + ' · ' + result.stderr?.toString().slice(-1500), 'PROCESS_ERROR')
  return result.stdout
}
export const chromeVersion='161.0.8219.4', mediaVersion='b6.1.1'
export const toolDir=(type,arch=process.arch)=>type==='browser'?'chrome-'+chromeVersion+'-'+arch:'ffmpeg-'+mediaVersion+'-'+arch
// Finder does not read the user's shell profile. Discover both Homebrew
// prefixes, browser bundles and VibeMotion's optional private tools directly.
export function toolCandidates(type,{platform=process.platform,arch=process.arch,env=process.env,home=os.homedir(),tools=at('.tools')}={}) {
  check(['browser','ffmpeg','ffprobe'].includes(type),'工具类型无效')
  const override=env['VM_'+type.toUpperCase()]
  if(override)return [override]
  const win = platform === 'win32'
  const paths = win ? path.win32 : path.posix
  const exe = type + (win ? '.exe' : '')
  const files = [paths.join(tools, exe)]
  if (type === 'browser' && win){
    const pf=env.ProgramFiles||'C:\\Program Files'
    const x86=env['ProgramFiles(x86)']||'C:\\Program Files (x86)'
    for(const folder of [pf,x86,env.LOCALAPPDATA].filter(Boolean))
      for(const name of ['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe'])
        files.push(paths.join(folder,name))
  }
  if(platform==='darwin'){
    if(type==='browser'){
      files.push(paths.join(tools,toolDir(type,arch),'chrome-headless-shell-mac-'+arch,'chrome-headless-shell'))
      for(const base of ['/Applications',paths.join(home,'Applications')])
        for(const app of ['Google Chrome','Microsoft Edge','Chromium','Brave Browser'])
          files.push(paths.join(base,app+'.app','Contents/MacOS',app))
    }else{
      const brew=arch==='arm64'?['/opt/homebrew/bin','/usr/local/bin']:['/usr/local/bin','/opt/homebrew/bin']
      files.push(paths.join(tools,toolDir(type,arch),type),...brew.map(dir=>paths.join(dir,type)))
    }
  }
  if (type==='browser' && platform==='linux') files.push('/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser')
  if (type === 'ffprobe' && win) files.push(at('node_modules/@ffprobe-installer/win32-x64/ffprobe.exe'))
  if(type!=='browser')files.push(...(env.PATH||'').split(paths.delimiter).filter(p=>paths.isAbsolute(p)).map(p=>paths.join(p,exe)))
  return [...new Set(files)]
}
export function locate(type) {
  const key = 'VM_' + type.toUpperCase()
  const file=toolCandidates(type).find(f=>{
    try {
      if(!path.isAbsolute(f)||!fs.statSync(f).isFile())return false
      fs.accessSync(f,fs.constants.X_OK)
      return true
    }catch{return false}
  })
  const hint=process.platform==='darwin'?'在「VibeMotion → 检查导入与导出工具」中补齐，源码版运行 npm run setup':'运行 npm run setup'
  check(file,'未找到可执行的 '+type+'。请'+hint+'，或给 '+key+' 指定可执行文件绝对路径。','MISSING_RUNTIME')
  return file
}
export async function browserSession({ cpu=false, picker=false, executablePath=locate('browser'), headless=true }={}) {
  const {chromium} = await import('playwright-core')
  const browser = await chromium.launch({
    executablePath, headless, chromiumSandbox:true,
    args:['--disable-background-networking','--no-first-run','--disable-component-update','--disable-sync',
      '--force-color-profile=srgb', ...(picker ? ['--disable-extensions','--disable-gpu-shader-disk-cache','--disk-cache-size=1','--media-cache-size=1','--disable-quic','--no-proxy-server','--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--host-resolver-rules=MAP * ~NOTFOUND'] : []), ...(cpu ? ['--disable-gpu','--disable-webgl'] : [])]
  })
  return browser
}
export function ffmpegInfo() {
  const ffmpeg=locate('ffmpeg'), ffprobe=locate('ffprobe')
  const version = bin=>run(bin,['-version']).toString().split(/\r?\n/)[0]
  const desc=run(ffmpeg,['-hide_banner','-h','encoder=prores_ks']).toString()
  const enc=run(ffmpeg,['-hide_banner','-encoders']).toString()
  const filters=run(ffmpeg,['-hide_banner','-bsfs']).toString()
  const flags = ['prores_ks','libx264','png'].map(x=>[x,enc.includes(' '+x+' ')])
  flags.push(['yuva444p10le',desc.includes('yuva444p10le')],['alpha_bits',desc.includes('alpha_bits')],
    ['prores_metadata',filters.split(/\r?\n/).some(line=>line.trim()==='prores_metadata')])
  return { ffmpeg, ffprobe, version:version(ffmpeg), probeVersion:version(ffprobe), capabilities:Object.fromEntries(flags) }
}

