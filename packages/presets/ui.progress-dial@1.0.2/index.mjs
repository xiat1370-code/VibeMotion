export default function progressDial({tau,fit,ease,blend,glow}){
  return {draw({ctx,p,pointer}){
    const f=ease(p.curve,pointer.scroll)*p.to/100
    const start=(.75-p.arc/720)*tau
    const span=p.arc*tau/360
    const end=start+span*f
    const r=249,rr=r-p.track/2-48
    ctx.scale(p.radius/r,p.radius/r)
    ctx.translate(0,p.arc<240?40:14)
    function arc(radius,a,b,width,ink){
      if(b<=a)return
      ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.beginPath();ctx.arc(0,0,radius,a,b);ctx.stroke()
    }
    const count=Math.round(p.ticks)
    for(let i=0;i<=count;i++){
      const x=i/count
      ctx.save();ctx.rotate(start+span*x)
      const tick=i%5===0
      ctx.fillStyle=x<=f?blend(p.tint,p.hot,x/Math.max(f,.01)):p.base
      ctx.fillRect(r-(tick?32:21),-2.5,tick?32:21,5)
      ctx.restore()
    }
    ctx.lineCap='round'
    arc(rr,start,start+span,p.track,p.base)
    const grad=ctx.createConicGradient(start,0,0)
    grad.addColorStop(0,p.tint);grad.addColorStop(Math.max(.001,f*span/tau),p.hot);grad.addColorStop(1,p.hot)
    arc(rr,start,end,p.track,grad)
    if(p.needle){
      ctx.save();ctx.rotate(end)
      glow(ctx,rr,0,42,p.hot,.57)
      ctx.fillStyle=p.hot;ctx.beginPath()
      ctx.moveTo(rr-16,0);ctx.lineTo(rr-43,-9);ctx.lineTo(rr-43,9);ctx.fill()
      ctx.beginPath();ctx.arc(rr,0,p.track*.55+3,0,tau);ctx.fillStyle=p.color;ctx.fill()
      ctx.restore()
    }
    ctx.textAlign='center'
    const value=String(Math.round(f*100))
    const suffix=fit(ctx,p.suffix,p.font,p.size*.42,600,67)
    ctx.fillStyle=p.color
    const digits=fit(ctx,value,p.font,p.size,700,234-suffix.width)
    ctx.fillText(value,-suffix.width*.5-5,digits.baseline-15)
    fit(ctx,p.suffix,p.font,p.size*.42,600,67)
    ctx.fillStyle=p.hot;ctx.fillText(p.suffix,digits.width*.5+5,suffix.baseline-15)
    const title=fit(ctx,p.text,p.font,25,600,201)
    ctx.fillStyle=p.color;ctx.fillText(p.text,0,81+title.baseline)
    ctx.fillStyle=p.hot
    for(let i=0;i<3;i++)ctx.fillRect((i-1)*18-5,119,10,3)
  }}
}
