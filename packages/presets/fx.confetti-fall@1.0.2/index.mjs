export default function confetti({seeded,tau,mod,smooth,blend,color}){
  return {draw({ctx,p,u,seed}){
    const rng=seeded(p.seed^seed),palette=[p.a,p.b,p.c,p.d]
    const phase=u*tau
    for(let i=0;i<Math.round(p.count);i++){
      const [depth,t,start,sway,twist,roll,kind,hue,pitch,bias]=Array.from({length:10},()=>rng())
      const z=mod(t+(p.reverse?-u:u)*(depth>.8?2:1))
      const a=phase+twist*tau
      const x=(start-.5)*1140+Math.sin(a+Math.sin(phase*2)*.5)*(23+38*sway)+p.wind*(z-.5)
      const y=(z-.5)*914
      const opacity=(1-smooth(498,613,Math.abs(x)))*(1-smooth(266,370,Math.abs(y)))
      if(opacity<.01)continue
      const c=palette[Math.floor(hue*palette.length)],w=p.size*(.63+.86*depth)
      const turn=roll*tau+(i%2?-1:1)*Math.round(p.spin)*phase
      ctx.save();ctx.translate(x,y);ctx.globalAlpha*=opacity
      if(kind*100<p.ribbons){
        ctx.rotate((bias-.5)*1.15+.24*Math.cos(a))
        const h=w*(4.4+3.6*pitch)
        const node=t=>{
          const angle=t*5.1*p.curl*.01+turn
          const dx=w*Math.sin(angle)*1.23
          return [dx,t*h,Math.max(.8,Math.abs(Math.cos(angle))*.43*w),Math.sin(angle)]
        }
        let last=node(-.5)
        for(let j=1;j<=19;j++){
          const next=node(j/19-.5)
          ctx.fillStyle=blend(c,next[3]>0?'#FFF9DF':'#391243',Math.abs(next[3])*.44)
          ctx.beginPath();ctx.moveTo(last[0]-last[2],last[1]-.5)
          ctx.lineTo(last[0]+last[2],last[1]-.5);ctx.lineTo(next[0]+next[2],next[1])
          ctx.lineTo(next[0]-next[2],next[1]);ctx.closePath();ctx.fill()
          last=next
        }
      }else{
        ctx.rotate(bias*tau+phase*(i%2?1:-1))
        ctx.scale(.17+.83*Math.abs(Math.sin(turn)),1)
        const light=Math.cos(turn)
        ctx.fillStyle=blend(c,light>0?'#FFFFFF':'#241438',Math.abs(light)*.47)
        ctx.beginPath();ctx.roundRect(-.5*w,-.96*w,w,w*1.92,w*.09);ctx.fill()
        ctx.fillStyle=color('#FFFFFF',.25);ctx.fillRect(-w*.46,-.89*w,w*.1,w*1.72)
      }
      ctx.restore()
    }
  }}
}
