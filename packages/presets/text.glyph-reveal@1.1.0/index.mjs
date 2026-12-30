// Each glyph is laid out in the same measured block. The default never
// slices ink in flight. Optional mask mode only clips the moving edge.
export default function reveal({ease,clamp,textLayout,typeFill,paintGlyph}) {
  return {draw({ctx,p,u,duration}) {
    const box=textLayout(ctx,p,{width:1030,height:470})
    if(!box.count)return
    const dx=p.direction==='left'?-1:p.direction==='right'?1:0
    const dy=p.direction==='up'?-1:p.direction==='down'?1:0
    const gap=Math.min(.26/Math.max(1,box.count-1),p.stagger*.001/duration)
    ctx.scale(box.scale,box.scale)
    const ink=typeFill(ctx,p,box)
    const alpha=ctx.globalAlpha
    function imprint(g,lead,paint) {
      const a=clamp((u-gap*g.index+lead)/.255)
      const b=clamp((1-u-gap*(box.count-1-g.index)-lead)/.225)
      if(!a||!b)return
      const enter=ease(p.easing,a),depart=ease(p.easing,b)
      const offset=enter-depart
      const moving=a<1||b<1
      const pad=box.margin+1
      const extent=dx?g.right-g.left+2*pad:box.ascent+box.descent+2*pad
      const travel=p.mask?extent:Math.min(extent*.47,p.size*.29)*p.travel/100
      ctx.save()
      if(moving&&p.mask){
        ctx.beginPath()
        ctx.rect(g.x+g.left-pad,g.y-box.ascent-pad,
          g.right-g.left+pad*2,box.ascent+box.descent+pad*2)
        ctx.clip()
      }
      ctx.globalAlpha=alpha*(p.mask?1:clamp(Math.min(enter,depart)*1.45))
      ctx.translate(dx*offset*travel,dy*offset*travel)
      paintGlyph(ctx,p,g.char,g.x,g.y,paint)
      ctx.restore()
    }
    if(p.echo)for(const g of box.glyphs)imprint(g,.043,p.accent)
    for(const g of box.glyphs)imprint(g,0,ink)
  }}
}
