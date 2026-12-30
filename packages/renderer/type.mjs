// Layout in design units. Baselines use the actual participating glyph ink,
// including fallback fonts. A glyph's advance is not its visible bounding box.
import {chars,face,gradient} from './math.mjs'

export function textLayout(ctx,p,{text=p.text,width=1100,height=480,weight=p.weight,tracking=p.tracking}={}) {
  const size=p.size
  const font=face(p.font,size,weight||700)
  ctx.textAlign='left'
  ctx.textBaseline='alphabetic'
  ctx.font=font
  const lines=String(text).split('\n')
  let ascent=0,descent=0,index=0
  const rows=lines.map(line=>{
    let pen=0,min=0,max=0
    const glyphs=chars(line).map(char=>{
      const m=ctx.measureText(char)
      const left=-m.actualBoundingBoxLeft,right=m.actualBoundingBoxRight
      const top=-m.actualBoundingBoxAscent,bottom=m.actualBoundingBoxDescent
      ascent=Math.max(ascent,-top)
      descent=Math.max(descent,bottom)
      const g={char,index:index++,x:pen,left,right,top,bottom,advance:m.width}
      min=Math.min(min,pen+left)
      max=Math.max(max,pen+right,pen+m.width)
      pen+=m.width+Math.max(-.28*m.width,tracking||0)
      return g
    })
    return {width:max-min,min,glyphs}
  })
  const widest=Math.max(1,...rows.map(r=>r.width))
  const ink=Math.max(ascent+descent,size*.14)
  const pitch=Math.max(ink+size*.035,size*(p.leading||115)/100)
  const block=ink+(rows.length-1)*pitch
  const margin=2+(p.outline||0)+(p.glow||0)*1.35+(p.shadow||0)*1.9
  const scale=Math.min(1,width/(widest+margin*2),height/(block+margin*2))
  const span=Math.max(widest,width/scale-2*margin)
  rows.forEach((r,i)=>{
    const x=(p.align==='left'?-span/2:p.align==='right'?span/2-r.width:-r.width/2)-r.min
    const y=(ascent-descent)*.5+(i-(rows.length-1)*.5)*pitch
    for(const g of r.glyphs){g.x+=x;g.y=y}
  })
  return {font,rows,glyphs:rows.flatMap(r=>r.glyphs),count:index,scale,ascent,descent,block,pitch,margin,
    width:widest*scale,height:block*scale}
}

export function typeFill(ctx,p,layout) {
  if(!p.gradient)return p.color
  const half=layout.block*.5
  return gradient(ctx,0,-half,0,half,[[0,p.color],[1,p.endColor]])
}
export function paintGlyph(ctx,p,char,x,y,ink,maxWidth) {
  const args=maxWidth?[char,x,y,maxWidth]:[char,x,y]
  const z=ctx.getTransform()
  const k=Math.hypot(z.a,z.b)
  ctx.save()
  ctx.lineJoin='round'
  ctx.fillStyle=ink
  if(p.shadow>0) {
    ctx.shadowColor=p.shadowColor
    ctx.shadowOffsetY=p.shadow*k*.65
    ctx.shadowBlur=p.shadow*k
    ctx.fillText(...args)
    ctx.shadowOffsetY=0
    ctx.shadowBlur=0
    ctx.shadowColor='transparent'
  }
  if(p.outline>0) {
    ctx.lineWidth=p.outline*2
    ctx.strokeStyle=p.outlineColor
    ctx.strokeText(...args)
  }
  if(p.glow>0) {
    ctx.shadowColor=p.glowColor
    ctx.shadowBlur=p.glow*k
  }
  ctx.fillText(...args)
  ctx.restore()
}
