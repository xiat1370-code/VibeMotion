// One read-only transport for page resources and public GitHub data. The
// address validated here is also the address passed to the TCP socket.
import http from 'node:http'
import https from 'node:https'
import {lookup} from 'node:dns/promises'
import {isIP} from 'node:net'
import ipaddr from 'ipaddr.js'
import {check} from '../core/paths.mjs'

const secret=/(?:^|[-_])(token|auth|access|key|password|session|secret|signature|credential|jwt|code|sig|cookie|apikey|api_key)(?:$|[-_])/i
export function target(value) {
  check(typeof value==='string'&&value.length<=2048&&!/[\x00-\x1f\x7f\\]/.test(value),'请输入有效的网址')
  let u
  try{u=new URL(value)}catch{throw Error('请粘贴以 https:// 或 http:// 开头的网址')}
  check(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password,'只接受不含用户名和密码的 HTTP(S) 网址')
  check(![...u.searchParams.keys()].some(k=>secret.test(k)),'请移除含令牌、签名或身份信息的参数')
  check(!u.hash||!/(?:token|session|credential|password)=/i.test(u.hash),'请移除私密的链接片段')
  return u
}
export function publicAddress(address){
  if(!isIP(address))return false
  const ip=ipaddr.process(address)
  if(ip.range()!=='unicast')return false
  if(ip.kind()==='ipv6'){
    const [a,b]=ip.parts
    // Only global unicast. Omit IANA protocol assignments and documentation.
    return (a&0xe000)===0x2000&&!(a===0x2001&&(b<0x200||b===0xdb8))&&(a&0xfff0)!==0x3ff0
  }
  const [a,b]=ip.octets
  return !(a===198&&(b===18||b===19))
}
export function localPermission(value,allow,studio){
  if(!allow)return
  const u=target(value)
  check(['127.0.0.1','localhost','[::1]'].includes(u.hostname)&&Number(u.port)>=1024&&Number(u.port)!==Number(studio),
    '仅可授权自己运行的本地演示页面，必须指定独立端口，不能使用工作台端口')
  return u.origin
}
export async function destination(u,local,dns=lookup,all=false) {
  const host=u.hostname.replace(/^\[|\]$/g,'')
  if(local&&u.origin===local&&['127.0.0.1','localhost','::1'].includes(host)){
    const ip=host==='::1'?{address:'::1',family:6}:{address:'127.0.0.1',family:4}
    return all?[ip]:ip
  }
  check(!local,'本地预览只允许原地址和同源资源')
  check(!u.port&&host.length<=253&&!/(^|\.)(localhost|local|internal|home|lan|onion|test|invalid|arpa|intranet|corp)\.?$/i.test(host),
    '已拦截内网、非标准端口或保留地址')
  check(isIP(host)||host.includes('.'),'请使用公开域名')
  const answers=isIP(host)?[{address:host,family:isIP(host)}]:await dns(host,{all:true,order:'ipv4first'})
  check(answers.length&&answers.every(x=>publicAddress(x.address)),'已拦截私有、保留或本机地址')
  return all?answers.slice(0,12):answers[0]
}
export function originLabel(value) {
  const u=target(value)
  u.username=u.password=u.hash=u.search=''
  return u.href.slice(0,500)
}
export async function readURL(input,{local,max=2*1024*1024,timeout=12000,redirects=4,hosts,signal,accept='*/*',account}={}){
  const expiry=AbortSignal.timeout(timeout)
  const abort=signal?AbortSignal.any([expiry,signal]):expiry
  const aborted=new Promise((_,reject)=>abort.addEventListener('abort',()=>reject(Error(signal?.aborted?'已取消访问':'页面响应超时。可稍后重试，或从本地源码、ZIP 导入。')),{once:true}))
  async function request(url,count){
    abort.throwIfAborted()
    const u=target(url)
    check(!hosts||hosts.includes(u.hostname)&&u.protocol==='https:','已阻止跳转到其他站点')
    // Let Node retry alternative validated DNS answers at connect time.
    // Never do a second DNS lookup or repeat a completed HTTP request.
    const endpoints=await destination(u,local,lookup,true),endpoint=endpoints[0]
    abort.throwIfAborted()
    const method=u.protocol==='https:'?https:http
    const result=await new Promise((resolve,reject)=>{
      const req=method.get(u,{agent:false,signal:abort,autoSelectFamily:true,autoSelectFamilyAttemptTimeout:1000,
        lookup:(_name,options,next)=>options.all?next(null,endpoints):next(null,endpoint.address,endpoint.family),
        headers:{Accept:accept,'Accept-Encoding':'identity','User-Agent':'VibeMotion-Library/3.0 (local read-only preview)'}},res=>{
        const {statusCode:status,headers}=res
        if([301,302,303,307,308].includes(status)&&headers.location){
          res.destroy();resolve({location:headers.location});return
        }
        if(status<200||status>299){res.destroy();reject(Error('访问失败 HTTP '+status+(status===403||status===429?'，站点拒绝访问或超过公开额度，请改用本地文件':'')));return}
        if(Number(headers['content-length'])>max){res.destroy();reject(Error('远程文件过大'));return}
        const chunks=[]
        let bytes=0
        res.on('data',chunk=>{
          try{
            bytes+=chunk.length
            check(bytes<=max,'远程文件过大')
            account?.(chunk.length)
            chunks.push(chunk)
          }catch(e){res.destroy(e);reject(e)}
        })
        res.on('error',reject)
        res.on('end',()=>{
          if(headers['content-encoding']&&headers['content-encoding']!=='identity'){reject(Error('远端未提供未压缩的文件'));return}
          resolve({status,url:u.href,csp:headers['content-security-policy'],contentType:String(headers['content-type']||'application/octet-stream'),body:Buffer.concat(chunks)})
        })
      })
      req.on('error',reject)
    })
    if(result.location){
      check(count>0,'网页重定向次数过多')
      return request(new URL(result.location,u).href,count-1)
    }
    return result
  }
  return Promise.race([request(input,redirects),aborted])
}
