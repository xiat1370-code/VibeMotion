// A portable, timeline-driven renderer for sanitized motion samples. This
// function is copied verbatim into generated component packages. No DOM
// queries, downloads, arbitrary style strings or external clocks at runtime.
export function vectorPreset(model){
  return function create({color,blend,face}){
    const {nodes,effects,seconds}=model
    const groups=nodes.map((_,i)=>nodes.flatMap((v,j)=>v.parent===i?[j]:[]))
    const paths=nodes.map(n=>n.kind==='path'?new Path2D(n.path):null)
    const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
    const mix=(a,b,u)=>typeof a==='string'?blend(a,b,clamp(u)):a+(b-a)*u
    const at=(series,u)=>{
      const t=clamp(u)*(series.length-1)
      const i=Math.floor(t)
      return mix(series[i],series[Math.min(series.length-1,i+1)],t-i)
    }
    function phase(e,ms,elapsed,pointer,u) {
      if(e.trigger==='scroll')return pointer.scroll
      if(e.trigger==='hover'||e.trigger==='click'){
        if(pointer.live||pointer.scripted){
          if(e.trigger==='click')return pointer.press
          const inside=1-Math.max(Math.abs(pointer.x)*1.65,Math.abs(pointer.y)*2.35)
          return clamp(inside*3)
        }
        const ramp=clamp(ms/(seconds*1000),.06,.35)
        const s=e.trigger==='click'?clamp(1-Math.abs(u-.43)/ramp):clamp(Math.min((u-.08)/ramp,(.94-u)/ramp))
        return s*s*(3-2*s)
      }
      const t=clamp((elapsed-e.delay)/ms,0,e.repeats||1e6)
      const last=t>0&&(t===e.repeats||u===1)&&Math.abs(t-Math.round(t))<.000001
      const i=last?Math.round(t)-1:Math.floor(t),z=last?1:t-i
      const reverse=e.direction==='reverse'||e.direction==='alternate-reverse'
      return reverse!==(e.direction.startsWith('alternate')&&i%2===1)?1-z:z
    }
    return {draw({ctx,p,u,pointer,unit=1}){
      const states=nodes.map(n=>({...n.base}))
      const intensity=p.strength/100
      for(const [i,e] of effects.entries()){
        const value=phase(e,p['period'+(i+1)]||e.ms,u*seconds*1000,pointer,u)
        const dst=states[e.node],base=nodes[e.node].base
        for(const [key,samples] of Object.entries(e.values)){
          const sample=at(samples,value),initial=base[key]
          if(['tx','ty','angle','ox','oy'].includes(key))dst[key]+=(sample-initial)*intensity
          else if(['sx','sy','alpha'].includes(key)&&Math.abs(initial)>.0001)dst[key]*=mix(1,sample/initial,intensity)
          else dst[key]=mix(initial,sample,intensity)
        }
      }
      for(const [field,b] of Object.entries(model.bindings)){
        if(p[field]==null)continue
        const state=states[b.node],n=nodes[b.node],v=p[field]
        if(b.key==='stopA'||b.key==='stopB'||b.key==='text'||b.key==='typeface'){state[b.key]=v;continue}
        const original=n.base[b.key]
        if(typeof v==='number')state[b.key]+=v-original
        else if(original===state[b.key])state[b.key]=v
        else if(original!==v){
          const from=parseInt(original.slice(1),16),to=parseInt(v.slice(1),16)
          const paint=parseInt(state[b.key].slice(1),16)
          state[b.key]='#'+[16,8,0].map(s=>clamp(((paint>>s)&255)+((to>>s)&255)-((from>>s)&255),0,255).toString(16).padStart(2,'0')).join('')
        }
      }
      const zoom=clamp(p.size/100,.02,25)
      ctx.save()
      ctx.scale(zoom,zoom)
      function paint(index){
        const n=nodes[index],s=states[index],b=n.base
        if(s.alpha<=0)return
        const factor=n.svg?n.factor:1
        const diameter=(s.r-b.r)*2*factor
        const dw=(s.width-b.width)*factor,dh=(s.height-b.height)*factor
        const w=clamp(n.w+dw+diameter,0,10000),h=clamp(n.h+dh+diameter,0,10000)
        const dx=n.x+s.tx+(s.x-b.x+s.cx-b.cx)*factor+s.left-b.left+dw/2
        const dy=n.y+s.ty+(s.y-b.y+s.cy-b.cy)*factor+s.top-b.top+dh/2
        ctx.save()
        ctx.globalAlpha*=clamp(s.alpha)
        ctx.translate(dx+s.ox,dy+s.oy)
        ctx.rotate(s.angle*Math.PI/180)
        ctx.transform(clamp(s.sx,-50,50),0,clamp(s.skew*s.sx,-50,50),clamp(s.sy,-50,50),0,0)
        ctx.translate(-s.ox,-s.oy)
        const ratio=unit*zoom
        if(s.blur>.04)ctx.filter='blur('+clamp(s.blur*ratio,0,96)+'px)'
        if(s.shadeA>0){
          ctx.shadowColor=color(s.shade,s.shadeA)
          ctx.shadowBlur=clamp(s.glow*ratio,0,220)
          ctx.shadowOffsetX=s.shadowX*ratio;ctx.shadowOffsetY=s.shadowY*ratio
        }
        if(n.kind==='rect'||n.kind==='ellipse'||n.kind==='path'||n.kind==='text'&&!n.svg){
          const path=paths[index]||new Path2D()
          ctx.save()
          if(n.kind==='path')ctx.transform(...n.matrix)
          else if(n.kind==='ellipse')path.ellipse(0,0,w/2,h/2,0,0,2*Math.PI)
          else {
            const corner=n.svg?(n.corner||0)+(s.rx-b.rx)*factor:s.radius
            path.roundRect(-w/2,-h/2,w,h,clamp(corner,0,Math.min(w,h)/2))
          }
          if(n.gradient){
            const a=(n.gradient.angle-90)*Math.PI/180
            const len=(Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*h)/2
            const x=Math.cos(a)*len,y=Math.sin(a)*len
            const g=ctx.createLinearGradient(-x,-y,x,y)
            n.gradient.stops.forEach(([pos,c,alpha],k)=>g.addColorStop(pos,color(k===0?s.stopA||c:k===n.gradient.stops.length-1?s.stopB||c:c,alpha)))
            ctx.fillStyle=g
          }else ctx.fillStyle=color(s.fill,s.fillA)
          if(s.fillA>0||n.gradient)ctx.fill(path)
          ctx.shadowColor='transparent'
          if(s.strokeA>0&&s.line>0){
            const mul=n.kind==='path'?1:factor
            ctx.lineWidth=clamp(s.line*mul,0,500)
            ctx.strokeStyle=color(s.stroke,s.strokeA)
            ctx.setLineDash(n.dash.map(d=>d*mul))
            ctx.lineDashOffset=s.dash*mul
            ctx.stroke(path)
          }
          ctx.restore()
          if(n.clip&&n.kind!=='path')ctx.clip(path)
        }
        if(n.text){
          const label=s.text??n.text
          const weight=Math.round(clamp(s.weight,100,1000))
          const fontSize=clamp(s.font*factor,2,1200)
          ctx.font=face(s.typeface||'space',fontSize,weight)
          ctx.letterSpacing=clamp(s.spacing*factor,-fontSize*.5,300)+'px'
          ctx.textAlign=n.align
          ctx.textBaseline='alphabetic'
          const left=n.align==='left'?-w/2:n.align==='right'?w/2:0
          const metrics=ctx.measureText(label)
          const baseline=(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2
          ctx.fillStyle=n.svg?color(s.fill,s.fillA):color(s.ink,s.inkA)
          if(!n.svg&&s.fillA>0)ctx.shadowColor='transparent'
          ctx.fillText(label,left,baseline,Math.max(1,w*(n.kind==='text'&&b.fillA===0?1.45:.95)))
        }
        ctx.shadowColor='transparent'
        for(const child of groups[index])paint(child)
        ctx.restore()
      }
      paint(0)
      ctx.restore()
    }}
  }
}
