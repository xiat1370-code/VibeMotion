export default function flow({seeded,color,blend,mod,tau,glow}) {
  let cache
  function setup(p,seed){
    const rand=seeded(seed),particles=new Float32Array(p.density*7)
    for(let i=0;i<particles.length;i+=7) {
      const z=rand()
      particles.set([rand(),Math.floor(rand()*p.lines),z,rand()**2,
        (rand()+rand()+rand()-1.5),rand()*tau,rand()],i)
    }
    const palette=Array.from({length:36},(_,i)=>blend(p.accent,p.color,i/35))
    return {palette,particles,phase:Array.from({length:p.lines},()=>rand()*tau)}
  }
  return {dispose(){cache=null},draw({ctx,p,u,seed}){
    const key=[seed,p.color,p.accent,p.density,p.lines].join(',')
    if(cache?.key!==key)cache={key,...setup(p,seed)}
    const {palette,particles:data,phase}=cache
    const opacity=ctx.globalAlpha
    ctx.rotate(p.angle*Math.PI/180)
    const time=u*tau,amp=p.amplitude,jitter=p.noise*.01
    // Periodic Fourier noise. Particle wrap is outside the visible field,
    // and integer speed bands reconnect exactly at the loop boundary.
    function curve(x,k){
      const n=k/Math.max(1,p.lines-1)-.5
      const a=x*.0051*p.frequency*.01+k*.36-time
      return p.gravity*(1-(x/870)**2)+amp*(.82*Math.sin(a)+.38*Math.sin(x*.0083+phase[k]+2*time)+n*.45)+
        jitter*(37*Math.cos(x*.011+time*2+phase[k])+17*Math.sin(x*.025+time+k*.35))
    }
    if(p.bands)for(let k=0;k<p.lines;k++) {
      const tint=palette[Math.round(k/(p.lines||1)*35)]
      for(let band=0;band<11;band++){
        ctx.beginPath()
        for(let x=-830;x<=830;x+=6) {
          const offset=Math.sin(phase[k]+x*.008+time)*Math.cos(x*.004-time+k)*band*2.9
          ctx.lineTo(x,curve(x,k)+offset)
        }
        ctx.lineWidth=band===0?66:band===1?20:1
        ctx.strokeStyle=color(tint,band===0?.035:band===1?.06:.21)
        ctx.stroke()
      }
    }
    for(let i=0;i<data.length;i+=7) {
      const k=data[i+1],depth=data[i+2],radius=data[i+3],v=data[i+4],a=data[i+5],noise=data[i+6]
      const x=(mod(data[i]+u*(depth>.5?1+Math.floor((depth-.5)*1.99*p.drift):1))-.5)*1740
      const thickness=9+26*(1+Math.sin(x*.006+time+k))+(noise**4)*190
      const y=curve(x,k)+v*thickness*(.35+jitter)*p.spread*.01+14*jitter*Math.sin(a+time*2)
      const size=p.radius*(.4+1.82*radius)*(.72+depth*.61)
      const shade=palette[Math.floor((.5+.28*Math.sin(x*.004+time+k*.61)+.22*Math.cos(a))*35)]
      const blink=p.glitter?.58+.42*Math.cos(a+time*2):.84
      ctx.globalAlpha=opacity*Math.min(1,(.59+.93*depth)*(.28+.75*blink))
      if(p.glitter&&i%43===0&&size>1) {
        glow(ctx,x,y,7*size,shade,.78);ctx.fillStyle='#FFFFFF'
        ctx.globalAlpha=opacity
        ctx.beginPath();ctx.arc(x,y,Math.max(2.5,size*1.17),0,tau);ctx.fill()
      }else ctx.fillStyle=shade
      if(p.trail&&noise>.52) {
        const tail=p.trail*(.22+noise*.72)
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-tail,y-curve(x,k)+curve(x-tail,k))
        ctx.strokeStyle=shade;ctx.lineWidth=size*.51;ctx.stroke()
      }
      if(p.round){ctx.beginPath();ctx.arc(x,y,size*.61,0,tau);ctx.fill()}
      else ctx.fillRect(x,y,size,size)
    }
    ctx.globalAlpha=opacity
  }}
}

