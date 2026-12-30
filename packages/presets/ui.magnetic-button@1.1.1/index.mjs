export default function magnet({color,tau,clamp,fit}) {
  return {draw({ctx,p,pointer,t,u,layer}) {
    const {x,y,press}=pointer
    const distance=Math.hypot(x,y)
    const hover=1-clamp(distance*.65*100/p.range)
    const age=Math.max(0,u-.43)
    const echo=!pointer.live&&layer.triggerCurve==='click'&&age>0&&age<.45?Math.sin(age*tau*5.4)*Math.exp(-age*(6+p.damping*.26))*(1-age/.45):0
    const a=p.strength*.01*(.62+.56*hover)
    const tx=x*(94+hover*50)*a,ty=y*(60+hover*38)*a
    const w=p.width,h=Math.min(p.height,p.width*.62),r=p.roundness*h*.005
    const push=press*(.04+p.bounce*.0012)-echo*p.bounce*.0022
    const pulse=.5+.5*Math.sin(t*3.2)*Math.exp(-p.damping*.008)
    if(p.outline) {
      for(let i=1;i<=p.rings;i++) {
        const margin=i*(p.gap+8*pulse)+press*12
        ctx.save();ctx.translate(tx*(1-i*.19),ty*(1-i*.19))
        ctx.beginPath();ctx.roundRect(-w/2-margin,-h/2-margin,w+2*margin,h+2*margin,r+margin)
        ctx.strokeStyle=color(p.color,(p.rings+1-i)*.255/p.rings);ctx.lineWidth=1.8;ctx.stroke()
        ctx.restore()
      }
    }
    ctx.translate(tx,ty)
    ctx.rotate(x*.055*a)
    ctx.scale(1-push+.03*x*x*a,1-push*1.4+.04*y*y*a)
    ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,r)
    ctx.fillStyle=p.color;ctx.fill()
    const pad=h*.1375,buttonX=w/2-h/2
    ctx.fillStyle=p.accent
    if(p.arrow){ctx.beginPath();ctx.arc(buttonX,0,h/2-pad,0,tau);ctx.fill()}
    const label=fit(ctx,p.text,p.font,Math.min(p.size,h*.65),p.weight,p.arrow?w-h-38:w-50)
    ctx.textAlign='center';ctx.fillText(p.text,p.arrow?-h/2+pad*.65:0,label.baseline)
    if(!p.arrow)return
    ctx.translate(buttonX+4*x,4*y)
    ctx.rotate(-.55+press*.55+x*.18);ctx.scale(h/160,h/160)
    ctx.strokeStyle=p.color;ctx.lineWidth=6.4;ctx.lineCap='round';ctx.lineJoin='round'
    ctx.beginPath();ctx.moveTo(-22,0);ctx.lineTo(22,0);ctx.moveTo(3,-19);ctx.lineTo(22,0);ctx.lineTo(3,19);ctx.stroke()
  }}
}

