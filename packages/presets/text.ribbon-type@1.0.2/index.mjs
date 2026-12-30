// Two depth passes keep the near strip in front of all far-side letters.
export default function ribbon({chars,face,blend,tau}){
  return {draw({ctx,p,u}){
    const phase=(p.reverse?-1:1)*tau*u
    const point=a=>[p.radius*Math.sin(a),136*Math.cos(a)+p.wave*Math.sin(2*a-phase)]
    const height=p.height/2
    const word=chars(p.text+'  ')
    ctx.font=face(p.font,p.size,p.weight)
    const advances=word.map(g=>ctx.measureText(g).width+1)
    const circumference=tau*p.radius
    const scale=Math.min(1,height*1.66/p.size,circumference/(p.copies*advances.reduce((a,b)=>a+b,0)))
    const extra=(circumference/p.copies-advances.reduce((a,b)=>a+b,0)*scale)/word.length
    ctx.rotate(p.slope*tau/360)
    const fit=Math.min(1,318/(136+height+p.wave+p.radius*Math.abs(Math.sin(p.slope*tau/360))*.75))
    ctx.scale(fit,fit)
    ctx.textAlign='center'
    const m=ctx.measureText(p.text)
    const base=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5
    for(const rear of [true,false]){
      const start=rear?Math.PI/2:-Math.PI/2
      ctx.beginPath()
      for(let k=0;k<=152;k++){
        const [x,y]=point(start+Math.PI*k/152)
        ctx.lineTo(x,y-height)
      }
      for(let k=152;k>=0;k--){
        const [x,y]=point(start+Math.PI*k/152)
        ctx.lineTo(x,y+height)
      }
      ctx.closePath()
      const matte=rear?p.back:p.band
      const shade=ctx.createLinearGradient(-p.radius,0,p.radius,0)
      for(const [k,t] of [[0,.51],[.12,.17],[.42,0],[.81,.06],[1,.43]])
        shade.addColorStop(k,blend(matte,'#120729',t))
      ctx.fillStyle=shade;ctx.fill()
      ctx.lineWidth=2.5;ctx.strokeStyle=p.edge;ctx.stroke()
      ctx.save();ctx.clip()
      let s=0
      for(let k=0;k<p.copies;k++){
        for(let i=0;i<word.length;i++){
          const advance=advances[i]*scale+extra
          const a=(s+advance/2)/p.radius+phase
          s+=advance
          const dx=Math.cos(a)
          if((dx<0)!==rear||Math.abs(dx)<.025)continue
          const [x,y]=point(a)
          const dy=(-136*Math.sin(a)+2*p.wave*Math.cos(2*a-phase))/p.radius
          ctx.save()
          ctx.transform(dx*scale,dy*scale,0,scale,x,y)
          ctx.fillStyle=rear?blend(p.color,p.back,.33):p.color
          ctx.fillText(word[i],0,base)
          ctx.restore()
        }
      }
      ctx.restore()
    }
  }}
}
