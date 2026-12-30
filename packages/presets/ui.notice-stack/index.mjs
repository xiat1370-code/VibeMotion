export default function noticeStack({fit,tau,blend,color,clamp,smooth}){
  return {draw({ctx,p,pointer}){
    const labels=[[p.first,p.firstNote],[p.second,p.secondNote],[p.third,p.thirdNote]]
    const index=clamp(pointer.scroll)*2
    // Settle gently as the first message comes into view.
    ctx.translate(0,18*(1-smooth(0,.024,pointer.scroll)))
    const phase=Math.floor(index)+smooth(.15,.85,index%1)
    const w=p.width,h=203,side=p.side==='left'?-1:1
    const shapes=[
      [[-20,0],[-5,15],[23,-16]],
      [[-22,-16],[22,-16],[22,12],[0,12],[-12,21],[-12,12],[-22,12],[-22,-16]],
      [[0,-23],[0,9],[-14,-4],[0,9],[14,-4],[0,9],[0,-23]]
    ]
    for(let i=2;i>=0;i--){
      const delta=i-phase,depth=Math.max(0,delta),leaving=clamp(-delta)
      if(leaving>=1)continue
      ctx.save()
      const scale=1-.094*depth
      ctx.translate(side*leaving*w*.85,(depth-1)*p.offset+leaving**2*96)
      ctx.rotate(side*leaving*p.angle*tau/360)
      ctx.scale(scale,scale);ctx.globalAlpha*=(1-smooth(.21,.88,leaving))
      const fill=blend(p.panel,p.color,depth*.17)
      ctx.fillStyle=fill
      ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,47);ctx.fill()
      ctx.lineWidth=2;ctx.strokeStyle=color('#FFFFFF',.53);ctx.stroke()
      ctx.globalAlpha*=1-smooth(.46,.99,depth)
      const tint=blend(p.tint,i===2?'#00D5B0':'#FF856A',i*.28)
      ctx.save();ctx.translate(-w/2+104,0)
      ctx.fillStyle=tint;ctx.beginPath();ctx.roundRect(-62,-62,124,124,36);ctx.fill()
      ctx.strokeStyle=p.panel;ctx.lineWidth=8;ctx.lineCap='round';ctx.lineJoin='round'
      if(i===0){ctx.beginPath();ctx.arc(0,0,40,0,tau);ctx.lineWidth=5;ctx.stroke()}
      ctx.beginPath()
      for(const q of shapes[i])ctx.lineTo(...q)
      ctx.stroke()
      if(i===2){ctx.beginPath();ctx.moveTo(-29,13);ctx.lineTo(-29,27);ctx.lineTo(29,27);ctx.lineTo(29,13);ctx.stroke()}
      ctx.restore()
      const x=-w/2+204
      for(let j=0;j<2;j++){
        const text=labels[i][j]
        const box=fit(ctx,text,p.font,j?p.size*.76:p.size,j?500:700,w-308)
        ctx.fillStyle=j?blend(p.color,p.panel,.24):p.color
        ctx.fillText(text,x,(j?33:-26)+box.baseline)
      }
      ctx.fillStyle=tint;ctx.beginPath();ctx.arc(w/2-65,-25,9,0,tau);ctx.fill()
      ctx.restore()
    }
  }}
}
