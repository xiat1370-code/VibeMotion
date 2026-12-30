export default function markerSwipe({fit,seeded,ease,clamp,tau,smooth}){
  return {draw({ctx,p,u,seed}){
    const g=seeded(seed^p.seed),sign=p.reverse?-1:1
    const a=p.angle*tau/360
    ctx.rotate(a)
    const box=fit(ctx,p.text,p.font,p.size,p.weight,904)
    const half=box.width/2+box.size*.19,h=box.size*p.thickness/200
    const scale=Math.min(1,309/(Math.abs(half*Math.sin(a))+h+box.size*.45))
    ctx.scale(scale,scale)
    const f=ease(p.easing,u/.47),edge=-half-50+(half*2+100)*f
    ctx.save()
    ctx.scale(sign,1)
    ctx.beginPath();ctx.rect(-half-52,-h-55,edge+half+52,h*2+110);ctx.clip()
    ctx.fillStyle=p.paper
    const rough=p.sketch*.26
    for(let i=0;i<63;i++){
      const y=(2*i/62-1)*h
      const x0=-half+g()*rough-y*.094,x1=half+g()*rough-y*.094
      ctx.save()
      ctx.globalAlpha*=.75+.25*g()
      ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y-3)
      ctx.lineTo(x1-3,y+h*.048);ctx.lineTo(x0,y+h*.054);ctx.fill()
      ctx.restore()
    }
    ctx.scale(sign,1)
    ctx.textAlign='center';ctx.fillStyle=p.ink
    ctx.fillText(p.text,0,box.baseline)
    ctx.restore()
    ctx.scale(sign,1)
    ctx.lineCap='round'
    for(let s=0;s<2;s++){
      const t=clamp((u-.35-.1*s)/.235)
      if(t<=0)continue
      ctx.beginPath()
      for(let i=0;i<=50;i++){
        const k=t*i/50
        const x=(k*2-1)*half*(s?.77:.99)
        ctx.lineTo(x,h+box.size*(.16+.088*s+.043*Math.sin(4.52*k+2.1*s)-.074*k))
      }
      ctx.strokeStyle=p.stroke;ctx.lineWidth=box.size*(s?.026:.064);ctx.stroke()
    }
    if(!p.bursts)return
    ctx.translate(half+22,-h+8)
    for(let i=0;i<3;i++){
      const t=smooth(.43+.047*i,.66+.047*i,u)
      if(!t)continue
      ctx.save();ctx.rotate(-1.25+.59*i)
      ctx.strokeStyle=p.stroke;ctx.lineWidth=box.size*.053;ctx.beginPath()
      ctx.moveTo(16,0);ctx.lineTo(16+t*box.size*(i===1?.32:.21),0);ctx.stroke();ctx.restore()
    }
  }}
}
