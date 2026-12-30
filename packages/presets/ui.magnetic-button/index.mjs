export default function magnet({color,tau,clamp,fit}) {
  return {draw({ctx,p,pointer,t}) {
    const {x,y,press}=pointer
    const a=p.strength*.01,hover=1-clamp(Math.hypot(x,y)*.65)
    const tx=x*(94+hover*50)*a,ty=y*(60+hover*38)*a
    const w=p.width,h=160,r=p.roundness*.8
    const push=press*(.04+p.bounce*.0012)
    const pulse=.5+.5*Math.sin(t*3.2)
    if(p.outline) {
      for(let i=1;i<4;i++) {
        const margin=i*(17+8*pulse)+press*12
        ctx.save();ctx.translate(tx*(1-i*.19),ty*(1-i*.19))
        ctx.beginPath();ctx.roundRect(-w/2-margin,-h/2-margin,w+2*margin,h+2*margin,r+margin)
        ctx.strokeStyle=color(p.color,(4-i)*.085);ctx.lineWidth=1.8;ctx.stroke()
        ctx.restore()
      }
    }
    ctx.translate(tx,ty)
    ctx.rotate(x*.055*a)
    ctx.scale(1-push+.03*x*x*a,1-push*1.4+.04*y*y*a)
    ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,r)
    ctx.fillStyle=p.color;ctx.fill()
    const pad=22,buttonX=w/2-h/2
    ctx.fillStyle=p.accent;ctx.beginPath();ctx.arc(buttonX,0,h/2-pad,0,tau);ctx.fill()
    const label=fit(ctx,p.text,p.font,p.size,650,w-h-53)
    ctx.textAlign='center';ctx.fillText(p.text,-h/2+pad*.65,label.baseline)
    ctx.translate(buttonX+4*x,4*y)
    ctx.rotate(-.55+press*.55+x*.18)
    ctx.strokeStyle=p.color;ctx.lineWidth=6.4;ctx.lineCap='round';ctx.lineJoin='round'
    ctx.beginPath();ctx.moveTo(-22,0);ctx.lineTo(22,0);ctx.moveTo(3,-19);ctx.lineTo(22,0);ctx.lineTo(3,19);ctx.stroke()
  }}
}

