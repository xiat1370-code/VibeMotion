export default function daySwitch({smooth,blend,gradient,seeded,color,tau}){
  return {draw({ctx,p,u,seed,pointer}){
    const press=pointer.press
    let f=pointer.live||pointer.scripted?smooth(-.46,.46,pointer.x):smooth(.1,.41,u)-smooth(.65,.96,u)
    if(p.reverse)f=1-f
    const r=p.height/2,w=p.width,x=(2*f-1)*(w/2-r)
    const rng=seeded(p.seed^seed)
    const sky=blend(p.day,p.night,f)
    function circle(x,y,r,fill){
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill()
    }
    ctx.beginPath();ctx.roundRect(-w/2,-r,w,2*r,r)
    ctx.fillStyle=gradient(ctx,0,-r,0,r,[[0,sky],[1,blend('#ECFAFF','#6858C7',f)]]);ctx.fill()
    ctx.strokeStyle=color('#FFFFFF',.36);ctx.lineWidth=5;ctx.stroke();ctx.clip()
    for(let k=4;k>0;k--)circle(x,0,r*(1+.26*k),color('#FFFFFF',.066))
    for(let i=0;i<Math.round(p.stars);i++){
      const sx=(rng()-.5)*w,sy=(rng()-.5)*r*1.55
      const a=f*(.58+.38*Math.cos(u*tau*2+i*4))
      const v=1+rng()*3
      circle(sx,sy,v,color('#FFFFFF',a))
      if(i%6===0){
        ctx.fillStyle=color('#FFFFFF',a)
        ctx.fillRect(sx-.9,sy-v*2.2,1.8,v*4.4)
        ctx.fillRect(sx-v*2.2,sy-.9,v*4.4,1.8)
      }
    }
    if(p.clouds)for(let k=0;k<3;k++){
      const cx=w*(k*.24-.16)-f*(43+15*k)+19*Math.sin(u*tau)
      const y=r*(k===1?-.46:-.18)
      const cloud=color('#FFFFFF',.9*(1-f))
      for(let j=0;j<3;j++)circle(cx+25*j,y+12*Math.abs(1-j),j===1?31:21,cloud)
    }
    for(let k=0;k<3;k++){
      ctx.beginPath();ctx.moveTo(-w/2,r)
      for(let i=0;i<=52;i++){
        const ax=i/52,angle=ax*10+2.1*k+f*p.depth*.009*(1+k)
        ctx.lineTo(w*(ax-.5),r*(.24+k*.215+.21*Math.sin(angle)+.093*Math.cos(angle*1.93)))
      }
      ctx.lineTo(w/2,r);ctx.closePath()
      ctx.fillStyle=blend(p.ridge,k===0?'#FFFFFF':'#040A3B',k===0?.28:.12*k+.38*f);ctx.fill()
    }
    ctx.translate(x,0);ctx.scale(1-.04*press,1-.04*press)
    const R=r*.83
    circle(0,5,R+4,color('#0C1848',.17))
    const base=blend(p.sun,p.moon,f)
    circle(0,0,R,gradient(ctx,-R,-R,R,R,[[0,blend(base,'#FFFFFF',.65)],[.58,base],[1,blend(base,p.ridge,.17)]]))
    ctx.strokeStyle=color('#FFFFFF',.67);ctx.lineWidth=3;ctx.stroke()
    ctx.save();ctx.clip()
    circle(R*(2.35-1.96*f),-R*.34,R*.89,color(p.night,.86*f))
    for(const [a,b,c] of [[-.72,.08,.09],[-.42,.5,.14],[-.56,-.45,.11],[.12,.71,.064]])
      circle(a*R,b*R,c*R,color(p.ridge,.22*f))
    ctx.restore()
  }}
}
