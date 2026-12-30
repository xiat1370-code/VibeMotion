export default function typeLoupe({fit,color,tau,gradient}){
  return {draw({ctx,p,pointer}){
    const x=pointer.x*398*p.reach*.01,y=pointer.y*133*p.reach*.01
    const r=p.radius
    function plate(inside){
      const ink=inside?p.tint:p.color
      ctx.fillStyle=inside?p.lens:p.panel;ctx.fillRect(-745,-419,1490,838)
      const d=p.grid
      ctx.beginPath()
      for(let i=0;i<670;i+=d)for(const side of [-1,1]){
        ctx.moveTo(side*i,-391);ctx.lineTo(side*i,391)
        ctx.moveTo(-666,side*i);ctx.lineTo(666,side*i)
      }
      ctx.strokeStyle=color(ink,inside?.16:.11);ctx.lineWidth=1;ctx.stroke()
      const box=fit(ctx,p.text,p.font,p.size,p.weight,866)
      ctx.textAlign='center';ctx.fillStyle=ink;ctx.fillText(p.text,0,box.baseline)
      if(p.marks)for(const j of [1,-1])for(const k of [1,-1]){
        ctx.fillRect(k*432-12,j*170-1.5,24,3);ctx.fillRect(k*432-1.5,j*170-12,3,24)
      }
    }
    ctx.save()
    ctx.beginPath();ctx.roundRect(-503,-231,1006,462,48);ctx.clip()
    plate(false)
    ctx.restore()
    ctx.beginPath();ctx.arc(x+6,y+13,r+6,0,tau);ctx.fillStyle=color('#061112',.37);ctx.fill()
    ctx.save()
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.clip()
    ctx.translate(x,y);ctx.scale(p.zoom,p.zoom);ctx.translate(-x,-y);plate(true)
    ctx.restore()
    ctx.translate(x,y)
    const chrome=gradient(ctx,-r,-r,r,r,[[0,'#FFFFFF'],[.21,'#ADC3C1'],[.55,'#37535B'],[.81,'#F2FAFD'],[1,'#94A8B2']])
    ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.strokeStyle=chrome;ctx.lineWidth=10;ctx.stroke()
    ctx.beginPath();ctx.arc(0,0,r-12,3.69,4.94)
    ctx.lineCap='round';ctx.lineWidth=6;ctx.strokeStyle=color('#FFFFFF',.67);ctx.stroke()
    if(p.marks)for(let k=0;k<4;k++){
      ctx.rotate(tau/4)
      ctx.fillStyle=p.tint;ctx.fillRect(r-25,-1.5,15,3)
      ctx.fillStyle=p.color;ctx.fillRect(r+12,-1.5,16,3)
    }
  }}
}
