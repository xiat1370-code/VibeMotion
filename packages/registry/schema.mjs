import {z} from 'zod'
import {backdropInfo} from '../renderer/backdrop-info.mjs'
import {readGLB} from '../renderer/glb.mjs'
import {check} from '../core/paths.mjs'
import {fields,blends,easings,transitions} from '../renderer/motion.mjs'
import {migrate,defaults,keyOf} from '../renderer/project.mjs'

export const id=z.string().max(72).regex(/^(text|ui|fx|scene)\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
export const version=z.string().regex(/^(?:0|[1-9]\d{0,4})\.(?:0|[1-9]\d{0,4})\.(?:0|[1-9]\d{0,4})$/)
const hex=z.string().regex(/^#[\da-fA-F]{6}$/)
const label=z.string().min(1).max(120)
const seed=z.int().min(0).max(4294967295)
const fps=z.union([24,25,30,50,60].map(n=>z.literal(n)))
const dim=z.int().min(64).max(4096)
const duration=z.number().min(.1).max(300)
const tags=z.array(label).min(1).max(50)
const trigger=z.enum(['time','click','hover','scroll'])
const paramName=z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,29}$/).refine(s=>!(s in Object.prototype))
const value=z.union([z.string().max(256),z.number(),z.boolean()])
// Zod records drop __proto__ when materializing an object. Reject it before
// parsing so callers cannot mistake an ignored parameter for a successful edit.
export function plainKeys(input) {
  if(!input||typeof input!=='object')return
  const pending=[[input,0]]
  while(pending.length) {
    const [object,depth]=pending.pop()
    check(depth<=24,'输入嵌套层数过多')
    for(const key of Object.keys(object)){
      check(!['__proto__','prototype','constructor'].includes(key),'不允许的字段 '+key)
      const v=object[key]
      if(v&&typeof v==='object')pending.push([v,depth+1])
    }
  }
}
export const paramMap=z.record(paramName,value)
const param=z.strictObject({
  label,group:label,type:z.enum(['color','number','text','select','boolean']),default:value,
  unit:z.string().max(12),animatable:z.boolean(),min:z.number().optional(),max:z.number().optional(),
  allowEmpty:z.boolean().optional(),multiline:z.boolean().optional(),step:z.number().positive().optional(),maxLength:z.int().min(1).max(256).optional(),
  options:z.array(z.strictObject({value:label,label})).min(2).max(40).optional()
})
export const triggerCurve=z.union([z.enum(['sweep','click','scroll','still']),
  z.array(z.strictObject({t:z.number().min(0).max(1),x:z.number().min(-1).max(1),y:z.number().min(-1).max(1),
    press:z.number().min(0).max(1),scroll:z.number().min(0).max(1)})).min(2).max(200)
    .refine(arr=>arr[0]?.t===0&&arr.at(-1)?.t===1&&arr.every((v,i)=>!i||v.t>arr[i-1].t),'关键点应从 0 递增至 1')])
