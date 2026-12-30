import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {pipeline} from 'node:stream/promises'
import {createGunzip} from 'node:zlib'
import {at,check,ensure} from '../packages/core/paths.mjs'
import {chromeVersion,mediaVersion,run,toolDir} from '../packages/core/environment.mjs'

// Checksums cover the archive bytes, before any extraction or execution.
const pins={
  arm64:{
    browser:'e83e1a940a6cda44cdc72a07c85da0452997723018761cf560de28cb7d3535c7',
    ffmpeg:'8923876afa8db5585022d7860ec7e589af192f441c56793971276d450ed3bbfa',
    ffprobe:'d986a8ec7b030899fe66a8a288ed809a3543338705a3ce178cfb85869c5d80be',
    license:'cb48bf09a11f5fb576cddb0431c8f5ed0a60157a9ec942adffc13907cbe083f2'
  },
  x64:{
    browser:'92462e2436870bcefffb92ddcfc02d3f6132cd121761d48aa97819ba984b321a',
    ffmpeg:'929b375c1182d956c51f7ac25e0b2b0411fb01f6f407aa15c9758efeb4242106',
    ffprobe:'d4da574d6e2e197bd259b47d69cf262df9e312af24ad960444f6d806d3d4c186',
    license:'2e1d16c72fd74e12063776371da757322f8b77589386532f4fd8634bde7de1af'
  }
}
export function assets(arch){
  check(Object.hasOwn(pins,arch),'仅支持 Apple 芯片和 Intel x64')
  const media='https://github.com/eugeneware/ffmpeg-static/releases/download/'+mediaVersion+'/'
  const browser='https://storage.googleapis.com/chrome-for-testing-public/'+chromeVersion+'/mac-'+arch+'/'
  const urls={browser:browser+'chrome-headless-shell-mac-'+arch+'.zip',ffmpeg:media+'ffmpeg-darwin-'+arch+'.gz',
    ffprobe:media+'ffprobe-darwin-'+arch+'.gz',license:media+'darwin-'+arch+'.LICENSE'}
  return Object.fromEntries(Object.entries(urls).map(([k,url])=>[k,{url,sha256:pins[arch][k]}]))
}
export async function download(asset,file,request=fetch){
  let written=0
  const hash=createHash('sha256')
  const r=await request(asset.url,{signal:AbortSignal.timeout(420000),headers:{'accept-encoding':'identity'}})
  check(r.ok&&r.body&&r.url.startsWith('https://'),'下载失败 · HTTP '+r.status)
  // Bound chunked responses too. The largest pinned archive is under 111 MiB.
  await pipeline(r.body,async function* (stream){
    for await(const chunk of stream){
      written+=chunk.length
      check(written<=128*1024**2,'安装文件超出预期大小')
      hash.update(chunk)
      yield chunk
    }
  },fs.createWriteStream(file,{flags:'wx',mode:0o600}))
  check(hash.digest('hex')===asset.sha256,'下载校验失败，已拒绝安装。请检查网络后重试。')
}
export async function install(type){
  check(process.platform==='darwin','请在 macOS 上补充工具')
  const browser=type==='browser'
  const manifest=assets(process.arch)
  const base=ensure(at('.tools'))
  const target=path.join(base,toolDir(type))
  const exists=()=>!!fs.lstatSync(target,{throwIfNoEntry:false})
  check(!exists(),'已存在工具目录，请先检查 '+target+'。没有覆盖已有文件。')
  const tmp=fs.mkdtempSync(path.join(base,'stage-'))
  try{
    const out=path.join(tmp,'ready')
    fs.mkdirSync(out)
    for(const key of browser?['browser']:['ffmpeg','ffprobe','license']){
      const asset=manifest[key]
      const file=path.join(tmp,path.basename(asset.url))
      for(let i=0;i<3;i++){
        try{
          await download(asset,file)
          break
        }catch(e){
          if(i===2)throw Error('未能获取 '+path.basename(file)+' · '+(e.cause?.message||e.message))
          fs.rmSync(file,{force:true})
        }
      }
      if(browser){
        run('/usr/bin/ditto',['-x','-k',file,out],{timeout:120000})
        const exe=path.join(out,'chrome-headless-shell-mac-'+process.arch,'chrome-headless-shell')
        fs.accessSync(exe,fs.constants.X_OK)
        check(run(exe,['--version']).toString().includes(chromeVersion),'渲染浏览器版本不匹配')
      }else if(key==='license'){
        fs.copyFileSync(file,path.join(out,'LICENSE'))
      }else{
        const bin=path.join(out,key)
        await pipeline(fs.createReadStream(file),createGunzip(),fs.createWriteStream(bin,{flags:'wx',mode:0o755}))
        run(bin,['-version'])
      }
    }
    check(!exists(),'工具已由其他窗口安装，请重新检查')
    fs.renameSync(out,target)
  }finally{fs.rmSync(tmp,{force:true,recursive:true})}
}
