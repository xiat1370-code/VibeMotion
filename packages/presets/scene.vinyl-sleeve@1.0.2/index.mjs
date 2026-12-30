export default function vinyl({tau,blend,fit,color,smooth,gradient}){
  return {draw({ctx,p,u,pointer}){
    const progress=pointer.scroll
    const f=smooth(0,.26,progress)*(1-smooth(.78,1,progress))
    const pull=462*f*p.travel*.01
    const scale=p.cover/482
    ctx.scale(scale,scale)
    ctx.save()
    ctx.translate(pull*.5,-3)
    const disc=ctx.createRadialGradient(0,0,20,0,0,235)
    for(const [k,c] of [[0,p.disc],[.47,blend(p.disc,'#000000',.42)],[.98,p.disc],[1,'#020209']])disc.addColorStop(k,c)
    const circle=(r,fill)=>{ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fillStyle=fill;ctx.fill()}
    circle(236,disc)
    ctx.lineWidth=2;ctx.strokeStyle=color('#FFFFFF',.28);ctx.stroke()
    const gradientAngle=-1.23+.17*Math.sin(u*tau*2)
    const highlight=ctx.createConicGradient(gradientAngle,0,0)
    for(let k=0;k<2;k++)for(const [t,a] of [[0,0],[.17,.14],[.24,.39],[.27,.13],[.39,.02],[.81,0],[.97,.11],[1,0]])
      highlight.addColorStop((k+t)*.5,color('#D5DCFF',a*p.reflection*.01))
    circle(231,highlight)
    const rotation=u*tau*Math.round(p.turns)
    ctx.rotate(rotation)
    const grooves=Math.round(p.grooves)
    for(let i=0;i<grooves;i++){
      const r=88+138*i/grooves
      ctx.beginPath();ctx.arc(0,0,r,0,tau)
      ctx.lineWidth=i%14===0?2.4:1.1;ctx.strokeStyle=color(i%4===0?'#000000':'#E0E2FF',i%14===0?.42:.115);ctx.stroke()
    }
    for(let i=0;i<4;i++){
      ctx.beginPath();ctx.arc(0,0,96+i*32,i*2,i*2+1.4)
      ctx.lineWidth=2.1;ctx.strokeStyle=color('#F5F5FF',p.reflection*.002);ctx.stroke()
    }
    circle(82,p.tint);circle(72,p.paper)
    ctx.textAlign='center';ctx.fillStyle=p.ink
    fit(ctx,p.text,p.font,19,700,108);ctx.fillText(p.text,0,-24)
    fit(ctx,p.credit,p.font,11,600,108);ctx.fillText(p.credit,0,31)
    circle(9,p.ink);circle(3,p.paper)
    ctx.restore()
    ctx.translate(-pull*.5,0)
    ctx.rotate(-.062*f)
    ctx.fillStyle=p.paper;ctx.fillRect(-241,-241,482,482)
    ctx.fillStyle=p.tint;ctx.fillRect(-220,-220,440,316)
    ctx.save();ctx.beginPath();ctx.rect(-220,-220,440,316);ctx.clip()
    ctx.translate(24,-36)
    const rays=Math.round(p.fan)
    for(let i=0;i<rays;i++){
      const a=i/rays*Math.PI*1.3-.64
      ctx.beginPath();ctx.moveTo(0,0)
      ctx.arc(0,0,390,a,a+1.82/rays);ctx.fillStyle=p.shade;ctx.fill()
    }
    circle(118,p.paper)
    ctx.fillStyle=p.tint
    for(let i=0;i<8;i++)ctx.fillRect(-152,-32+20*i,288,4+1.1*i)
    ctx.restore()
    ctx.textAlign='left';ctx.fillStyle=p.ink
    const h=fit(ctx,p.text,p.font,Math.min(p.size,100),700,436)
    ctx.fillText(p.text,-219,146+h.baseline)
    ctx.fillRect(-220,193,440,2)
    fit(ctx,p.credit,p.font,17,600,361);ctx.fillText(p.credit,-219,222)
    for(let i=0;i<13;i++)ctx.fillRect(161+i*4.5,202,i%3?1.5:3.9,20)
    ctx.fillStyle=gradient(ctx,224,0,241,0,[[0,color(p.ink,0)],[.67,color(p.ink,.13)],[1,color('#FFFFFF',.41)]])
    ctx.fillRect(224,-241,17,482)
  }}
}