export const allowedFiles=['manifest.json','index.mjs','README.md','example.json','test.json','LICENSE.txt']
export const manifestSchema=z.strictObject({
  protocol:z.literal(1),id,version,name:label,description:z.string().min(8).max(600),category:z.enum(['text','ui','fx','scene']),
  tags:z.strictObject({usage:tags,style:tags,trigger:tags,stack:tags,keywords:tags}),
  renderer:z.enum(['canvas2d','webgl2','three']),entry:z.literal('index.mjs'),
  dependencies:z.strictObject({three:z.literal('0.188.0').optional()}),
  license:z.enum(['MIT','Apache-2.0','ISC','BSD-3-Clause','LicenseRef-Project','LicenseRef-VibeMotion-Free-Use-1.0']),
  compatibility:tags,assets:z.array(label),fonts:tags,
  parameterSchema:z.record(paramName,param),supportedTriggers:z.array(trigger).min(1),
  defaultDuration:duration,fps,seed,supportsAlpha:z.boolean(),requiresBackdrop:z.boolean(),
  supportsOfflineRender:z.boolean(),limitations:z.array(z.string().min(1).max(500)),
  exampleParams:paramMap,sourceExportFiles:z.array(z.enum(allowedFiles)).length(allowedFiles.length),
  tests:z.tuple([z.literal('test.json')]),preview:z.strictObject({entry:z.literal('index.mjs'),
    time:z.number().nonnegative(),background:hex,zoom:z.number().min(.4).max(2)}),
  inputs:z.array(z.enum(['backdrop','model'])).default([])
})
export function validateParams(manifest,params={}) {
  plainKeys(params)
  const out=defaults(manifest), given=paramMap.parse(params)
  for(const [name,v] of Object.entries({...out,...given})) {
    const d=manifest.parameterSchema[name]
    check(d && Object.hasOwn(manifest.parameterSchema,name),'未知参数 '+name)
    let ok=false
    switch(d.type) {
      case 'color': ok=hex.safeParse(v).success;break
      case 'number': ok=Number.isFinite(v)&&v>=d.min&&v<=d.max&&
        Math.abs((v-d.min)/d.step-Math.round((v-d.min)/d.step))<1e-5;break
      case 'text': ok=typeof v==='string'&&(d.allowEmpty||!!v.trim())&&Array.from(v).length<=(d.maxLength||64)&&
        (d.multiline?!/[\u0000-\u0009\u000b-\u001f]/.test(v)&&v.split('\n').length<=10:!/[\u0000-\u001f]/.test(v));break
      case 'select': ok=!!d.options?.some(x=>x.value===v);break
      case 'boolean': ok=typeof v==='boolean';break
    }
    check(ok,'参数 '+name+' 的值或步长超出允许范围')
    out[name]=v
  }
  return out
}
export function validateManifest(input) {
  plainKeys(input)
  const m=manifestSchema.parse(input)
  check(m.id.startsWith(m.category+'.'),'id 前缀应与分类一致')
  check(m.tags.trigger.join()===m.supportedTriggers.join(),'触发标签与 supportedTriggers 不一致')
  check(new Set(m.supportedTriggers).size===m.supportedTriggers.length,'触发方式重复')
  check(m.renderer==='canvas2d'||!!m.dependencies.three,'GPU 预设需要明确声明 three 依赖')
  check(!m.requiresBackdrop||m.inputs.includes('backdrop'),'需要折射底图时须声明 backdrop 输入')
  check(m.preview.time<m.defaultDuration,'预览时间超出默认时长')
  check(new Set(m.sourceExportFiles).size===allowedFiles.length,'文件清单重复或不完整')
  const fields=Object.entries(m.parameterSchema)
  check(fields.length>0&&fields.length<=40,'公开参数数量应为 1–40')
  for(const [k,d] of fields) {
    if(d.type==='number')check(d.min<d.max&&d.step>0&&d.max<=100000000&&d.min>=-100000000,'数值范围/步长缺失 '+k)
    if(d.type==='select')check(d.options?.length>=2&&new Set(d.options.map(o=>o.value)).size===d.options.length,'选项无效 '+k)
  }
  const speed=m.parameterSchema.speed
  if(speed)check(speed.type==='number'&&speed.min>0,'内置 speed 字段必须是正数')
  validateParams(m,m.exampleParams)
  validateParams(m,{})
  return m
}
const asset=z.strictObject({name:z.string().min(1).max(128),uri:z.string().max(12*1024*1024),
  license:z.enum(['user-supplied','generated'])})
const unit=z.number().min(0).max(1)
const easing=z.union([z.enum(Object.keys(easings)),z.tuple([unit,z.number().min(-2).max(3),unit,z.number().min(-2).max(3)])])
const transition=z.enum(Object.keys(transitions))
const timing=z.strictObject({
  delay:z.number().min(0).max(300).optional(),cycles:z.int().min(1).max(100).optional(),
  direction:z.enum(['normal','reverse','alternate']).optional(),curve:easing.optional(),
  enter:transition.optional(),exit:transition.optional(),attack:z.number().min(0).max(3000).optional(),
  release:z.number().min(0).max(3000).optional(),strength:z.number().min(0).max(300).optional(),
  trigger:z.enum(['auto','timeline']).optional()
})
const track=z.array(z.strictObject({at:unit,value:z.union([z.number(),hex]),ease:easing.optional()})).min(1).max(600)
const tracks=z.record(z.string().max(40),track)
function checkTracks(l,m) {
  let count=0
  for(const [path,keys] of Object.entries(l.tracks||{})) {
    count+=keys.length
    check(count<=2400,'每层最多 2400 个关键帧')
    const field=Object.hasOwn(fields,path)?fields[path]:null
    const def=path.startsWith('params.')&&Object.hasOwn(m.parameterSchema,path.slice(7))?m.parameterSchema[path.slice(7)]:null
    check(field||def?.animatable&&['number','color'].includes(def.type),'不支持关键帧的属性 '+path)
    for(const [n,k] of keys.entries()) {
      check(!n||k.at-keys[n-1].at>=1e-7,'关键帧时间需从小到大且不可重复')
      if(field)check(typeof k.value==='number'&&k.value>=field[2]&&k.value<=field[3],'变换关键帧超出范围 '+path)
      else {
        const ok=def.type==='color'?typeof k.value==='string':
          typeof k.value==='number'&&k.value>=def.min&&k.value<=def.max&&Math.abs((k.value-def.min)/def.step-Math.round((k.value-def.min)/def.step))<1e-5
        check(ok,'参数关键帧超出范围或步长 '+path)
      }
    }
  }
}
const layer=z.strictObject({uid:z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),id,version,params:paramMap,
  seed,position:z.strictObject({x:z.number().min(-150).max(150),y:z.number().min(-150).max(150)}),
  scale:z.number().min(.05).max(5),opacity:z.number().min(0).max(1),
  start:z.number().gte(0),end:z.number().positive(),visible:z.boolean(),triggerCurve,
  name:z.string().trim().max(64).optional(),locked:z.boolean().optional(),sourceIn:unit.optional(),sourceOut:unit.optional(),
  scaleX:z.number().min(.05).max(5).optional(),scaleY:z.number().min(.05).max(5).optional(),
  rotation:z.number().min(-3600).max(3600).optional(),anchorX:z.number().min(-1280).max(1280).optional(),
  anchorY:z.number().min(-720).max(720).optional(),blend:z.enum(Object.keys(blends)).optional(),
  sourceDuration:z.number().positive().max(1e10).optional(),sourceOffset:z.number().min(0).max(1e10).optional(),
  playback:z.enum(['loop','hold','pingpong']).optional(),
  motion:timing.optional(),tracks:tracks.optional()})
