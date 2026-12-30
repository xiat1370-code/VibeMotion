// Translate only plain literal animation declarations. No supplied JavaScript
// is evaluated, required, imported or transpiled into a working component.
import {parseAst} from 'rolldown/parseAst'
const isMethod=(n,name)=>n?.type==='MemberExpression'&&!n.computed&&n.property.name===name
const supported=new Set(['transform','opacity','width','height','color','backgroundColor','borderRadius','stroke','fill','strokeWidth','strokeDashoffset','offset','filter','boxShadow','easing','letterSpacing','fontSize','rotate','translate','scale'])
function literal(n,depth=0){
  if(!n||depth>6)return
  if(n.type==='Literal'&&(typeof n.value==='string'||typeof n.value==='number'||typeof n.value==='boolean'))return n.value
  if(n.type==='UnaryExpression'&&n.operator==='-'&&n.argument.type==='Literal'&&typeof n.argument.value==='number')return -n.argument.value
  if(n.type==='ArrayExpression'&&n.elements.length<=120)return n.elements.map(v=>literal(v,depth+1))
  if(n.type==='ObjectExpression'&&n.properties.length<=60){
    const out=Object.create(null)
    for(const p of n.properties){
      if(p.type!=='Property'||p.computed||p.kind!=='init')continue
      const key=p.key.name??p.key.value
      if(typeof key==='string'&&/^[a-zA-Z][a-zA-Z0-9]*$/.test(key)&&!(key in Object.prototype))out[key]=literal(p.value,depth+1)
    }
    return out
  }
}
function selector(n,refs){
  if(n?.type==='Identifier')return refs.get(n.name)
  if(n?.type==='CallExpression'&&n.callee?.object?.name==='document'){
    const s=literal(n.arguments[0])
    if(typeof s==='string'){
      if(isMethod(n.callee,'querySelector')||isMethod(n.callee,'querySelectorAll'))return s
      if(isMethod(n.callee,'getElementById'))return '#'+s
    }
  }
}
const primitive=v=>typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.length<=512&&!/url\s*\(|[;{}]/i.test(v)
const frame=v=>Object.fromEntries(Object.entries(v||{}).filter(([k,p])=>supported.has(k)&&primitive(p)))
function gsap(v){
  const obj=frame(v)
  const f=[]
  if(primitive(v.x)||primitive(v.y)){
    const unit=t=>typeof t==='string'?t:(t||0)+'px'
    f.push('translate('+unit(v.x)+','+unit(v.y)+')')
  }
  if(primitive(v.xPercent)||primitive(v.yPercent))f.push('translate('+(v.xPercent??0)+'%,'+(v.yPercent??0)+'%)')
  if(primitive(v.rotation))f.push('rotate('+(typeof v.rotation==='number'?v.rotation+'deg':v.rotation)+')')
  if(primitive(v.scale)||primitive(v.scaleX)||primitive(v.scaleY))f.push('scale('+(v.scaleX??v.scale??1)+','+(v.scaleY??v.scale??1)+')')
  if(f.length){obj.transform=f.join(' ');delete obj.scale}
  for(const k of ['fontSize','width','height','borderRadius','letterSpacing'])if(typeof obj[k]==='number')obj[k]+='px'
  if(primitive(v.autoAlpha))obj.opacity=v.autoAlpha
  return obj
}
export function readAnimations(source){
  const effects=[],refs=new Map(),notes=[]
  if(!source.trim())return {effects,notes}
  try{
    const ast=parseAst(source,{allowReturnOutsideFunction:true})
    const queue=[ast]
    let count=0
    while(queue.length&&effects.length<16&&count++<35000){
      const n=queue.pop()
      if(!n||typeof n!=='object')continue
      if(n.type==='VariableDeclarator'&&n.id?.name)refs.set(n.id.name,selector(n.init,refs))
      if(n.type==='CallExpression'){
        const callee=n.callee,args=n.arguments.map(a=>literal(a))
        const fn=callee?.property?.name
        if(isMethod(callee,'animate')&&args[0]&&typeof args[0]==='object'){
          const opts=typeof args[1]==='number'?{duration:args[1]}:args[1]||{}
          const keyframes=Array.isArray(args[0])?args[0].map(frame):Object.fromEntries(Object.entries(args[0])
            .filter(([k,v])=>supported.has(k)&&Array.isArray(v)&&v.every(primitive)))
          if(Object.keys(keyframes).length)effects.push({selector:selector(callee.object,refs),name:'Web Animations',keyframes,
            duration:Number(opts.duration)||1000,delay:Number(opts.delay)||0,easing:typeof opts.easing==='string'?opts.easing:'linear',
            direction:['reverse','alternate','alternate-reverse'].includes(opts.direction)?opts.direction:'normal'})
        }else if(callee?.object?.name==='gsap'&&['fromTo','to','from'].includes(fn)&&typeof args[0]==='string'){
          const from=fn==='to'?{}:gsap(args[1]||{}),end=args[fn==='fromTo'?2:1]||{}
          const to=fn==='from'?{}:gsap(end)
          const easing=({'none':'linear',linear:'linear','power1.in':'ease-in','power1.out':'ease-out','power1.inOut':'ease-in-out',
            'power2.out':'cubic-bezier(.215,.61,.355,1)','power2.in':'cubic-bezier(.55,.055,.675,.19)'})[String(end.ease)]||'ease-out'
          if(Object.keys(from).length+Object.keys(to).length)effects.push({selector:args[0],name:'GSAP '+fn,keyframes:[from,to],
            duration:(Number(end.duration)||.5)*1000,delay:(Number(end.delay)||0)*1000,easing,direction:end.yoyo?'alternate':'normal'})
          notes.push('GSAP 已按常量关键帧转换。自定义函数、复杂缓动、插件及回调需手动适配。')
        }
      }
      const parts=Object.values(n)
      for(let i=parts.length-1;i>=0;i--)if(parts[i]&&typeof parts[i]==='object')queue.push(parts[i])
    }
  }catch{notes.push('部分 JS 语法无法解析。可粘贴独立的关键帧或选择 HTML/CSS。')}
  if(!effects.length)notes.push('没有可静态提取的 JS 动画。原始脚本没有执行。')
  else notes.push('只读取直接写出的值，忽略脚本中的变量、事件和外部依赖。')
  return {effects,notes:[...new Set(notes)]}
}
