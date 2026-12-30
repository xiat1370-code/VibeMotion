// Local-only service. Stdio and IPC are never exposed to a web page.
import {start} from '../packages/server/index.mjs'
import {registry} from '../packages/registry/index.mjs'
import {locate} from '../packages/core/environment.mjs'
import {dataRoot} from '../packages/core/paths.mjs'

let server, closing=false
function shutdown() {
  if(closing)return
  closing=true
  const done=()=>{if(process.connected)process.disconnect()}
  if(server){
    server.close(done)
    server.closeAllConnections()
  }else done()
}
process.on('disconnect',shutdown)
process.once('SIGTERM',shutdown)
process.once('SIGINT',shutdown)
process.on('message',m=>{if(m==='stop')shutdown()})
try {
  if(!process.send || !process.env.VM_DATA_ROOT)throw Error('请从桌面应用启动本地服务')
  const count=registry().current.length
  if(!count)throw Error('组件注册表为空，请检查安装包')
  const missing=['browser','ffmpeg','ffprobe'].filter(name=>{try{locate(name);return false}catch{return true}})
  server=await start(0)
  if(closing||!process.connected)server.close()
  else process.send({type:'ready',port:server.address().port,count,dataRoot,missing})
}catch(e){
  if(process.connected)process.send({type:'failed',error:e.message})
  else console.error(e.message)
  process.exitCode=1
  shutdown()
}
