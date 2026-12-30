export default function sunsetPass({tau,blend,color,glow,gradient,seeded,mod}){
  return {draw({ctx,p,u,seed,pointer}){
    const t=pointer.scroll,rng=seeded(p.seed^seed)
    ctx.beginPath()
    if(p.frame==='frame')ctx.roundRect(-499,-270,998,540,43)
    else if(p.frame==='circle')ctx.arc(0,0,293,0,tau)
    else ctx.roundRect(-240,-307,480,614,[240,240,20,20])
    ctx.clip()
    ctx.fillStyle=gradient(ctx,0,-312,0,121,[[0,p.sky],[.71,p.horizon],[1,p.sun]])
    ctx.fillRect(-520,-319,1040,639)
    const sx=133-264*t,sy=-148+210*t
    glow(ctx,sx,sy,p.radius*2.51,p.sun,.72)
    ctx.beginPath();ctx.arc(sx,sy,p.radius,0,tau);ctx.fillStyle=p.sun;ctx.fill()
    for(let j=0;j<16;j++){
      const cy=-222+171*rng(),x=mod(rng()+u*.13+j/40)*1550-810
      const w=38+rng()*179
      ctx.fillStyle=color(p.sun,.21+rng()*.19)
      ctx.beginPath();ctx.ellipse(x,cy,w,rng()*3.8+.5,0,0,tau);ctx.fill()
    }
    for(let k=0;k<5;k++){
      const s=rng()*tau,dz=(t-.5)*p.depth*(k+1)*.76
      const height=x=>{
        const q=(x+dz)*.009
        const broad=.58*Math.sin(q+1.14*k+s)+.29*Math.cos(q*1.66+s)+.11*Math.cos(q*4+s)
        const rock=.054*Math.sin(q*13+s)+.028*Math.sin(q*32+s)
        return 25+k*53+p.height*(broad+rock)-Math.abs(x)*(.053+.019*k)
      }
      const hue=blend(p.distant,p.near,(k/4)**.83)
      ctx.fillStyle=gradient(ctx,0,-40,0,291,[[0,hue],[1,blend(hue,p.horizon,(4-k)*.072)]])
      ctx.beginPath();ctx.moveTo(-530,347)
      for(let x=-530;x<=530;x+=2.5)ctx.lineTo(x,height(x))
      ctx.lineTo(530,347);ctx.closePath();ctx.fill()
      if(k<3)continue
      ctx.fillStyle=hue
      for(let j=0;j<Math.round(p.trees);j++){
        const x=rng()*1460-730-dz,y=height(x)+7
        const h=(29+rng()**2*99)*(k===3?.43:1)
        ctx.beginPath();ctx.moveTo(x,y-h)
        for(let side of [1,-1]){
          const cuts=side===1?[0,1,2,3]:[3,2,1,0]
          for(const i of cuts){
            const yy=y-h*(.65-.224*i)
            const bound=(i+2)*h*.041
            if(side===1){ctx.lineTo(x+bound,yy);ctx.lineTo(x+bound*.46,yy-2)}
            else{ctx.lineTo(x-bound*.46,yy-2);ctx.lineTo(x-bound,yy)}
          }
        }
        ctx.fill()
      }
    }
    for(let j=0;j<Math.round(p.birds);j++){
      const q=rng(),a=mod(u+j*.021)*tau
      const x=mod(u*.75+q*.21+.04)*1330-610,y=-137+68*rng()+24*Math.sin(a)
      const wing=5+rng()*8,flap=wing*(.42+.56*Math.sin(a*7))
      ctx.beginPath();ctx.moveTo(x-wing,y-flap)
      ctx.quadraticCurveTo(x-wing*.41,y-flap-2,x,y)
      ctx.quadraticCurveTo(x+wing*.45,y-flap-1,x+wing,y-flap)
      ctx.lineWidth=2.8;ctx.strokeStyle=p.near;ctx.stroke()
    }
  }}
}
