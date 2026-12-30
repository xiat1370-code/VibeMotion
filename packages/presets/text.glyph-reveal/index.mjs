export default function reveal({ease,clamp,face,chars,fit}) {
  return {draw({ctx,p,u,duration}) {
    const letters=chars(p.text)
    const {size}=fit(ctx,p.text,p.font,p.size,p.weight,Math.max(260,1100-Math.max(0,p.tracking)*letters.length))
    ctx.font=face(p.font,size,p.weight)
    const spacing=Math.max(-size*.06,p.tracking)
    const widths=letters.map(ch=>ctx.measureText(ch).width)
    const total=widths.reduce((sum,v)=>sum+v,0)+spacing*(letters.length-1)
    const fontScale=Math.min(1,1120/Math.max(1,total))
    ctx.scale(fontScale,fontScale)
    const m=ctx.measureText(p.text)
    const baseline=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5
    let pen=-total/2
    const delay=Math.min(.33/Math.max(1,letters.length-1),p.stagger*.001/duration)
    const dx=p.direction==='left'?-1:p.direction==='right'?1:0
    const dy=p.direction==='up'?-1:p.direction==='down'?1:0
    const line=Math.min(size*1.06,540)
    for(let i=0;i<letters.length;i++) {
      const w=widths[i],pad=Math.max(1,size*.035)
      ctx.save()
      ctx.beginPath();ctx.rect(pen-pad,-line/2,w+pad*2,line);ctx.clip()
      function imprint(offset,tint) {
        const enter=ease(p.easing,clamp((u-delay*i-offset)/.31))
        const exit=1-ease(p.easing,clamp((1-u-delay*(letters.length-1-i)+offset)/.27))
        const d=enter+exit-1
        ctx.fillStyle=tint
        ctx.fillText(letters[i],pen+d*dx*(w+2*pad),baseline+d*dy*line)
      }
      if(p.echo)imprint(-.053,p.accent)
      imprint(0,p.color)
      ctx.restore()
      pen+=w+spacing
    }
  }}
}

