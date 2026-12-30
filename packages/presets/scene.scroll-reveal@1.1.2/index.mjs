// All artwork is drawn from vectors and noise profiles. Scroll (manual or
// sampled offline) is the only input to the page-turn and parallax mapping.
export default function panorama({ease,clamp,seeded,blend,color,gradient,face,fit,tau}) {
  function drawChapter(ctx,p,id,word,scroll,parallax,seed) {
    const rand=seeded(seed+id*587)
    const day=[p.color,p.accent,p.evening][id]
    const ink=blend(day,'#050716',.82)
    const paper=blend(day,'#FFF6DC',.91)
    const drift=parallax*(scroll-id*.37)
    const horizon=89-id*16+p.horizon
    const sky=gradient(ctx,0,-320,0,horizon,[[0,blend(day,ink,.23+id*.26)],[.60,day],[1,paper]])
    ctx.fillStyle=sky;ctx.fillRect(-586,-310,1172,620)
    if(p.stars&&id===2)for(let i=0;i<130;i++) {
      const x=rand()*1220-610-drift*.28,y=rand()*290-300
      ctx.fillStyle=color(paper,rand()*.69);ctx.beginPath();ctx.arc(x,y,rand()*1.7,0,tau);ctx.fill()
    }
    const sunX=228-drift*.39,sunY=-78+drift*.19
    ctx.fillStyle=paper
    ctx.beginPath();ctx.arc(sunX,sunY,(109-id*9)*p.sun*.01,0,tau);ctx.fill()
    if(id===2) {
      ctx.save();ctx.beginPath();ctx.arc(sunX,sunY,.91*p.sun,0,tau);ctx.clip()
      ctx.fillStyle=sky;ctx.beginPath();ctx.arc(sunX-.41*p.sun,sunY-.37*p.sun,p.sun,0,tau);ctx.fill();ctx.restore()
    }
    for(let k=0;k<4;k++) {
      const angle=rand()*tau
      ctx.fillStyle=blend(day,ink,.15+k*.215)
      ctx.beginPath();ctx.moveTo(-590,horizon+4)
      for(let x=-590;x<=594;x+=4) {
        const x0=x+drift*(.28+k*.47)
        const crest=(Math.sin(x0*.006+angle)*55+Math.sin(x0*.018+angle*2)*15+Math.sin(x0*.05+angle*4)*5)
        const y=horizon-83+23*k+crest*(1.3-k*.18)*p.relief*.01+39*Math.sin(x0*.004+id)+rand()*4
        ctx.lineTo(x,Math.min(horizon+2,y))
      }
      ctx.lineTo(590,horizon+4);ctx.fill()
    }
    ctx.fillStyle=gradient(ctx,0,horizon,0,310,[[0,blend(day,paper,.38)],[.17,day],[1,ink]])
    ctx.fillRect(-590,horizon,1180,310)
    for(let i=0;i<250;i++) {
      const z=rand(),x=(rand()-.5)*1700-drift*z,y=horizon+z*231
      ctx.fillStyle=color(ink,.11+.32*rand())
      ctx.fillRect(x,y,12+rand()*92,1+z*2)
    }
    for(let j=0;j<58;j++){
      const yy=rand()**1.4
      const x=sunX+(rand()-.5)*(44+yy*145)
      ctx.fillStyle=color(paper,(1-yy)*.8)
      ctx.fillRect(x,horizon+yy*228,15+rand()*69,1+rand()*4)
    }
    ctx.fillStyle=paper;ctx.textAlign='left'
    ctx.font=face('space',19,600)
    ctx.fillText(p.chapter+'   /   0'+(id+1),-519,-226,564)
    const label=fit(ctx,word,p.font,p.size,p.weight,568)
    ctx.fillText(word,Math.max(-542,-527-drift*.25),-113+label.baseline)
    ctx.fillRect(-515,235,138,2)
    ctx.fillRect(-515,231,clamp(scroll)*138,5)
    ctx.fillStyle=ink;ctx.font=face('space',19,650);ctx.textAlign='right'
    ctx.fillText(p.labels.split('|')[id]||'',514,239,650)
  }
  return {draw({ctx,p,pointer,seed}) {
    const chapters=p.text.split('|'),s=clamp(pointer.scroll),d=s*3
    const current=Math.min(2,Math.floor(d)),f=d-current
    ctx.beginPath();ctx.roundRect(-574,-302,1148,604,p.rounded);ctx.clip()
    drawChapter(ctx,p,current,chapters[current]||chapters[0]||'01',s,p.parallax*2.9,seed)
    const segment=p.transition*.01
    if(f>1-segment&&current<2) {
      const v=clamp(ease(p.easing,(f-1+segment)/segment))
      ctx.beginPath();ctx.arc(292,232,1100*v,0,tau);ctx.clip()
      drawChapter(ctx,p,current+1,chapters[current+1]||chapters[0]||'02',s,p.parallax*2.9,seed)
    }
  }}
}

