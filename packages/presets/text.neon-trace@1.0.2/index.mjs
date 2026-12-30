export default function neonTrace({textLayout,color,ease,tau}){
  return {draw({ctx,p,u}){
    const layout=textLayout(ctx,p,{width:965,height:367,tracking:p.tube*2.8})
    const scale=layout.scale
    ctx.scale(scale,scale)
    if(p.italic)ctx.transform(1,0,-.19,1,0,0)
    ctx.lineJoin='round';ctx.lineCap='round'
    const k=ctx.getTransform()
    const pixels=Math.hypot(k.a,k.b)
    const pulse=1-p.intensity*.01*(.5+.5*Math.cos(tau*(3*u+.12*Math.sin(tau*2*u))))
    const m=layout.count,span=p.drawTime*.01
    for(const g of layout.glyphs){
      const start=span*p.offset*.01*g.index/Math.max(1,m-1)
      const f=ease(p.easing,(u-start)/Math.max(.03,span*(1-p.offset*.01)))
      ctx.save()
      ctx.strokeStyle=color(p.neon,.22);ctx.lineWidth=p.tube*1.6
      ctx.strokeText(g.char,g.x,g.y)
      if(f>0){
        if(f<.999){
          const period=p.size*1.18
          ctx.setLineDash([Math.max(.1,period*f),period*(1-f)])
          ctx.lineDashOffset=period*(1-f)*.4
        }
        ctx.globalAlpha*=pulse
        ctx.shadowColor=p.neon
        for(const [width,blur,a] of [[4.7,1,.58],[2.5,.44,.9],[1.2,.12,1]]){
          ctx.shadowBlur=p.bloom*pixels*blur
          ctx.lineWidth=p.tube*width
          ctx.strokeStyle=a===1?p.core:color(p.neon,a)
          ctx.strokeText(g.char,g.x,g.y)
        }
      }
      ctx.restore()
    }
  }}
}
