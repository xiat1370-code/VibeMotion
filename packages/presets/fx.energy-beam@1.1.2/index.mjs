export default function beam({seeded,tau,clamp,ease,mod,gradient,color,glow}) {
  return {draw({ctx,p,u,seed}) {
    const rand=seeded(seed)
    const turn=u*tau
    const light=p.glow*.01
    ctx.rotate(p.angle*Math.PI/180)
    ctx.lineCap='round'
    const spine=x=>p.curve*(.53*Math.sin(x*.0068*p.twist*.01-turn)+.21*Math.cos(x*.012+turn*2))
    const grad=(tint,a)=>gradient(ctx,-690,0,690,0,[
      [0,color(tint,0)],[.19,color(tint,a*.69)],[.5,color(tint,a)],[.85,color(tint,a*.78)],[1,color(tint,0)]])
    function strand(width,fill,offset=0,phase=0) {
      ctx.beginPath()
      for(let x=-690;x<=690;x+=4) {
        const y=spine(x)+offset*Math.sin(x*.008+phase+turn)*Math.cos(x*.0036+phase)
        if(x===-690)ctx.moveTo(x,y);else ctx.lineTo(x,y)
      }
      ctx.lineWidth=width;ctx.strokeStyle=fill;ctx.stroke()
    }
    for(let i=36;i>=1;i--)strand(p.width+.175*i*i*p.halo*.01,grad(p.color,light*(.004+.134/(i+1))))
    const filament=grad(p.color,.63)
    for(let i=0;i<p.strands;i++) {
      const q=rand()
      strand(.48+rand()*1.1,i%4?filament:grad(p.accent,.46),(12+q*q*128)*p.scatter*.01,rand()*tau)
    }
    strand(p.width*2.5,grad(p.color,.7))
    strand(p.width,grad(p.accent,1))
    const a=ctx.globalAlpha
    for(let n=0;n<p.pulse;n++) {
      const progress=mod((p.reverse?-u:u)+n/p.pulse)
      const x=(clamp(ease(p.easing,progress))-.5)*1380,y=spine(x)
      ctx.globalAlpha=a*Math.max(0,Math.sin(progress*Math.PI))**.32
      glow(ctx,x,y,2*p.pulseSize,p.color,light*.68)
      glow(ctx,x,y,.62*p.pulseSize,p.accent,light)
      ctx.save()
      ctx.translate(x,y);ctx.rotate(Math.atan2(spine(x+1)-y,1))
      ctx.scale(p.pulseSize*.01,p.pulseSize*.0012);glow(ctx,0,0,168,p.accent,light);ctx.restore()
      ctx.fillStyle='#FFFFFF';ctx.beginPath();ctx.arc(x,y,Math.max(2,p.width*.72),0,tau);ctx.fill()
    }
    ctx.globalAlpha=a
    if(p.sparks)for(let i=0;i<p.sparkCount;i++) {
      const age=mod(rand()+u),x=(rand()-.5)*1250+80*age
      const y=spine(x)+(rand()-.5)*age*324
      const s=.56+rand()*1.4
      ctx.globalAlpha=a*Math.sin(age*Math.PI)**2
      ctx.fillStyle=i%4?p.color:p.accent;ctx.fillRect(x,y,s*(1+rand()*3),s)
    }
    ctx.globalAlpha=a
  }}
}

