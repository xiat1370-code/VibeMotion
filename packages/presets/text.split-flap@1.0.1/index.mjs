// Split the glyph into fixed and rotating half-leaves around y = 0.
export default function splitFlap({chars,fit,clamp,gradient,seeded,color,blend}){
  const reel=chars('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ')
  return {draw({ctx,p,u,seed}){
    const glyphs=chars(p.text),rng=seeded(seed^p.seed)
    const w=138,h=218,d=w+p.gap
    const scale=Math.min(1.3,1110/(glyphs.length*d-p.gap))
    ctx.scale(scale,scale)
    ctx.textAlign='center'
    const base=p.panel
    const ink=gradient(ctx,0,-h/2,0,h/2,[
      [0,blend(base,'#FFFFFF',.14)],[.48,base],[.5,blend(base,'#000000',.27)],[1,base]])
    function half(g,side,fold=1,shade=0){
      if(fold<.004)return
      ctx.save()
      ctx.scale(1,fold)
      ctx.beginPath();ctx.rect(-w/2,side<0?-h/2:0,w,h/2);ctx.clip()
      ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,p.round)
      ctx.fillStyle=ink;ctx.fill()
      ctx.strokeStyle=color('#FFFFFF',.15);ctx.lineWidth=1.4;ctx.stroke()
      const m=fit(ctx,g,p.font,p.size,p.weight,w-16)
      ctx.fillStyle=p.color;ctx.fillText(g,0,m.baseline)
      if(shade){
        ctx.fillStyle=color('#000000',shade)
        ctx.fillRect(-w/2,-h/2,w,h)
      }
      ctx.restore()
    }
    glyphs.forEach((target,i)=>{
      const x=i/Math.max(1,glyphs.length-1)
      const rank=p.direction==='rtl'?1-x:p.direction==='middle'?Math.abs(2*x-1):x
      const start=rank*p.delay/100
      const cycle=clamp((u-start)/(.91-p.delay/100))*p.flips
      const step=Math.floor(cycle),a=(cycle-step)*Math.PI
      const offset=Math.floor(rng()*reel.length)
      const glyph=k=>k>=p.flips?target:reel[(offset+k*7)%reel.length]
      ctx.save()
      ctx.translate((i-(glyphs.length-1)/2)*d,0)
      ctx.fillStyle=p.seam
      ctx.beginPath();ctx.roundRect(-w/2-2,-h/2-2,w+4,h+10,p.round+2);ctx.fill()
      half(glyph(step+1),-1)
      half(glyph(step),1)
      if(step<p.flips){
        const f=Math.cos(a)
        half(glyph(step+(f<0?1:0)),f<0?1:-1,Math.abs(f),.64*Math.sin(a))
      }
      ctx.fillStyle=p.seam;ctx.fillRect(-w/2,-2.2,w,4.4)
      if(p.hinge)for(const side of [-1,1]){
        const x=side*(w/2-6)
        ctx.fillStyle=p.seam;ctx.beginPath();ctx.roundRect(x-5,-14,10,28,3);ctx.fill()
        ctx.fillStyle=color('#FFFFFF',.29);ctx.fillRect(x-3,-11,6,2)
      }
      ctx.restore()
    })
  }}
}
