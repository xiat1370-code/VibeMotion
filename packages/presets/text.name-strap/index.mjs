export default function nameStrap({fit,clamp,ease,color}){
  return {draw({ctx,p,u}){
    const exit=p.release===0?0:clamp(1-(1-u)*100/p.release)
    const enter=clamp(u*100/p.attack)
    const f=ease(p.easing,enter)*(1-ease('smooth',exit))
    const w=p.width,h=p.size*1.36+34,b=p.subsize*1.55+20
    const ox=p.where==='left'?-554:p.where==='right'?554-w:-w/2
    const oy=p.where==='center'?-(h+b)/2:289-h-b
    ctx.translate(ox,oy)
    if(f<=0)return
    function block(x,y,width,height,fill,r=p.round){
      if(width<=0||height<=0)return
      ctx.beginPath();ctx.roundRect(x,y,width,height,r)
      ctx.fillStyle=fill;ctx.fill()
    }
    const rail=Math.max(10,w*.021)
    block(0,0,w*f,h,p.panel)
    block(0,0,rail*f,h,p.tag,rail*.32)
    const sub=ease('out',(enter-.28)/.72)*(1-ease('smooth',exit*1.32))
    const short=Math.min(w,w*.86+24)
    block(0,h+6,short*sub,b,p.tag)
    ctx.save();ctx.beginPath();ctx.rect(rail+6,0,Math.max(0,w*f-rail-24),h);ctx.clip()
    const r=fit(ctx,p.text,p.font,p.size,p.weight,w-rail-107)
    ctx.fillStyle=p.ink
    ctx.fillText(p.text,rail+26-(1-f)*w*.4,h/2+r.baseline)
    ctx.restore()
    if(sub>0){
      ctx.save();ctx.beginPath();ctx.rect(0,h+6,short*sub,b);ctx.clip()
      const second=fit(ctx,p.subtitle,p.font,p.subsize,600,short-56)
      ctx.fillStyle=p.panel
      ctx.fillText(p.subtitle,24,h+6+b/2+second.baseline+(1-sub)*b)
      ctx.restore()
    }
    ctx.save()
    ctx.translate(w*f-48,h*.5)
    ctx.globalAlpha*=clamp((f-.85)/.15)
    ctx.rotate(-.32)
    for(let i=0;i<3;i++){
      const wave=.5+.5*Math.sin(u*15-i*.75)
      block(i*10-10,-12-wave*11,5,24+22*wave,color(p.tag,.56+.43*wave),2)
    }
    ctx.restore()
  }}
}
