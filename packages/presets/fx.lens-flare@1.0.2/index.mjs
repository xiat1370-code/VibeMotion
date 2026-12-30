export default function lensFlare({tau,glow,seeded,color,gradient,blend,clamp}){
  return {draw({ctx,p,pointer,u,seed}){
    const x=pointer.x*p.range*4.55,y=pointer.y*p.range*2.56
    const angle=p.twist*tau/360
    const power=p.gain*.01*(1.12-.35*Math.hypot(x/500,y/350))
    const rng=seeded(p.seed^seed)
    const n=Math.round(p.blades)
    ctx.save()
    for(let k=0;k<Math.round(p.ghosts);k++){
      const s=1.72*(k+.8)/p.ghosts-.50
      const r=p.halo*(.12+.8*rng()**2)
      const hue=blend(p.echo,p.hue,rng()*.8)
      const dx=-x*s,dy=-y*s
      ctx.beginPath()
      for(let j=0;j<n;j++){
        const a=j*tau/n+angle+.18*Math.sin(u*tau)
        ctx.lineTo(dx+r*Math.cos(a),dy+r*Math.sin(a))
      }
      ctx.closePath()
      ctx.strokeStyle=color(hue,.23*power);ctx.lineWidth=1.7;ctx.stroke()
      const g=ctx.createRadialGradient(dx,dy,0,dx,dy,r)
      g.addColorStop(0,color(hue,.06*power));g.addColorStop(.66,color(hue,.12*power))
      g.addColorStop(1,color(hue,.32*power));ctx.fillStyle=g;ctx.fill()
      glow(ctx,dx,dy,r*1.45,hue,.17*power)
    }
    ctx.restore()
    ctx.translate(x,y);ctx.rotate(angle)
    glow(ctx,0,0,p.halo*1.95,p.hue,.49*power)
    glow(ctx,0,0,p.halo*.95,p.hot,.82*power)
    const w=p.streak
    for(const [scale,h,alpha,hue] of [[1.3,.14,.6,p.hue],[1,.034,.95,p.hue],[.82,.009,1,p.hot]]){
      ctx.save();ctx.scale(scale,h)
      glow(ctx,0,0,w,hue,alpha*power);ctx.restore()
    }
    for(let i=0;i<12;i++){
      const h=(rng()-.5)*29
      const d=w*(.55+rng()*.6)
      const q=.5+.45*Math.sin(tau*u*2+i)
      ctx.fillStyle=gradient(ctx,-d,0,d,0,[[0,color(p.hue,0)],[.5,color(p.hue,q*power)],[1,color(p.hue,0)]])
      ctx.fillRect(-d,h,d*2,1.8)
    }
    for(let i=0;i<n*2;i++){
      ctx.save();ctx.rotate(i*Math.PI/n+u*tau)
      const l=p.halo*(i%2===0?.93:.54)
      ctx.fillStyle=gradient(ctx,0,0,l,0,[[0,color(p.hot,.84*power)],[1,color(p.hot,0)]])
      ctx.beginPath();ctx.moveTo(0,-3);ctx.lineTo(l,0);ctx.lineTo(0,3);ctx.fill()
      ctx.restore()
    }
    glow(ctx,0,0,p.halo*.51,p.hot,power)
    const t=clamp(power*1.3)
    ctx.fillStyle=color(p.hot,t);ctx.beginPath();ctx.ellipse(0,0,22*t+3,9*t+2,0,0,tau);ctx.fill()
    ctx.fillStyle='#FFFFFF';ctx.beginPath();ctx.ellipse(0,0,12*t,6*t,0,0,tau);ctx.fill()
  }}
}
