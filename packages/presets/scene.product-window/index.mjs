export default function productWindow({fit,tau,clamp,blend,color,glow,gradient,ease,smooth}){
  return {draw({ctx,p,u,pointer}){
    const numbers=p.values.trim().split(/[\s,，/]+/).filter(Boolean).map(Number).filter(Number.isFinite)
      .slice(0,24).map(n=>clamp(n,-999999,999999))
    if(!numbers.length)numbers.push(0)
    if(numbers.length===1)numbers.unshift(0)
    const low=Math.min(...numbers),high=Math.max(...numbers)
    const cycles=pointer.live||pointer.scripted
    const open=cycles?1:ease('out',u/.15)
    const progress=cycles?1:ease('sine',u*100/p.rise)
    const turn=p.angle*tau/360*(.61*Math.sin(u*tau)+.44*pointer.x)
    const w=p.width,h=463,l=-w/2,r=w/2
    function box(x,y,w,h,r,c,stroke){
      ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=c;ctx.fill()
      if(stroke){ctx.lineWidth=2;ctx.strokeStyle=stroke;ctx.stroke()}
    }
    function text(str,x,y,size,width,ink,weight=600,align='left'){
      ctx.textAlign=align
      const b=fit(ctx,str,p.font,size,weight,width)
      ctx.fillStyle=ink;ctx.fillText(str,x,y+b.baseline)
    }
    ctx.translate(0,42*(1-open));ctx.rotate(turn*.49)
    ctx.transform(1,-.13*turn,-turn*.48,1-.05*(1-open),0,0)
    glow(ctx,0,42,311,p.tint,.45)
    box(l+6,-h/2+12,w,h,33,blend(p.panel,p.tint,.36))
    box(l,-h/2,w,h,33,gradient(ctx,l,-230,r,225,[[0,blend(p.panel,p.tint,.2)],[.6,p.panel],[1,blend(p.panel,'#000000',.08)]]),color(p.color,.39))
    for(let i=0;i<3;i++){
      ctx.beginPath();ctx.arc(l+46+i*24,-192,6,0,tau)
      ctx.fillStyle=color(p.color,.44+.22*i);ctx.fill()
    }
    text(p.text,0,-193,22,w-368,p.color,600,'center')
    ctx.fillStyle=color(p.color,.13);ctx.fillRect(l,-156,w,1.5)
    const left=l+51,right=r-51,bottom=184,top=-23
    text(p.metric,left,-95,p.size,w*.53,p.color,650)
    const plot=n=>n.toLocaleString('en-US',{maximumFractionDigits:2})+p.unit
    const chosen=Math.min(numbers.length-1,Math.round(clamp(.5+pointer.x*.59,0,progress)*(numbers.length-1)))
    text(plot(numbers[chosen]),right,-95,p.size*.93,w*.27,p.hover,700,'right')
    if(p.grid){
      ctx.strokeStyle=color(p.color,.11);ctx.lineWidth=1.42;ctx.beginPath()
      for(let k=0;k<5;k++){
        const y=top+k*(bottom-top)/4
        ctx.moveTo(left,y);ctx.lineTo(right,y)
      }
      for(let k=0;k<=8;k++){
        const x=left+(right-left)*k/8
        ctx.moveTo(x,top);ctx.lineTo(x,bottom)
      }
      ctx.stroke()
    }
    const points=numbers.map((v,i)=>[left+(right-left)*i/(numbers.length-1),
      bottom-29-(bottom-top-57)*(low===high?.5:(v-low)/(high-low))])
    const path=new Path2D()
    path.moveTo(...points[0])
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i],[px,py]=points[i-1],d=(x-px)*.46
      path.bezierCurveTo(px+d,py,x-d,y,x,y)
    }
    const area=new Path2D(path)
    area.lineTo(right,bottom);area.lineTo(left,bottom);area.closePath()
    ctx.save()
    ctx.beginPath();ctx.rect(left-6,top-30,(right-left+12)*progress,bottom-top+30);ctx.clip()
    ctx.fillStyle=gradient(ctx,0,top,0,bottom,[[0,color(p.tint,.61)],[1,color(p.tint,.014)]]);ctx.fill(area)
    ctx.lineWidth=7;ctx.lineCap='round';ctx.strokeStyle=p.tint;ctx.stroke(path)
    ctx.restore()
    if(progress<.15)return
    const [x,y]=points[chosen]
    ctx.save()
    ctx.globalAlpha*=smooth(.15,.29,progress)
    ctx.strokeStyle=p.hover;ctx.lineWidth=2;ctx.setLineDash([5,8])
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,bottom);ctx.stroke();ctx.setLineDash([])
    glow(ctx,x,y,49,p.hover,.61)
    ctx.beginPath();ctx.arc(x,y,11,0,tau);ctx.fillStyle=p.panel;ctx.fill();ctx.lineWidth=6;ctx.stroke()
    const tx=clamp(x,left+24,right-24)
    box(tx-65,y-71,130,43,15,p.hover)
    text(plot(numbers[chosen]),tx,y-50,24,111,p.panel,700,'center')
    if(p.pointer){
      ctx.translate(x+13,y+13);ctx.rotate(-.24)
      ctx.beginPath()
      for(const point of [[0,0],[0,48],[12,37],[21,55],[30,51],[21,33],[36,33]])ctx.lineTo(...point)
      ctx.closePath();ctx.fillStyle=p.color;ctx.fill()
      ctx.lineJoin='round';ctx.strokeStyle=p.panel;ctx.lineWidth=3;ctx.stroke()
    }
    ctx.restore()
  }}
}
