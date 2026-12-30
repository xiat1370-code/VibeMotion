export default function signalDecode({chars,face,seeded,clamp,color,smooth}){
  const pools={mix:'0K3XZ17WA89R4FT',numeric:'0123456789',binary:'01',marks:'#%?<>*+/='}
  return {draw({ctx,p,u,duration,seed}){
    const letters=chars(p.text),n=letters.length
    const entropy=seeded(seed^p.seed),pool=pools[p.alphabet]
    const heads=letters.map((_,i)=>[i,entropy()]).sort((a,b)=>a[1]-b[1]).map(a=>a[0])
    const gen=seeded((Math.floor(u*duration*p.rate)+1)*12341^(seed+p.seed))
    const progress=clamp(u/(1-p.hold*.01))
    const beam=progress*(n+1)-.45
    ctx.font=face(p.font,p.size,p.weight)
    const width=Math.max(...letters.map(a=>ctx.measureText(a).width),p.size*.65)+p.size*.075
    const pitch=width+p.gap
    const scale=Math.min(1,1100/(pitch*n+26),455/(p.size*1.45))
    ctx.scale(scale,scale)
    ctx.textAlign='center'
    let cursor
    letters.forEach((letter,i)=>{
      const rank=p.order==='scatter'?heads[i]:p.order==='rtl'?n-i-1:i
      const age=beam-rank,x=(i-(n-1)/2)*pitch
      const lock=smooth(-.12,.45,age)
      const symbol=pool[Math.floor(gen()*pool.length)]
      ctx.save();ctx.translate(x,0)
      const h=p.size*1.26
      if(p.cells){
        ctx.fillStyle=color(p.signal,.04+.12*(1-lock));ctx.fillRect(-width/2,-h/2,width,h)
        ctx.lineWidth=1.8;ctx.strokeStyle=color(p.signal,.19+.37*(1-lock))
        ctx.strokeRect(-width/2,-h/2,width,h)
        ctx.fillStyle=p.signal;ctx.fillRect(-width/2,-h/2,Math.max(3,width*.14),3)
        ctx.fillRect(width*.36,h/2-3,width*.14,3)
      }
      const g=age>0?letter:symbol,m=ctx.measureText(g)
      ctx.fillStyle=age>0?p.color:color(p.signal,.52+.45*gen())
      const baseline=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5
      ctx.fillText(g,0,baseline+(1-lock)*p.size*.03,width*.94)
      if(age<.5&&age>=-.5)cursor=x
      ctx.restore()
    })
    if(p.cursor){
      const x=cursor??(p.order==='rtl'?-1:1)*(n-1)*pitch/2
      ctx.fillStyle=color(p.signal,.75+.25*Math.cos(26*u))
      ctx.fillRect(x-width*.41,p.size*.71,width*.82,Math.max(4,p.size*.044))
    }
  }}
}
