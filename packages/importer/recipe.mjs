import {z} from 'zod'
import {check,pretty,digest} from '../core/paths.mjs'
import {plainKeys,validateManifest,allowedFiles,version,id} from '../registry/schema.mjs'
import {vectorPreset} from '../renderer/vector.mjs'

const text=n=>z.string().trim().min(1).max(n).regex(/^[^\x00-\x1f<>]+$/)
const hex=z.string().regex(/^#[a-f0-9]{6}$/i)
const real=z.number().min(-20000).max(20000)
const unit=z.number().min(0).max(1)
const positive=real.nonnegative()
const colors=['fill','ink','stroke','shade']
const channels={...Object.fromEntries('tx ty sx sy angle skew ox oy alpha radius fillA inkA strokeA line dash spacing font weight blur shadeA shadowX shadowY glow width height cx cy r rx x y left top'.split(' ').map(k=>[k,real])),
  ...Object.fromEntries(colors.map(k=>[k,hex]))}
const vectorNode=z.strictObject({kind:z.enum(['path','rect','text','group','unsupported','ellipse']),parent:z.int().min(-1).max(27),
  label:z.string().max(96),text:z.string().max(160).regex(/^[^\x00-\x1f]*$/),x:real,y:real,w:positive,h:positive,svg:z.boolean(),factor:positive.max(300),
  path:z.string().max(16000).regex(/^[\s0-9mMlLhHvVcCsSqQtTaAzZeE+.,-]+$/).optional(),matrix:z.array(real).length(6).optional(),corner:real.optional(),
  gradient:z.strictObject({angle:real,stops:z.array(z.tuple([unit,hex,unit])).min(2).max(6)}).optional(),
  align:z.enum(['left','center','right']),clip:z.boolean(),base:z.strictObject(channels),dash:z.array(positive).max(20)})
const effect=z.strictObject({node:z.int().min(0).max(27),name:z.string().min(1).max(60),origin:z.enum(['CSS','Transition','WAAPI','SVG']),
  trigger:z.enum(['time','click','hover','scroll']),ms:z.int().min(100).max(60000),delay:z.int().min(-60000).max(60000),
  direction:z.enum(['normal','reverse','alternate','alternate-reverse']),repeats:z.int().min(0).max(1000),
  keys:z.array(z.string().max(32)).max(60),values:z.strictObject(Object.fromEntries(Object.entries(channels).map(([k,v])=>[k,z.array(v).length(61).optional()]))),
  reason:z.string().max(160).optional()})
const rawSchema=z.strictObject({nodes:z.array(vectorNode).max(28),effects:z.array(effect).max(18)})
export function validateSamples(raw){
  plainKeys(raw)
  const sample=rawSchema.parse(raw)
  check(JSON.stringify(sample).length<370000,'选区复杂度超限，请缩小范围')
  sample.nodes.forEach((n,i)=>{
    check((i===0?n.parent===-1:n.parent>=0&&n.parent<i)&&(n.kind!=='path'||n.path&&n.matrix),'节点层级或路径无效')
  })
  check(sample.effects.every(e=>e.node<sample.nodes.length&&(e.reason||Object.keys(e.values).length)),'无效的动效目标')
  return sample
}
const fonts=['space','sans','serif','mono','heavy'].map((value,i)=>({value,label:['Space Grotesk','黑体','衬线','等宽','特粗'][i]}))
const range=(label,group,v,min,max,step,unit)=>({type:'number',label,group,default:+Math.max(min,Math.min(max,min+Math.round((v-min)/step)*step)).toFixed(6),
  min,max,step,unit,animatable:true})
export function vectorDraft(raw,selected){
  const {nodes,effects:all}=validateSamples(raw)
  const keys=z.array(z.int().min(0).max(17)).min(1).max(18).parse(selected)
  check(new Set(keys).size===keys.length&&keys.every(i=>all[i]&&!all[i].reason),'请至少选择一个可转换的动效')
  const effects=keys.map(i=>all[i])
  const root=nodes[0]
  const bounds=effects.filter(e=>e.node===0)
  const dx=Math.max(0,...bounds.flatMap(e=>(e.values.tx||[]).map(Math.abs))),dy=Math.max(0,...bounds.flatMap(e=>(e.values.ty||[]).map(Math.abs)))
  const size=Math.min(800,85000/Math.max(root.w+dx*2,1),38000/Math.max(root.h+dy*2,1))
  const seconds=+Math.min(120,Math.max(.4,...effects.map(e=>e.trigger==='time'?
    (.001*(Math.max(e.delay,0)+e.ms*(e.direction.startsWith('alternate')?2:1))):Math.max(2.4,e.ms*.003)))).toFixed(3)
  const fields={size:range('整体尺寸','外观',size,2,1500,1,'%'),speed:range('播放速度','运动',1,.1,5,.05,'×'),
    strength:range('动效强度','运动',100,0,250,1,'%')}
  const bindings={}
  effects.forEach((e,i)=>{
    fields['period'+(i+1)]=range((i+1)+' · '+e.name.slice(0,16)+' 周期','动效分项',e.ms,100,60000,1,'ms')
  })
  const counts={}
  function expose(node,key,def){
    if(Object.keys(fields).length>=40)return
    const count=counts[key]=(counts[key]||0)+1
    const name=key+(count>1?count:'')
    fields[name]={...def,label:def.label+(count>1?' '+count:'')}
    bindings[name]={node,key}
  }
  for(const [i,n] of nodes.entries()){
    const b=n.base
    const paint=(key,label,c)=>expose(i,key,{type:'color',group:'外观',unit:'',animatable:true,label,default:c})
    if(n.text){
      expose(i,'text',{type:'text',group:'内容',label:'文字',unit:'',animatable:false,default:n.text,maxLength:160,allowEmpty:true})
      expose(i,'typeface',{type:'select',group:'内容',label:'字体',unit:'',animatable:false,default:'space',options:fonts})
      expose(i,'font',range('字号','内容',b.font,1,1200,.1,'px'))
      expose(i,'weight',range('字重','内容',b.weight,100,1000,1,''))
      expose(i,'spacing',range('字距','内容',b.spacing,-120,180,.1,'px'))
      if(!n.svg)paint('ink','文字颜色',b.ink)
    }
    if(n.gradient){
      paint('stopA','渐变起点',n.gradient.stops[0][1])
      paint('stopB','渐变终点',n.gradient.stops.at(-1)[1])
    }else if(b.fillA>0)paint('fill',n.svg?'填充颜色':'背景颜色',b.fill)
    if(b.strokeA>0&&b.line>0){
      paint('stroke','描边颜色',b.stroke)
      expose(i,'line',range('描边宽度','外观',b.line,0,500,.1,'px'))
    }
    if((b.fillA>0||b.line>0)&&!n.svg)expose(i,'radius',range('圆角','外观',b.radius,0,Math.max(200,Math.ceil(b.radius)),.1,'px'))
    if(b.shadeA>0){
      paint('shade','阴影颜色',b.shade)
      expose(i,'glow',range('阴影模糊','外观',b.glow,0,300,.1,'px'))
    }
  }
  return {model:{nodes,effects,seconds,bindings},fields}
}
const tune=z.record(z.string().max(30),z.strictObject({label:text(36).optional(),default:z.union([z.string().max(160),z.number()]).optional(),min:z.number().optional(),max:z.number().optional()}))
export const details=z.strictObject({
  name:text(50),category:z.enum(['text','ui','fx','scene']),id:id.optional(),version:version.default('1.0.0'),
  tags:z.array(text(28)).max(14).default([]),folder:z.string().trim().max(48).default(''),notes:z.string().trim().max(500).default(''),
  fields:tune.default({}),license:z.enum(['LicenseRef-Project','MIT','Apache-2.0','ISC','BSD-3-Clause','LicenseRef-VibeMotion-Free-Use-1.0']).default('LicenseRef-Project')
})
function vectorCode(model){
  // Quotes in data are JSON-escaped. Also escape characters significant to
  // script tags and the registry's conservative forbidden-operation scan.
  const encoded=JSON.stringify(model).replace(/[<>&()\u2028\u2029]/g,v=>'\\u'+v.charCodeAt(0).toString(16).padStart(4,'0'))
  return 'const model='+encoded+'\n'+vectorPreset.toString()+'\nexport default vectorPreset(model)\n'
}
export function recoverModel(code){
  if(!code.startsWith('const model='))return
  const model=JSON.parse(code.slice(12,code.indexOf('\n')))
  plainKeys(model)
  const raw=validateSamples({nodes:model.nodes,effects:model.effects})
  const expected=vectorDraft(raw,raw.effects.map((_,i)=>i))
  check(vectorCode(expected.model)===code,'绘制器与当前安全模板不一致，需要重新审查')
  return expected
}
import {previewMat} from '../renderer/contrast.mjs'
export function vectorFiles(draft,options,source){
  const d=details.parse(options)
  const {model}=draft
  const fields=structuredClone(draft.fields)
  plainKeys(d.fields)
  for(const [key,change] of Object.entries(d.fields)){
    const f=fields[key]
    check(Object.hasOwn(fields,key),'未知的映射字段')
    if(change.label)f.label=change.label
    if(change.min!=null||change.max!=null){
      check(f.type==='number'&&(change.min??f.min)>=f.min&&(change.max??f.max)<=f.max,'数值不能超出可用范围')
      if(change.min!=null)f.min=change.min
      if(change.max!=null)f.max=change.max
    }
    if(change.default!=null)f.default=change.default
  }
  const {effects,seconds}=model
  const triggers=[...new Set(['time',...effects.map(e=>e.trigger)])]
  const names=effects.map(e=>e.name).join('、').slice(0,140)
  const slug=d.id||d.category+'.picked-'+digest(JSON.stringify([source.label,d.name,model])).slice(0,10)
  const limitations=['通过浏览器取样并按矢量和文字重绘，使用本机可用字体。复杂布局、滤镜、交互和外部资源可能存在差异。',...(source.warnings||[]).slice(0,8)]
  const description=('来自'+source.kind+'的可编辑动效，包含 '+names+'。'+d.notes).slice(0,600)
  const manifest=validateManifest({
    protocol:1,id:slug,version:d.version,name:d.name,description,category:d.category,
    tags:{usage:['个人组件',...d.tags],style:['自定义'],trigger:triggers,stack:['Canvas2D',...new Set(effects.map(e=>e.origin))],
      keywords:[...new Set(['导入',source.kind,...effects.map(e=>e.name),...d.tags])]},
    renderer:'canvas2d',entry:'index.mjs',dependencies:{},license:d.license,compatibility:['Canvas 2D','ES2022'],assets:[],
    fonts:['Space Grotesk','系统中文回退'],inputs:[],parameterSchema:fields,supportedTriggers:triggers,
    defaultDuration:seconds,fps:30,seed:1,supportsAlpha:true,requiresBackdrop:false,supportsOfflineRender:true,
    limitations,exampleParams:{size:fields.size.default},sourceExportFiles:allowedFiles,tests:['test.json'],
    preview:{entry:'index.mjs',time:+(seconds*.427).toFixed(4),zoom:1,background:previewMat(fields)}
  })
  const low=fields.size.min,high=fields.size.max,step=fields.size.step
  const changed=fields.size.default>low?Math.max(low,low+Math.floor((fields.size.default-low)*.55/step)*step):Math.min(high,low+Math.max(step,Math.floor((high-low)/step)*step))
  check(changed!==fields.size.default,'整体尺寸范围至少留出两个可用档位')
  const test={times:[0,.093,.211,.32,.427,.523,.65,.78,.91,.995].map(t=>+(seconds*t).toFixed(6)),change:{size:changed}}
  const license=(source.licenseText?source.licenseText.trim()+'\n\n':'')+
    '来源：'+source.label+'\n许可标记：'+d.license+'\n'+
    '保留原始许可及署名。工作台不代表来源方授予额外许可，使用、分发前请确认您已取得相应授权。\n'
  return {'manifest.json':pretty(manifest),'index.mjs':vectorCode(model),'example.json':pretty(manifest.exampleParams),'test.json':pretty(test),'LICENSE.txt':license,
    'README.md':'# '+d.name+'\n\n'+description+'\n\n来源 '+source.label+'\n\n'+
      '使用 example.json 的参数和 index.mjs 的绘制工厂。完整示例可在工作台源码页导出，或运行 `vibemotion export '+slug+'@'+d.version+'`。\n\n'+
      Object.values(fields).map(f=>'- '+f.label+'　'+f.default+f.unit).join('\n')+'\n\n'+limitations.join('\n\n')+'\n'}
}
