export default function hoverDock({fit,tau,clamp,blend,color,gradient}){
  const palettes={candy:['#398EFF','#9541FC','#FF8A29','#04ACA4','#F74E73'],sunset:['#F19122','#C93241','#8C3FB9','#DF50AA','#F05B2F'],ice:['#258DCE','#453ADC','#049DCE','#4585F4','#6F5DC1']}
  return {draw({ctx,p,pointer}){
    const focus=clamp(pointer.x*3.15+2,0,4),nearest=Math.round(focus)
    const weights=Array.from({length:5},(_,i)=>Math.exp(-(((i-focus)/(p.spread*.01))**2)))
    const widths=weights.map(v=>p.icon*(1+v*p.grow/100))
    const span=widths.reduce((a,b)=>a+b)+p.gap*4
    const scale=Math.min(1,1110/(span+69))
    ctx.scale(scale,scale);ctx.translate(0,67)
    const rect=(x,y,w,h,r,fill)=>{ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill()}
    rect(-span/2-36,-p.icon*.5-30,span+72,p.icon+67,60,gradient(ctx,0,-110,0,95,[[0,blend(p.panel,'#FFFFFF',.18)],[1,p.panel]]))
    ctx.strokeStyle=color('#FFFFFF',.3);ctx.lineWidth=2;ctx.stroke()
    const pigment=palettes[p.palette]
    let x=-span/2
    const labels=p.labels.split(/[/／]/)
    for(let i=0;i<5;i++){
      const v=weights[i],w=widths[i],cx=x+w/2,cy=-p.lift*v
      x+=w+p.gap
      const hue=pigment[i]
      ctx.save();ctx.translate(cx,cy)
      ctx.rotate((i-focus)*v*p.tilt*tau/180)
      ctx.scale(w/120,w/120)
      rect(-59,-51,118,119,31,color('#09081A',.31))
      rect(-60,-60,120,120,31,gradient(ctx,-40,-60,24,66,[[0,blend(hue,'#FFFFFF',.42)],[.58,hue],[1,blend(hue,'#160837',.24)]]))
      ctx.lineWidth=1.6;ctx.strokeStyle=color('#FFFFFF',.5);ctx.stroke()
      ctx.fillStyle=p.glyph;ctx.strokeStyle=p.glyph;ctx.lineWidth=7
      ctx.lineJoin='round';ctx.lineCap='round'
      if(i===0){
        rect(-39,-26,78,54,8,p.glyph)
        ctx.strokeStyle=hue;ctx.lineWidth=5
        ctx.beginPath();ctx.moveTo(-39,-20);ctx.lineTo(0,6);ctx.lineTo(39,-20);ctx.stroke()
        if(p.badge){ctx.beginPath();ctx.arc(46,-47,14,0,tau);ctx.fillStyle='#FF4256';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle=p.glyph;ctx.stroke()}
      }else if(i===1){
        for(let j=0;j<5;j++){
          const h=[25,55,78,41,22][j]
          rect(-37+j*16,-h/2,10,h,5,p.glyph)
        }
      }else if(i===2){
        rect(-40,-28,80,60,14,p.glyph);rect(-18,-37,36,20,8,p.glyph)
        ctx.beginPath();ctx.arc(0,2,17,0,tau);ctx.strokeStyle=hue;ctx.stroke()
        ctx.beginPath();ctx.arc(27,-15,4,0,tau);ctx.fillStyle=hue;ctx.fill()
      }else if(i===3){
        for(let j=0;j<7;j++){
          ctx.rotate(tau/7);ctx.beginPath();ctx.ellipse(0,-23,8,16,0,0,tau)
          ctx.fillStyle=color(p.glyph,.48+j*.08);ctx.fill()
        }
      }else{
        ctx.beginPath();ctx.moveTo(0,36)
        ctx.bezierCurveTo(-72,-6,-27,-57,0,-25)
        ctx.bezierCurveTo(27,-57,72,-6,0,36);ctx.fill()
      }
      ctx.restore()
      if(i===nearest&&labels[i]?.trim()){
        const t=labels[i].trim()
        const box=fit(ctx,t,p.font,p.size,600,142),width=box.width+50,h=box.size+29
        const y=cy-w/2-57
        rect(cx-width/2,y-h/2,width,h,h/2,p.panel)
        ctx.textAlign='center';ctx.fillStyle=p.glyph;ctx.fillText(t,cx,y+box.baseline)
      }
    }
  }}
}
