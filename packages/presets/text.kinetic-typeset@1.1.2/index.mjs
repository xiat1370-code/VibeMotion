export default function typeset({clamp,ease,mod,mix,smooth,textLayout,typeFill,paintGlyph}) {
  return {draw({ctx,p,u}) {
    const paragraphs=p.text.split('|').filter(s=>s.trim().length)
    if(!paragraphs.length)return
    const beat=u*p.beats*paragraphs.length
    const f=mod(beat),text=paragraphs[Math.floor(beat)%paragraphs.length]
    const enter=ease(p.easing,f/.42),leave=smooth(.74,1,f)
    const wave=.5-.5*Math.cos(f*2*Math.PI)
    const weight=Math.round(mix(p.weight,p.weightEnd,clamp(enter-wave*.06-leave*.6)))
    const tracking=p.tracking*(1.05-enter+.31*wave-.56*leave)
    const triple=p.layout!=='plain'
    const box=textLayout(ctx,p,{text,tracking,weight,width:p.layout==='slant'?880:1010,height:495})
    const pitch=box.block+p.size*.11+box.margin
    const scale=Math.min(box.scale,(p.layout==='slant'?435:530)/(box.block+box.margin*2+(triple?pitch*2:0)))*(1+.045*wave)
    ctx.save()
    if(p.layout==='slant')ctx.transform(1,-.08,-.18,1,0,0)
    ctx.scale(scale,scale)
    ctx.translate(0,(1-enter-leave)*pitch*.26)
    const alpha=ctx.globalAlpha*smooth(0,.14,f)*(1-smooth(.84,1,f))
    const ink=typeFill(ctx,p,box)
    function drawLine(row){
      ctx.strokeStyle=p.accent;ctx.lineWidth=Math.max(1.1,p.size/115)
      ctx.globalAlpha=alpha*(row?.62:1)
      for(const g of box.glyphs) {
        const offset=g.index/box.count
        const y=g.y+row*pitch*(.88+.12*enter)+p.size*(Math.pow(1-clamp(f/.45),2)*offset*.84-leave*(1-offset)*.55)
        if(row)ctx.strokeText(g.char,g.x+row*(1-wave)*40,y)
        else paintGlyph(ctx,p,g.char,g.x,y,ink)
      }
    }
    if(triple){drawLine(-1);drawLine(1)}
    drawLine(0)
    ctx.restore()
    if(p.rule) {
      const y=306,x=mix(-565,565,clamp(enter-leave))
      ctx.fillStyle=p.color
      ctx.fillRect(-565,-y,Math.max(1,x+565),3)
      ctx.fillRect(-x,y-3,Math.max(1,x+565),3)
      ctx.fillStyle=p.accent
      for(let i=0;i<paragraphs.length;i++) {
        const gap=Math.min(13,220/paragraphs.length)
        ctx.fillRect(-565+gap*i,y-4,gap*.54,i===Math.floor(beat)%paragraphs.length?14:5)
      }
    }
  }}
}
