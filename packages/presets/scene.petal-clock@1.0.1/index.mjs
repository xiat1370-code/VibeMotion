export default function petals({fit,gradient,color,blend,tau}){
  return {draw({ctx,p,u,duration}){
    const time=p.hour*3600+p.minute*60+p.second+u*duration*p.rate
    const phase=tau*u
    const layers=Math.round(p.leaves)
    function arc(r,fill){
      ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.fillStyle=fill;ctx.fill()
    }
    for(const near of [false,true]){
      const count=near?Math.round(layers*.67):layers
      const ink=near?p.middle:p.petal
      for(let j=0;j<count;j++){
        ctx.save()
        const t=tau*j/count
        const wave=Math.cos(t*(near?5:3)-2*phase)
        ctx.rotate(t+phase*Math.round(p.turns)*(near?-1:1))
        const len=p.length*(near?.58:.98)*(1+.0022*wave*p.motion)
        const w=Math.min(67,638/count)
        ctx.translate(0,-143)
        ctx.rotate(.3+.0027*p.motion*Math.sin(phase+t*3))
        ctx.fillStyle=gradient(ctx,-w,0,w,-len,[[0,blend(p.face,ink,.21)],[.56,ink],[1,blend(ink,'#FFFFFF',.48)]])
        ctx.beginPath()
        ctx.moveTo(0,21);ctx.bezierCurveTo(-w*1.17,-.12*len,-w,-.78*len,0,-len)
        ctx.bezierCurveTo(w,-.86*len,w*1.04,-.08*len,0,21)
        ctx.fill()
        ctx.strokeStyle=color(p.face,.26);ctx.lineWidth=1.42;ctx.stroke()
        ctx.beginPath();ctx.moveTo(0,6);ctx.quadraticCurveTo(w*.36,-len*.53,0,-len*.94)
        ctx.strokeStyle=color(p.ink,.46);ctx.stroke()
        ctx.restore()
      }
    }
    arc(162,p.ink);arc(159,p.face)
    for(let i=0;i<60;i++){
      ctx.save();ctx.rotate(i*tau/60)
      const major=i%5===0
      ctx.fillStyle=major?p.ink:color(p.ink,.48)
      ctx.fillRect(major?-2:-1,-146,major?4:2,major?19:8)
      ctx.restore()
    }
    ctx.textAlign='center';ctx.fillStyle=p.ink
    const b=fit(ctx,p.text,p.font,20,600,125)
    ctx.fillText(p.text,0,-73+b.baseline)
    function hand(value,len,thick,tint,tail){
      ctx.save();ctx.rotate(value*tau)
      ctx.strokeStyle=tint;ctx.lineCap='round';ctx.lineWidth=thick
      ctx.beginPath();ctx.moveTo(0,tail);ctx.lineTo(0,-len);ctx.stroke();ctx.restore()
    }
    hand(time/43200,79,12,p.ink,9)
    hand(time/3600,112,7,p.ink,12)
    hand((p.stepped?Math.floor(time):time)/60,136,3,p.petal,24)
    arc(12,p.middle);arc(5,p.face)
  }}
}
