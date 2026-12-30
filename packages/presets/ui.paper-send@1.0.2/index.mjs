export default function paperSend({fit,ease,blend,color,clamp,tau,smooth}){
  return {draw({ctx,p,u,pointer}){
    const progress=pointer.live||pointer.scripted?pointer.press*.83:clamp((u-.30)/(p.duration*.01))
    const flight=ease('sine',progress)
    const reset=pointer.live||pointer.scripted?0:smooth(.82,1,u)
    const fold=smooth(.15,.72,progress)*(1-reset)
    const w=p.width*(1-fold)+p.height*fold,h=p.height
    const d=1-pointer.press*.04
    const y0=67
    const buttonColor=blend(p.base,p.success,smooth(.3,.9,fold))
    ctx.save();ctx.translate(0,y0);ctx.scale(d,d)
    ctx.fillStyle=buttonColor
    ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,h/2);ctx.fill()
    ctx.strokeStyle=color('#FFFFFF',.33);ctx.lineWidth=2;ctx.stroke()
    ctx.save()
    const label=fit(ctx,p.text,p.font,Math.min(p.size,h*.61),650,p.width-h-55)
    ctx.globalAlpha*=1-smooth(.23,.49,fold);ctx.fillStyle=p.ink;ctx.textAlign='center'
    ctx.fillText(p.text,-h*.32,label.baseline+fold*40)
    ctx.restore()
    const tick=smooth(.39,.88,progress)*(1-reset)
    if(tick>0){
      ctx.beginPath();ctx.moveTo(-.21*h,0);ctx.lineTo(-.054*h,.156*h);ctx.lineTo(.216*h,-.15*h)
      ctx.lineWidth=.065*h;ctx.lineCap='round';ctx.lineJoin='round'
      ctx.setLineDash([.68*h,.68*h]);ctx.lineDashOffset=.68*h*(1-tick)
      ctx.strokeStyle=p.ink;ctx.stroke()
    }
    ctx.restore()
    const start=p.width/2-h*.64
    const path=t=>[start+(487-start)*t+66*Math.sin(t*tau),y0-p.arc*(.95*t+.29*Math.sin(t*Math.PI))]
    if(p.trail&&flight>.02){
      ctx.save()
      ctx.beginPath()
      for(let j=0;j<=65;j++)ctx.lineTo(...path(flight*j/65))
      ctx.setLineDash([10,13]);ctx.lineCap='round';ctx.lineWidth=4
      ctx.strokeStyle=color(p.ink,.86*(1-smooth(.6,1,progress)));ctx.stroke()
      ctx.restore()
    }
    const f=reset>0?0:flight
    const [x,y]=path(f)
    ctx.translate(x,y)
    const turn=Math.atan2(path(f+.001)[1]-y,path(f+.001)[0]-x)
    ctx.rotate(turn+p.swing*Math.sin(f*tau-1)*tau/360+pointer.x*.13)
    const scale=p.wing*.01*(reset>0?reset:1-smooth(.84,1,progress))
    if(scale<=0)return
    ctx.scale(scale,scale)
    function face(ink,points){
      ctx.beginPath();for(const pt of points)ctx.lineTo(...pt)
      ctx.closePath();ctx.fillStyle=ink;ctx.fill()
    }
    face(blend(p.base,p.ink,.51),[[-31,-7],[-29,35],[55,0]])
    face(p.ink,[[-13,11],[-51,42],[55,0],[-51,-42]])
    face(blend(p.base,p.ink,.61),[[-26,12],[-51,42],[55,0]])
  }}
}
