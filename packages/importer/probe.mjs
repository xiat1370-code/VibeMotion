// Serialized into a separate CDP execution world. Only metadata, numeric
// motion samples and basic vector/text layout leave the picking browser.
export function bootPicker() {
  const items=new Map(),handles=new WeakMap()
  let count=0
  const num=(n,fallback=0)=>Number.isFinite(parseFloat(n))?parseFloat(n):fallback
  const fix=(n,max=20000)=>Math.max(-max,Math.min(max,Math.round(num(n)*10000)/10000))
  const bound=(v,lo,hi)=>Math.min(hi,Math.max(lo,num(v)))
  const trim=(s,n=96)=>String(s||'').replace(/[\x00-\x20\x7f]+/g,' ').trim().slice(0,n)
  const getID=el=>{
    if(!handles.has(el)){const k=++count;handles.set(el,k);items.set(k,el)}
    return handles.get(el)
  }
  const tag=el=>el.localName.toLowerCase()
  const name=el=>trim(tag(el)+(el.id?'#'+el.id:[...el.classList].slice(0,2).map(k=>'.'+k).join('')))
  const box=(el)=>{
    const b=el.getBoundingClientRect()
    return [fix(b.x),fix(b.y),fix(b.width),fix(b.height)]
  }
  const text=el=>trim([...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' '),160)
  const label=el=>({id:getID(el),label:name(el),box:box(el),text:text(el).slice(0,40)})
  const blocked=el=>/^(input|textarea|option|select|iframe|form|object|embed|script|style|template|defs|pathclip|clippath|animate|animatetransform|animatemotion|title|br|stop|lineargradient|radialgradient|filter|symbol|mask)$/.test(tag(el))||el.isContentEditable
  const raster=el=>/^(canvas|img|video|picture|image|use|iframe)$/.test(tag(el))
  const visible=el=>{
    if(blocked(el)||el.closest('defs,clipPath,mask,template,form,[contenteditable="true"]'))return false
    const b=el.getBoundingClientRect()
    return (b.width>0||b.height>0)&&b.right>=0&&b.bottom>=0&&b.left<innerWidth&&b.top<innerHeight
  }
  const parent=el=>el.parentElement||el.getRootNode()?.host
  function hit(x,y){
    let el=document.elementFromPoint(x,y)
    while(el?.shadowRoot?.elementFromPoint(x,y)&&el.shadowRoot.elementFromPoint(x,y)!==el)el=el.shadowRoot.elementFromPoint(x,y)
    if(!el||!visible(el)||el===document.body||el===document.documentElement)return null
    return label(el)
  }
  function scan(all=false){
    const animations=document.getAnimations().slice(0,500).filter(a=>a.effect?.target&&!a.transitionProperty)
    const animated=new Set(animations.map(a=>a.effect.target))
    const roots=new Map(),children=new Map()
    for(const n of animated){
      const p=parent(n)
      if(p&&p!==document.body&&p!==document.documentElement&&p.childElementCount<=28&&!blocked(p))children.set(p,(children.get(p)||0)+1)
    }
    for(const [el,n] of children)if(n>1){
      const b=el.getBoundingClientRect()
      if(b.width>0&&b.height>0&&b.width*b.height<.55*innerWidth*innerHeight)roots.set(el,n)
    }
    const list=[]
    const queue=[document.body||document.documentElement]
    let checked=0
    while(queue.length&&checked++<2800&&list.length<120){
      const el=queue.shift()
      if(!el)continue
      for(const node of el.shadowRoot?.children||el.children)if(queue.length<3000)queue.push(node)
      if((all?blocked(el):!visible(el))||el===document.body)continue
      const cs=getComputedStyle(el)
      const kind=roots.has(el)?'group':animated.has(el)?'animation':el.querySelector(':scope > animate,:scope > animateTransform')?'svg':
        /^(canvas|video|img)$/.test(tag(el))?'media':parseFloat(cs.transitionDuration)>0?'transition':''
      if(kind||tag(el)==='svg'||tag(el)==='button'){
        const info=label(el)
        const owner=[...roots].find(([p])=>p!==el&&p.contains(el))?.[0]
        if(kind==='group'&&!info.text)info.text=trim((el.classList[0]||el.firstElementChild?.classList[0]||tag(el))+' · '+roots.get(el)+' 项',40)
        list.push({...info,kind,...(owner?{group:getID(owner)}:{})})
      }
    }
    return {title:trim(document.title,100),list}
  }
  const cssRules=()=>{
    const rules=[]
    const collect=sheet=>{
      if(rules.length>=4500)return
      for(const rule of sheet.cssRules){
        if(rules.length>=4500)break
        if(rule.type===CSSRule.STYLE_RULE||rule.type===CSSRule.KEYFRAMES_RULE)rules.push(rule)
        else if(rule.cssRules)collect(rule)
      }
    }
    for(const sheet of document.styleSheets)try{collect(sheet)}catch{}
    return rules
  }
  const camel=s=>s.replace(/-([a-z])/g,(_,c)=>c.toUpperCase())
  const timeMs=s=>num(s)*(String(s).trim().endsWith('ms')?1:1000)
  const props=['transform','opacity','translate','scale','rotate','transformOrigin','borderTopLeftRadius','borderRadius','backgroundColor','background','color','borderColor','borderTopColor','borderTopWidth','width','height','filter','boxShadow','letterSpacing','stroke','fill','strokeDashoffset','strokeWidth','fontSize','fontWeight','left','top','r','cx','cy','x','y','rx']
  const cssVars=['transform','opacity','translate','scale','rotate','transformOrigin','borderTopLeftRadius','backgroundColor','color','borderTopColor','borderTopWidth','boxShadow','filter','letterSpacing','stroke','fill','strokeDashoffset','strokeWidth','fontSize','fontWeight','left','top','r','cx','cy','x','y','rx','strokeDasharray','backgroundImage','textAlign','overflow','fontFamily','lineHeight','fillOpacity','strokeOpacity','display','visibility','boxSizing','position','padding','margin','borderStyle','borderWidth','width','height','borderRightColor','borderLeftColor','borderBottomColor','right','bottom','content','verticalAlign']
  const jobs=(el,rules,warn,pseudo='')=>{
    const jobs=[]
    for(const a of el.getAnimations({subtree:!!pseudo}).slice(0,100)) {
      if(!a.effect?.getKeyframes||a.effect.target!==el||(a.effect.pseudoElement||'')!==pseudo||jobs.length>=16)continue
      // A transition returning to rest is not a second action to import.
      if(a.transitionProperty&&rules.some(r=>r.selectorText&&/:hover|:active/.test(r.selectorText)&&
        r.selectorText.split(',').some(sel=>{try{return el.matches(sel.replace(/:(hover|active)/g,''))}catch{return false}})))continue
      const k=a.effect.getKeyframes()
      const opt=a.effect.getTiming()
      const scroll=a.timeline&&a.timeline!==document.timeline
      jobs.push({name:trim(a.animationName||a.transitionProperty||a.id||'Web Animations'),frames:k,origin:a.animationName?'CSS':a.transitionProperty?'Transition':'WAAPI',
        trigger:scroll?'scroll':'time',ms:num(opt.duration)||1500,delay:num(opt.delay),direction:opt.direction,easing:opt.easing,iterations:opt.iterations})
    }
    if(pseudo)return jobs
    for(const rule of rules){
      if(jobs.length>=18)break
      if(!rule.selectorText||!/:hover|:active/.test(rule.selectorText))continue
      for(const sel of rule.selectorText.split(',')){
        if(!/:hover|:active/.test(sel))continue
        try{if(!el.matches(sel.replace(/:(hover|active)/g,'')))continue}catch{continue}
        const trigger=sel.includes(':active')?'click':'hover',s=rule.style,cs=getComputedStyle(el)
        const to={}
        for(const key of props)if(s[key])to[key]=s[key]
        if(Object.keys(to).length)jobs.push({name:trigger==='click'?'按下反馈':'悬停反馈',origin:'CSS',trigger,frames:[{},to],
          ms:timeMs(s.transitionDuration||cs.transitionDuration)||350,delay:0,easing:(s.transitionTimingFunction||cs.transitionTimingFunction).split(/,(?![^(]*\))/)[0]||'ease',direction:'normal'})
        if(s.animationName){
          const k=rules.find(r=>r.name===s.animationName)
          if(k){
            const frames=[...k.cssRules].flatMap(f=>f.keyText.split(',').map(v=>({offset:v.trim()==='to'?1:num(v)/100,...Object.fromEntries([...f.style].map(n=>[camel(n),f.style.getPropertyValue(n)]))})))
            jobs.push({name:trim(k.name),origin:'CSS',trigger,frames,ms:timeMs(s.animationDuration)||800,delay:0,easing:s.animationTimingFunction||'ease',direction:'normal'})
          }
        }
        break
      }
    }
    for(const smil of [...el.children].filter(n=>/^(animate|animatetransform|animatemotion)$/.test(tag(n))).slice(0,10)){
      const key=smil.getAttribute('attributeName'),typ=smil.getAttribute('type')
      if(!key||tag(smil)==='animatemotion'){warn('SVG 路径运动需要适配');continue}
      const str=smil.getAttribute('values')
      const vals=(str?str.split(';'):[smil.getAttribute('from'),smil.getAttribute('to')]).filter(s=>s!=null&&s.trim()!=='')
      if(vals.length<2){warn('部分 SVG 动画缺少起止值');continue}
      const times=smil.getAttribute('keyTimes')?.split(';').map(Number)
      if(key==='transform'&&!['rotate','translate','scale'].includes(typ)){warn('该 SVG 变换需要单独适配');continue}
      const frames=vals.map((v,i)=>{
        let value=v.trim()
        const ns=value.split(/[,\s]+/).map(Number)
        if(key==='transform'){
          if(typ==='rotate')value='rotate('+ns[0]+'deg)'
          if(typ==='scale')value='scale('+ns.join(',')+')'
          if(typ==='translate')value='translate('+ns[0]+'px,'+(ns[1]||0)+'px)'
        }else if(['cx','cy','r','x','y','width','height','rx','stroke-width','stroke-dashoffset'].includes(key)&&Number.isFinite(Number(value)))value+='px'
        return {[camel(key)]:value,offset:times?.length===vals.length?times[i]:i/(vals.length-1)}
      })
      const ms=timeMs(smil.getAttribute('dur')||'1s')
      const repeat=smil.getAttribute('repeatCount')
      jobs.push({name:'SVG · '+trim(typ||key,48),frames,ms,origin:'SVG',trigger:'time',iterations:repeat==='indefinite'?Infinity:num(repeat,1),
        transform:key==='transform'?{typ,vals}:null,delay:timeMs(smil.getAttribute('begin')||'0s'),easing:'linear',direction:'normal'})
    }
    return jobs
  }
  const htmlNode=name=>document.createElementNS('http://www.w3.org/1999/xhtml',name)
  const probe=htmlNode('canvas')
  probe.width=probe.height=1
  const g=probe.getContext('2d',{willReadFrequently:true})
  const colors=new Map()
  function rgba(s){
    if(!s||s==='none')return ['#000000',0]
    if(colors.has(s))return colors.get(s)
    g.fillStyle='#00000000';g.fillStyle=s
    g.clearRect(0,0,1,1);g.fillRect(0,0,1,1)
    const [r,a,b,c]=g.getImageData(0,0,1,1).data
    const value=['#'+[r,a,b].map(q=>q.toString(16).padStart(2,'0')).join(''),fix(c/255)]
    if(colors.size>1200)colors.clear()
    colors.set(s,value);return value
  }
  const length=(s,w)=>String(s).includes('%')?num(s)*w/100:num(s)
  const gradient=s=>{
    if(!/^linear-gradient\(/.test(s))return
    const a=[...s.matchAll(/(rgba?\([^)]+\))(?:\s+([\d.]+)%)?/g)].slice(0,6)
    if(a.length<2)return
    const dir=s.match(/^linear-gradient\(([^,]+),/)?.[1]||''
    return {angle:fix(dir.includes('deg')?num(dir):dir.includes('right')?90:dir.includes('left')?270:dir==='to top'?0:180),
      stops:a.map(([_,c,at],i)=>[at?bound(num(at)/100,0,1):i/(a.length-1),...rgba(c)])}
  }
  function readState(c,svg,w,h,prevAngle,warn){
    const m=c.transform&&c.transform!=='none'?new DOMMatrix(c.transform):new DOMMatrix()
    if(!m.is2D)warn('透视或 3D 变换仅保留二维投影')
    const s=Math.hypot(m.a,m.b)
    const o=(c.transformOrigin||'').split(/\s+/)
    const delta=String(c.translate).split(/\s+/)
    const scale=String(c.scale).split(/\s+/)
    let angle=Math.atan2(m.b,m.a)*180/Math.PI+num(c.rotate)
    if(prevAngle!==undefined)angle+=Math.round((prevAngle-angle)/360)*360
    const shadow=c.boxShadow?.match(/(rgba?\([^)]+\))\s+([-\d.]+)px\s+([-\d.]+)px\s+([\d.]+)px/)
    const [shade,shadeA]=rgba(shadow?.[1])
    const [ink,inkA]=rgba(c.color),[fill,fillA]=rgba(svg?c.fill:c.backgroundColor)
    const [stroke,strokeA]=rgba(svg?c.stroke:c.borderTopColor)
    return {tx:fix(m.e+length(delta[0],w)),ty:fix(m.f+length(delta[1],h)),sx:fix(s*num(scale[0],1),50),
      sy:fix(((m.a*m.d-m.b*m.c)/(s||1))*num(scale[1]||scale[0],1),50),angle:fix(angle),skew:fix((m.a*m.c+m.b*m.d)/(s*s||1),20),
      ox:fix(length(o[0]||'50%',w)-w/2),oy:fix(length(o[1]||'50%',h)-h/2),alpha:fix(c.opacity??1,1),
      radius:fix(length(c.borderTopLeftRadius,Math.min(w,h))),fill,fillA:fix(fillA*num(c.fillOpacity,1),1),ink,inkA,stroke,strokeA:fix(strokeA*num(c.strokeOpacity,1),1),
      line:fix(svg?c.strokeWidth:c.borderTopWidth,500),dash:fix(c.strokeDashoffset),spacing:fix(c.letterSpacing,500),
      font:fix(c.fontSize,1200),weight:fix(num(c.fontWeight,400),1000),blur:fix((c.filter||'').match(/blur\(([\d.]+)px\)/)?.[1],100),
      shade,shadeA,shadowX:fix(shadow?.[2]),shadowY:fix(shadow?.[3]),glow:fix(shadow?.[4],300),
      width:fix(num(c.width,w)),height:fix(num(c.height,h)),cx:fix(c.cx),cy:fix(c.cy),r:fix(c.r),rx:fix(c.rx),
      x:fix(c.x),y:fix(c.y),left:fix(c.left),top:fix(c.top)}
  }
  function shape(el,rect,scale){
    const {left,top,width:w,height:h}=rect
    const attr=k=>num(el.getAttribute(k))
    const xy=(x,y)=>fix(x)+' '+fix(y)
    let d
    switch(tag(el)){
      case 'path':d=el.getAttribute('d');break
      case 'line':d='M'+xy(attr('x1'),attr('y1'))+'L'+xy(attr('x2'),attr('y2'));break
      case 'polyline':case 'polygon':d='M'+el.getAttribute('points')+(tag(el)==='polygon'?'Z':'');break
      case 'rect':return {kind:'rect',corner:fix(Math.max(attr('rx'),attr('ry'))*scale)}
      case 'circle':case 'ellipse':return {kind:'ellipse'}
      case 'text':return {kind:'text'}
      default:return {kind:'group'}
    }
    if(!d||d.length>16000||!/^[\s0-9mMlLhHvVcCsSqQtTaAzZeE+.,-]+$/.test(d))return {kind:'unsupported'}
    const m=el.getScreenCTM()
    return {kind:'path',path:d,matrix:[m.a,m.b,m.c,m.d,m.e-left-w/2,m.f-top-h/2].map(v=>fix(v))}
  }
  function sample(job,el,base,w,h,svg,warn){
    const keys=new Set()
    for(const f of job.frames){
      for(const k of Object.keys(f))if(!['offset','computedOffset','easing','composite'].includes(k))keys.add(k)
    }
    const attrs=[...keys].filter(k=>props.includes(k))
    const ignored=[...keys].filter(k=>!props.includes(k)&&!/^border(TopRight|BottomLeft|BottomRight)Radius$/.test(k))
    const out={name:trim(job.name||'动效',60),origin:job.origin,trigger:job.trigger,
      ms:Math.round(bound(job.ms,100,60000)),delay:Math.round(bound(job.delay,-60000,60000)),
      direction:job.direction||'normal',repeats:job.iterations===Infinity?0:Math.round(bound(job.iterations||1,1,1000)),keys:attrs.map(k=>trim(k,32)),values:{}}
    if(ignored.length)warn('未转换的属性有 '+trim(ignored.join('、'),70))
    if(!attrs.length)return {...out,reason:'需要适配该动画属性'}
    const filtered=job.frames.map(k=>{
      const f=Object.fromEntries(attrs.filter(n=>Object.hasOwn(k,n)&&String(k[n]).length<650&&!/url\(/i.test(String(k[n]))).map(n=>[n,k[n]]))
      if(Number.isFinite(k.computedOffset??k.offset))f.offset=k.computedOffset??k.offset
      if(k.easing)f.easing=k.easing
      return f
    })
    // Sample Chromium interpolation in a hidden neutral element. No source
    // functions, URLs, DOM nodes or CSS strings are part of the recipe.
    let animation
    try{
      animation=el.animate(filtered,{duration:1000,fill:'both',easing:job.easing||'linear'})
      animation.pause()
      const frames=[]
      for(let i=0;i<=60;i++){
        animation.currentTime=i*1000/60
        frames.push(readState(getComputedStyle(el),svg,w,h,frames.at(-1)?.angle,warn))
      }
      for(const k of Object.keys(base)){
        const values=frames.map(f=>f[k])
        if(values.some(v=>v!==values[0]))out.values[k]=values
      }
      if(!Object.keys(out.values).length)out.reason='没有检测到可重放的数值变化'
      return out
    }catch{return {...out,reason:'依赖动态计算或浏览器专有属性'}}
    finally{animation?.cancel()}
  }
  function pick(id){
    const el=items.get(id)
    if(!el?.isConnected||blocked(el))throw Error('目标已改变，请重新点选')
    const warnings=new Set(),warn=v=>{if(warnings.size<10)warnings.add(v)}
    const family={target:label(el),parent:parent(el)&&parent(el)!==document.documentElement&&parent(el)!==document.body&&!blocked(parent(el))?label(parent(el)):null,
      children:[...(el.shadowRoot?.children||el.children)].filter(visible).slice(0,30).map(label)}
    const nodes=[],effects=[]
    if(raster(el))return {...family,nodes,effects,warnings:['画面属于媒体、Canvas 或独立嵌入内容，无法从外观还原绘制逻辑。请导入授权源码或仅保存参考。']}
    const tree=[],rules=cssRules()
    function walk(n,up=-1){
      if(tree.length>=28){warn('最多转换前 28 个可见节点，请缩小选区');return}
      if(raster(n)){warn('不复制图片、视频、画布或外链资源');return}
      if(blocked(n))return
      const cs=getComputedStyle(n)
      if(cs.display==='none'||cs.visibility==='hidden')return
      const idx=tree.length
      const animations=jobs(n,rules,warn)
      tree.push({n,up,animations})
      if(n.shadowRoot)warn('开放的 Shadow DOM 按可见布局转换')
      const generated=pseudo=>{
        if(n instanceof SVGElement||tree.length>=28)return
        const style=getComputedStyle(n,pseudo)
        if(['none','normal',''].includes(style.content)||style.display==='none'||style.visibility==='hidden')return
        if(!/^["']/.test(style.content)){warn('外部内容或计数器伪元素需要另行适配');return}
        tree.push({n,up:idx,pseudo,animations:jobs(n,rules,warn,pseudo)})
      }
      generated('::before')
      for(const child of n.shadowRoot?.children||n.children)walk(child,idx)
      generated('::after')
    }
    walk(el)
    if(!tree.length)return {...family,nodes,effects,warnings:['未找到可用的可见元素']}
    const restore=[],paused=[],timed=[]
    // A flow item here can move the selected element in flex/grid layouts.
    // Keep the sampler out of flow before insertion and isolate page rules.
    const test=htmlNode('div'),host=htmlNode('div')
    host.style.cssText='all:initial!important;position:fixed!important;left:-30000px!important;top:0!important;width:1px!important;height:1px!important;visibility:hidden!important;pointer-events:none!important;contain:strict!important;'
    host.setAttribute('aria-hidden','true')
    const shadow=host.attachShadow({mode:'closed'})
    shadow.append(test)
    const pseudoBounds=(entry,box)=>{
      const c=entry.cs
      const outer=htmlNode('div'),child=htmlNode('span')
      outer.style.cssText='position:relative;display:block;box-sizing:border-box;overflow:visible;width:'+box.width+'px;height:'+box.height+'px'
      for(const key of ['display','boxSizing','position','margin','padding','borderStyle','borderWidth','fontSize','lineHeight','width','height','top','left','bottom','right']){
        const value=c[key]
        if(value&&value.length<140&&!/url\(/i.test(value))child.style[key]=value
      }
      if(['fixed','sticky'].includes(child.style.position))child.style.position='absolute'
      child.textContent=trim(c.content.slice(1,-1),160)
      outer.append(child);shadow.append(outer)
      const o=outer.getBoundingClientRect(),b=child.getBoundingClientRect()
      outer.remove()
      return {x:box.x+b.x-o.x,y:box.y+b.y-o.y,width:b.width,height:b.height}
    }
    const carrier=document.body?host:document.createElementNS('http://www.w3.org/2000/svg','foreignObject')
    if(carrier!==host){
      carrier.setAttribute('width','1');carrier.setAttribute('height','1')
      carrier.setAttribute('visibility','hidden');carrier.append(host)
    }
    try{
      for(const {n,pseudo} of tree){
        if(pseudo)continue
        // SVG SMIL animations are not returned by getAnimations(). Measure
        // geometry at rest, independently of the frame at which we picked it.
        if(n instanceof SVGElement)for(const child of [...n.children]){
          if(/^(animate|animatetransform|animatemotion)$/.test(tag(child))){
            timed.push([n,child,child.nextSibling])
            child.remove()
          }
        }
        for(const a of n.getAnimations({subtree:true}))if(a.effect?.target===n)try{paused.push([a,a.effect]);a.effect=null}catch{}
      }
      for(const r of tree){
        const {n}=r,c=getComputedStyle(n,r.pseudo||null)
        r.svg=n instanceof SVGElement&&tag(n)!=='svg'
        r.cs=Object.fromEntries(cssVars.map(k=>[k,c[k]]))
        r.svgTransform=r.svg&&!!n.getAttribute('transform')
        r.cssMatrix=r.svg&&r.animations.some(job=>!job.transform&&job.frames.some(f=>f.transform!=null&&f.composite!=='add'))
        r.boxType=c.transformBox
        if(r.pseudo)continue
        restore.push([n,n.getAttribute('style')])
        for(const k of ['transition','transform','translate','scale','rotate']){
          if(k==='transform'&&r.svgTransform&&!r.cssMatrix)continue
          n.style.setProperty(k,'none','important')
        }
      }
      const r0=el.getBoundingClientRect()
      document.documentElement.append(carrier)
      for(const [index,r] of tree.entries()){
        const {n,up,cs:c,svg}=r
        const bounds=r.pseudo?pseudoBounds(r,n.getBoundingClientRect()):n.getBoundingClientRect()
        const w=Math.max(.001,bounds.width),h=Math.max(.001,bounds.height)
        const sc=svg?n.getScreenCTM():null
        const factor=sc?Math.hypot(sc.a,sc.b)||1:1
        const own=svg?shape(n,bounds,factor):{kind:'rect'}
        if(own.kind==='unsupported')warn('复杂矢量路径需另行适配')
        if(!svg&&c.backgroundImage!=='none'&&!gradient(c.backgroundImage))warn('不支持的背景图或多重渐变已忽略')
        if(/url\(/.test(c.fill+c.stroke))warn('复杂 SVG 填充和蒙版需要适配')
        if(c.filter!=='none'&&!/blur\(/.test(c.filter))warn('部分滤镜需手动适配')
        const originX=up<0?r0.x+r0.width/2:tree[up].centerX
        const originY=up<0?r0.y+r0.height/2:tree[up].centerY
        r.centerX=bounds.x+w/2;r.centerY=bounds.y+h/2
        test.style.cssText='all:initial;visibility:hidden;display:block;position:fixed;pointer-events:none;box-sizing:border-box;transition:none;animation:none;z-index:-10000;'
        for(const k of cssVars)if(c[k]&&!['display','visibility','backgroundImage','overflow','content','position','margin','padding','boxSizing','borderWidth','borderStyle','right','bottom'].includes(k)&&!c[k].includes('url('))test.style[k]=c[k]
        if(svg){test.style.transformOrigin='50% 50%';if(r.svgTransform)test.style.transform='none'}
        test.style.width=w/factor+'px';test.style.height=h/factor+'px'
        test.style.borderStyle='solid'
        const base=readState(getComputedStyle(test),svg,w,h,undefined,warn)
        // SVG presentation attributes are replaced by an animated CSS
        // transform. Measuring the original scale(0) would permanently erase
        // path geometry. Map its untransformed pivot into screen coordinates.
        if(r.cssMatrix&&sc){
          const o=(c.transformOrigin||'0px 0px').split(/\s+/)
          const box=/^(fill|stroke|content)-box$/.test(r.boxType)?n.getBBox():n.ownerSVGElement?.viewBox?.baseVal
          const origin=new DOMPoint((box?.x||0)+num(o[0]),(box?.y||0)+num(o[1])).matrixTransform(sc)
          base.ox=fix(origin.x-r.centerX);base.oy=fix(origin.y-r.centerY)
        }
        const string=r.pseudo?trim(c.content.slice(1,-1),160):text(n)
        if(!svg&&string&&base.font)own.kind='text'
        const node={...own,parent:up,label:trim(name(n)+(r.pseudo||'')),x:fix(r.centerX-originX),y:fix(r.centerY-originY),w:fix(w),h:fix(h),
          text:string,svg,factor:fix(factor,300),clip:['hidden','clip'].includes(c.overflow),
          align:['left','right','center'].includes(c.textAlign)&&!['button','a'].includes(tag(n))?c.textAlign:'center',
          gradient:gradient(c.backgroundImage),dash:(c.strokeDasharray?.match(/[\d.]+/g)||[]).slice(0,20).map(n=>fix(n)),base}
        if(!svg&&base.line>0&&base.radius>=Math.min(w,h)*.4){
          // A ring with transparent sides needs arcs, not a uniformly stroked
          // circle, or the rotation will be invisible in an extracted clip.
          const sides=['Top','Right','Bottom','Left'].map(k=>rgba(c['border'+k+'Color']))
          const on=sides.map(v=>v[1]>0)
          if(on.some(Boolean)&&!on.every(Boolean)){
            const from=on.findIndex((v,i)=>v&&!on[(i+3)%4])
            const order=[0,1,2,3].map(i=>on[(i+from)%4])
            const quarter=Math.PI*(w+h)/8
            const runs=[]
            for(const [i,x] of order.entries()){
              if(!i||x!==order[i-1])runs.push(0)
              runs[runs.length-1]+=quarter
            }
            node.dash=runs.map(n=>fix(n))
            node.base.dash=fix(quarter*(.5-from))
            ;[node.base.stroke,node.base.strokeA]=sides[from]
          }
        }
        if(svg&&c.fill?.startsWith('url('))node.base.fillA=0
        if(!svg&&c.backgroundImage!=='none'&&node.gradient)node.base.fillA=1
        nodes.push(node)
        for(const job of r.animations){
          if(effects.length>=18){warn('选区内动画超过 18 个，请选中更小的节点');break}
          if(svg&&job.transform&&sc){
            const {typ,vals}=job.transform
            job.frames.forEach((frame,i)=>{
              const [value,x=0,y=0]=vals[i].trim().split(/[,\s]+/).map(Number)
              if(typ==='translate'){
                frame.transform='translate('+(sc.a*value+sc.c*x)+'px,'+(sc.b*value+sc.d*x)+'px)'
              }else{
                const point=new DOMPoint(typ==='rotate'?x:0,typ==='rotate'?y:0).matrixTransform(sc)
                const dx=point.x-r.centerX,dy=point.y-r.centerY
                frame.transform='translate('+dx+'px,'+dy+'px) '+frame.transform+' translate('+(-dx)+'px,'+(-dy)+'px)'
              }
            })
          }
          const sampled=sample(job,test,base,w,h,svg,warn)
          if(r.cssMatrix&&!job.transform&&sc){
            const {tx,ty}=sampled.values
            if(tx||ty){
              const transform=(a,b)=>(tx||ty).map((_,i)=>fix(a*(tx?.[i]||0)+b*(ty?.[i]||0)))
              sampled.values.tx=transform(sc.a,sc.c)
              sampled.values.ty=transform(sc.b,sc.d)
            }
          }
          effects.push({node:index,...sampled})
        }
      }
    }finally{
      carrier.remove()
      for(const [n,s] of restore)if(s===null)n.removeAttribute('style');else n.setAttribute('style',s)
      for(const [n,child,next] of timed.reverse())n.insertBefore(child,next)
      for(const [a,f] of paused)try{a.effect=f}catch{}
    }
    if(nodes[0]?.base.alpha===0&&effects.some(e=>e.node>0&&!e.reason)&&!effects.some(e=>e.node===0&&e.values.alpha)){
      nodes[0].base.alpha=1
      warn('原页面的外层容器为透明状态。独立动效已显示该容器，保留子元素自身的透明度。')
    }
    if(!effects.length)warn('这个节点没有可读取的关键帧。可试试父级、子级，或先在浏览模式触发动效。')
    return {...family,nodes,effects,warnings:[...warnings]}
  }
  globalThis.vmPick={scan,hit,pick}
}
