import {browserSession,ffmpegInfo,locate} from '../packages/core/environment.mjs'
import {install} from './downloads.mjs'

async function inspect(){
  const missing=[],rows=[]
  let browser
  try{
    const exe=locate('browser')
    browser=await browserSession({executablePath:exe})
    const page=await browser.newPage()
    const gl=await page.evaluate(()=>!!document.createElement('canvas').getContext('webgl2'))
    rows.push('渲染浏览器 '+browser.version()+(gl?' · WebGL 2':' · WebGL 2 不可用，部分 3D 组件受限'))
  }catch(e){
    rows.push('网页拾取与逐帧渲染 · '+e.message.split('\n')[0].slice(0,220))
    missing.push('browser')
  }finally{await browser?.close()}
  try{
    const info=ffmpegInfo()
    const absent=Object.keys(info.capabilities).filter(k=>!info.capabilities[k])
    if(absent.length)throw Error('缺少编码能力 '+absent.join('、'))
    rows.push(info.version.split(' Copyright')[0],info.probeVersion.split(' Copyright')[0])
  }catch(e){
    rows.push('视频编码与回读 · '+e.message.split('\n')[0].slice(0,220))
    missing.push('media')
  }
  return {ok:!missing.length,missing,summary:rows.join('\n')}
}
try{
  if(process.platform!=='darwin')throw Error('这个安装入口仅适用于 macOS')
  if(!['--check','--install'].includes(process.argv[2]))throw Error('请传入 --check 或 --install')
  let result=await inspect()
  if(process.argv[2]==='--install'&&!result.ok){
    for(const k of result.missing){
      const overrides=k==='media'?['VM_FFMPEG','VM_FFPROBE']:['VM_BROWSER']
      if(overrides.some(v=>process.env[v]))throw Error('请检查指定的 '+overrides.join('、')+' 路径后再试')
      await install(k)
    }
    result=await inspect()
    if(!result.ok)throw Error(result.summary)
  }
  console.log(process.env.ELECTRON_RUN_AS_NODE==='1'?JSON.stringify(result):result.summary)
}catch(error){console.error(error.message);process.exitCode=1}