const projectSchema=z.strictObject({schemaVersion:z.literal(1),name:z.string().trim().min(1).max(80),
  canvasSize:z.strictObject({width:dim,height:dim}),timeline:z.strictObject({fps,duration,workArea:z.tuple([z.number().min(0),z.number().positive()]).optional()}),
  layers:z.array(layer).min(1).max(16),backgroundMode:z.enum(['transparent','color','image']),backgroundColor:hex,
  assets:z.strictObject({backdrop:asset.optional(),model:asset.optional()})})
export function validateProject(input,resolve) {
  plainKeys(input)
  const p=projectSchema.parse(migrate(input))
  const area=p.timeline.workArea
  if(area)check(area[0]<area[1]&&area[1]<=p.timeline.duration+1e-5,'预览区间应位于时间轴内')
  const ids=new Set()
  for(const l of p.layers) {
    check(!ids.has(l.uid),'重复图层编号')
    ids.add(l.uid)
    check(l.start<l.end&&l.end<=300+1e-5,'起止时间须在 0 到 300 秒之间，结束须晚于开始')
    const m=resolve(keyOf(l))
    l.params=validateParams(m,l.params)
    check((l.sourceOut??1)-(l.sourceIn??0)>=.000001,'裁剪后必须保留有效源片段')
    check(!l.playback||l.sourceDuration!=null,'请指定原始动作时长')
    check(!l.sourceDuration||l.sourceDuration*((l.sourceOut??1)-(l.sourceIn??0))>=.000001,'动作周期过短')
    check((l.motion?.delay||0)<(l.sourceDuration??(l.end-l.start)/((l.sourceOut??1)-(l.sourceIn??0))),'延迟不能覆盖整个图层')
    checkTracks(l,m)
  }
  check(p.canvasSize.width*p.canvasSize.height<=4096*2304,'画布最大 4096 × 2304 或等面积竖屏')
  if(p.backgroundMode==='image')check(p.assets.backdrop,'缺少背景图')
  if(p.assets.backdrop)backdropInfo(p.assets.backdrop.uri)
  if(p.assets.model)check(/^data:model\/gltf-binary;base64,[a-zA-Z0-9+/]+=*$/.test(p.assets.model.uri),'模型仅接受内嵌二进制 GLB')
  if(p.assets.model)readGLB(p.assets.model.uri)
  return p
}
export const settingsSchema=z.strictObject({format:z.enum(['prores4444','png','mp4']),
  range:z.tuple([z.number().min(0),z.number().positive()]).optional(),layerUid:z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/).optional(),
  durationMode:z.enum(['loop','hold','pingpong','trim','stretch']).default('loop'),
  width:dim,height:dim,fps,duration,loops:z.int().min(1).max(100).default(1),
  backgroundColor:hex.default('#08090e'),cpu:z.boolean().default(false)})
export const filterSchema=z.strictObject({category:z.enum(['text','ui','fx','scene']).optional(),
  usage:label.optional(),style:label.optional(),trigger:trigger.optional(),stack:label.optional()})
export function messageFor(error) {
  if(error instanceof z.ZodError)return error.issues.slice(0,4).map(e=>e.path.join('.')+' '+e.message).join(' / ')
  return String(error?.message||error).slice(0,1500)
}

