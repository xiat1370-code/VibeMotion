export default function blooms({seeded,glow,gradient,mix,color,tau,mod,clamp,smooth,blend}){
  const centers=[[0,-55,1,0],[-316,32,.62,.14],[313,-74,.69,.051],[-177,-142,.51,.49],[222,83,.64,.64]]
  return {draw({ctx,p,u,seed}){
    const random=seeded(p.seed^seed),power=p.glow/100
    ctx.lineCap='round'
    for(let j=0;j<Math.round(p.shells);j++){
      const [cx,cy,k,offset]=centers[j],age=mod(u-offset)
      const tone=j%2?p.satellite:p.tone
      const intensity=1-smooth(.37,.93,age)
      const flash=Math.exp(-age*14)
      ctx.save();ctx.translate(cx,cy);ctx.scale(k,k)
      glow(ctx,0,0,190,tone,flash*.9*power)
      glow(ctx,0,0,88,p.tip,flash*1.5*power)
      const rays=Math.round(p.rays)
      for(let i=0;i<rays;i++){
        const a=(i+random()*.84)/rays*tau
        const r=p.reach*(.49+random()*.55),speed=3.1+random()*3
        const turn=(random()-.5)*.45
        const drift=random()*.07
        const flick=.48+random()*.51,phase=random()*tau
        const wide=.52+random()*.88
        const t=clamp(age-drift)
        const w=1-p.twinkle*.0075*(.5+.5*Math.cos(t*41+phase))
        const alpha=intensity*w*(1-smooth(flick*.7,flick,t))
        if(t<=0||alpha<=.014)continue
        const point=time=>{
          const d=r*(1-Math.exp(-time*speed))
          return [d*Math.sin(a+time*turn),d*Math.cos(a+time*turn)+time*time*p.gravity*2.6]
        }
        const tail=clamp(t-.0026*p.spread)
        const A=point(tail),B=point(t),M=point((tail+t)/2)
        const fade=(1-smooth(287,350,Math.abs(cy+B[1]*k)))*(1-smooth(524,621,Math.abs(cx+B[0]*k)))
        const light=clamp(alpha*1.34)*fade
        if(light<.01)continue
        const paint=blend(tone,p.tip,Math.max(0,1.13-age*1.66)*.4)
        ctx.lineWidth=3.55*wide
        ctx.strokeStyle=gradient(ctx,...A,...B,[[0,color(tone,0)],[.54,color(tone,light*.52)],[1,color(paint,light)]])
        ctx.beginPath();ctx.moveTo(...A)
        ctx.quadraticCurveTo(2*M[0]-.5*(A[0]+B[0]),2*M[1]-.5*(A[1]+B[1]),...B)
        ctx.stroke()
        glow(ctx,...B,18*wide,tone,light*power*.94)
        ctx.fillStyle=color(p.tip,i%7===0&&light>.43?1:light)
        ctx.beginPath();ctx.arc(...B,2.28*wide,0,tau);ctx.fill()
        if(i%3===0)for(let a=1;a<5;a++){
          const s=mix(t,tail,a/5),pos=point(s)
          ctx.fillStyle=color(p.tip,light*(1-a*.17))
          ctx.fillRect(pos[0]-1,pos[1]+a*2,2.5,2.5)
        }
      }
      ctx.restore()
    }
  }}
}
