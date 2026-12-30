export default function typeset({face,chars,clamp,ease,mod,mix,smooth}) {
  return {draw({ctx,p,u}) {
    const paragraphs=p.text.split('|').filter(s=>s.trim().length)
    if(!paragraphs.length)return
    const beat=u*p.beats*paragraphs.length
    const index=Math.floor(beat)%paragraphs.length
    const f=mod(beat)
    const line=paragraphs[index]
    const glyphs=chars(line)
    const enter=ease(p.easing,f/.42),leave=smooth(.74,1,f)
    const beatWave=.5-.5*Math.cos(f*2*Math.PI)
    const scale=1+.065*beatWave
    const w=Math.round(mix(p.weight,p.weightEnd,clamp(enter-beatWave*.06-leave*.6)))
    ctx.font=face(p.font,p.size,w)
    const advance=glyphs.map(s=>ctx.measureText(s).width)
    const tracking=p.tracking*(1.05-enter+.31*beatWave-.56*leave)
    const width=advance.reduce((a,b)=>a+b,0)+tracking*(glyphs.length-1)
    const fit=Math.min(1,1050/Math.max(width,1))*scale
    const m=ctx.measureText(line),base=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5
    const lineHeight=Math.min(238,Math.max(75,p.size*.8))
    ctx.save()
    ctx.beginPath();ctx.rect(-581,-300,1162,600);ctx.clip()
    if(p.layout==='slant') {ctx.transform(1,-.08,-.22,1,0,0)}
    ctx.scale(fit,fit)
    ctx.translate(0,(1-enter-leave)*.75*lineHeight)
    const opacity=ctx.globalAlpha
    function lineAt(row){
      const outline=row!==0
      ctx.fillStyle=p.color
      ctx.strokeStyle=p.accent;ctx.lineWidth=Math.max(1.1,p.size/120)
      let x=-width*.5+row*(1-beatWave)*50
      ctx.globalAlpha=opacity*(outline?.51:.99995)*smooth(0,.14,f)*(1-smooth(.84,1,f))
      for(let i=0;i<glyphs.length;i++) {
        const offset=i/glyphs.length
        const y=base+row*lineHeight*(.9+.29*enter)+
          lineHeight*(Math.pow(1-clamp(f/.45),2)*offset*.84-leave*(1-offset)*.55)
        if(outline)ctx.strokeText(glyphs[i],x,y)
        else ctx.fillText(glyphs[i],x,y)
        x+=advance[i]+tracking
      }
    }
    if(p.layout!=='plain'){lineAt(-1);lineAt(1)}
    lineAt(0)
    ctx.restore()
    if(p.rule) {
      const y=306
      const x=mix(-565,565,clamp(enter-leave))
      ctx.fillStyle=p.color
      ctx.fillRect(-565,-y,Math.max(1,x+565),3)
      ctx.fillRect(-x,y-3,Math.max(1,x+565),3)
      ctx.fillStyle=p.accent
      for(let i=0;i<paragraphs.length;i++) {
        const gap=Math.min(13,220/paragraphs.length)
        ctx.fillRect(-565+gap*i,y-4,gap*.54,i===index?14:5)
      }
    }
  }}
}

