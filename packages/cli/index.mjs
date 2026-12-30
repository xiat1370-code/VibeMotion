#!/usr/bin/env node
import {parseArgs} from 'node:util'
import {invoke} from '../core/api.mjs'
import {waitJob} from '../exporter/queue.mjs'
import {messageFor} from '../registry/schema.mjs'
const cmdMap={studio:'get_studio_state',apply:'update_studio',list:'list_presets',search:'search_presets',info:'get_preset',export:'export_preset',validate:'validate_preset',register:'register_preset',
  render:'render_preset',status:'get_render_status',cancel:'cancel_render',retry:'retry_render',jobs:'list_renders'}
async function main() {
  const options=Object.fromEntries('revision preset time out params category stack usage style trigger limit approve-sha256 format width height fps duration duration-mode range layer loops background'.split(' ').map(key=>[key,{type:'string'}]))
  for(const k of ['json','all-versions','async','cpu','help'])options[k]={type:'boolean'}
  const {positionals,values:o}=parseArgs({options,allowPositionals:true,strict:true})
  const [cmd,arg]=positionals
  if(!cmd||o.help)return {commands:Object.keys(cmdMap),output:'JSON',docs:'README.md'}
  if(!Object.hasOwn(cmdMap,cmd)||positionals.length>(['jobs','list','studio'].includes(cmd)?1:2))throw Error('无效命令或多余参数')
  const allowed={
    studio:'',apply:'revision preset params layer time',
    list:'all-versions limit category stack usage style trigger',search:'limit category stack usage style trigger',info:'',
    export:'params out',register:'approve-sha256',validate:'',jobs:'',cancel:'',status:'',
    render:'params out format width height fps duration duration-mode range layer loops background async cpu',retry:'async'
  }
  for(const [key,v] of Object.entries(o)){
    if(!['json','help',...allowed[cmd].split(' ')].includes(key))throw Error(cmd+' 不支持 --'+key)
    if(typeof v==='string'&&!v.trim())throw Error('--'+key+' 不能为空')
  }
  const args={}
  if(cmd==='apply'){
    args.revision=o.revision
    args.action=arg
    if(o.preset){
      const [id,version,...extra]=o.preset.split('@')
      if(!id||!version||extra.length)throw Error('请使用 --preset id@版本号')
      Object.assign(args,{id,version})
    }
    if(o.params)args.params=JSON.parse(o.params)
    if(o.layer)args.layer_uid=o.layer
    if(o.time)args.time=Number(o.time)
  }
  if(cmd==='list'||cmd==='search') {
    if(cmd==='list')args.all_versions=o['all-versions']
    else args.query=arg
    args.filters={}
    for(const k of ['category','stack','usage','style','trigger'])if(o[k])args.filters[k]=o[k]
    if(o.limit)args.limit=Number(o.limit)
  }
  if(['info','export'].includes(cmd)){
    const [id,version,...extra]=(arg||'').split('@')
    if(extra.length)throw Error('版本格式为 id@1.0.0')
    Object.assign(args,{id,version})
    if(cmd==='export')args.output_dir=o.out
  }
  if(['export','render'].includes(cmd)&&o.params)args.params=JSON.parse(o.params)
  if(['validate','register'].includes(cmd))args.path=arg
  if(cmd==='register')args.approved_sha256=o['approve-sha256']
  if(cmd==='render') {
    args.project=arg;args.output_path=o.out
    args.settings={}
    if(o.format)args.settings.format=o.format
    if(o['duration-mode'])args.settings.durationMode=o['duration-mode']
    if(o.layer)args.settings.layerUid=o.layer
    if(o.range){
      if(!/^\d+(?:\.\d+)?,\d+(?:\.\d+)?$/.test(o.range))throw Error('按秒填写区间，例如 --range 1,2.5')
      args.settings.range=o.range.split(',').map(Number)
    }
    if(o.background)args.settings.backgroundColor=o.background
    if(o.cpu)args.settings.cpu=true
    for(const k of ['width','height','duration','fps','loops'])if(o[k])args.settings[k]=Number(o[k])
  }
  if(['status','cancel','retry'].includes(cmd))args.job_id=arg
  let result=await invoke(cmdMap[cmd],args)
  if(['render','retry'].includes(cmd)&&!o.async) {
    result=await waitJob(result.id)
    if(result.status!=='completed')process.exitCode=2
  }
  return result
}
try {console.log(JSON.stringify(await main()))}
catch(err){console.log(JSON.stringify({error:messageFor(err),code:err.code||'INVALID_INPUT'}));process.exitCode=1}

