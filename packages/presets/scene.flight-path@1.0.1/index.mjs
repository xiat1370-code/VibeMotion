// Original abstract coastlines in drawing coordinates, not geospatial data.
const regions=[
  [[-532,-149],[-452,-216],[-331,-194],[-245,-208],[-186,-138],[-236,-53],[-316,-21],[-291,46],[-213,94],[-298,82],[-402,10],[-433,-80],[-511,-72]],
  [[-244,46],[-160,53],[-103,104],[-138,174],[-209,257],[-246,169],[-283,116]],
  [[-175,-237],[-37,-246],[-75,-183],[-134,-153]],
  [[-34,-71],[24,-137],[92,-145],[112,-189],[321,-208],[386,-149],[534,-158],[492,-73],[393,-39],[369,25],[306,-13],[258,45],[201,18],[159,79],[118,-11],[66,-6],[104,69],[48,202],[-12,175],[-25,74],[-85,32]],
  [[323,117],[427,73],[477,129],[444,196],[310,178],[289,142]],
  [[145,103],[188,75],[236,106],[201,142]],
  [[408,19],[451,-14],[421,55],[394,76]]
]
function inside(poly,x,y){
  let hit=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j]
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit
  }
  return hit
}
export default function flightPath({color,tau,glow,fit,clamp,mix}){
  let cached,dots
  return {draw({ctx,p,u,pointer}){
    if(p.step!==cached){
      cached=p.step;dots=new Path2D()
      for(let y=-246;y<260;y+=p.step)for(let x=-530;x<539;x+=p.step){
        if(regions.some(q=>inside(q,x+7*Math.cos(y*.12),y+7*Math.sin(x*.093)))){
          dots.moveTo(x+p.step*.27,y);dots.arc(x,y,p.step*.27,0,tau)
        }
      }
    }
    ctx.fillStyle=color(p.land,.59);ctx.fill(dots)
    const start=[p.startX,p.startY],end=[p.endX,p.endY]
    const a=p.reverse?end:start,b=p.reverse?start:end
    const arc=Math.min(p.height,276+Math.min(a[1],b[1]))
    const sample=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-arc*4*t*(1-t)]
    const t=clamp(pointer.scroll)
    const [x,y]=sample(t)
    ctx.lineWidth=4;ctx.lineCap='round'
    ctx.strokeStyle=color(p.plane,.56);ctx.setLineDash([6,12])
    ctx.beginPath();ctx.moveTo(...a)
    ctx.quadraticCurveTo((a[0]+b[0])*.5,(a[1]+b[1])*.5-2*arc,...b);ctx.stroke()
    ctx.setLineDash([])
    ctx.beginPath();ctx.moveTo(...a)
    ctx.quadraticCurveTo(mix(a[0],b[0],t*.5),mix(a[1],b[1],t*.5)-2*arc*t,x,y)
    ctx.strokeStyle=p.route;ctx.lineWidth=6;ctx.stroke()
    for(const [position,label] of [[start,p.from],[end,p.to]]){
      ctx.save();ctx.translate(...position)
      const pulse=u*3%1
      ctx.strokeStyle=color(p.route,1-pulse);ctx.lineWidth=3
      ctx.beginPath();ctx.arc(0,0,15+27*pulse,0,tau);ctx.stroke()
      ctx.fillStyle=p.route;ctx.beginPath();ctx.arc(0,0,12,0,tau);ctx.fill()
      ctx.textAlign='center'
      const m=fit(ctx,label,p.font,p.size,700,173),w=m.width+46
      ctx.beginPath();ctx.roundRect(-w/2,41,w,m.size+25,12)
      ctx.fillStyle=p.plate;ctx.fill();ctx.strokeStyle=p.route;ctx.lineWidth=2;ctx.stroke()
      ctx.fillStyle=p.plane;ctx.fillText(label,0,41+(m.size+25)/2+m.baseline)
      ctx.restore()
    }
    ctx.translate(x,y)
    ctx.rotate(Math.atan2(b[1]-a[1]-4*arc*(1-2*t),b[0]-a[0]))
    ctx.scale(p.planeSize*.01,p.planeSize*.01)
    glow(ctx,0,0,69,p.route,.43)
    ctx.beginPath()
    for(const q of [[51,0],[38,-7],[11,-8],[-15,-47],[-25,-47],[-12,-7],[-37,-5],[-48,-19],[-54,-19],[-50,0],[-54,19],[-48,19],[-37,5],[-12,7],[-25,47],[-15,47],[11,8],[38,7]])ctx.lineTo(...q)
    ctx.closePath();ctx.lineWidth=3;ctx.strokeStyle=p.plate;ctx.stroke()
    ctx.fillStyle=p.plane;ctx.fill()
  }}
}
