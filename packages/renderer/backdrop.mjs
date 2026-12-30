// An optional, locally generated test plate for inspecting lens displacement.
// It is attached to a project like any imported PNG and is never part of an
// alpha export unless the user has explicitly drawn it as a lower layer.
export function demoBackdrop(width=1600,height=900) {
  const c=document.createElement('canvas')
  c.width=width;c.height=height
  const g=c.getContext('2d',{willReadFrequently:true})
  g.scale(width/1600,height/900)
  const bg=g.createLinearGradient(0,0,1550,890)
  bg.addColorStop(0,'#051234');bg.addColorStop(.4,'#201952');bg.addColorStop(.82,'#442427');bg.addColorStop(1,'#0E0922')
  g.fillStyle=bg;g.fillRect(0,0,1600,900)
  for(const [x,y,r,palette] of [
    [120,110,650,['#1ED7FF','#2447EE','#151251','#090A22']],
    [1190,320,590,['#FFEF93','#FF7549','#A32670','#271337']],
    [570,1010,610,['#FFBBE5','#BD65ED','#4714CA','#1C0A4C']]]){
    const b=g.createRadialGradient(x-r*.25,y-r*.3,r*.05,x,y,r)
    palette.forEach((col,i)=>b.addColorStop([0,.47,.85,1][i],col))
    g.fillStyle=b;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()
  }
  g.lineWidth=1.7;g.strokeStyle='#fff5'
  for(let i=0;i<23;i++){
    g.beginPath()
    g.ellipse(912,410,520+i*19,110+i*22,-.72,0,Math.PI*2)
    g.stroke()
  }
  return {name:'棱镜试片.png',license:'generated',uri:c.toDataURL('image/png')}
}

