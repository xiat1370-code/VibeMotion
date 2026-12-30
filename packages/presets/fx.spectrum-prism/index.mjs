export default function spectrum({tau,gradient,glow,mix,seeded,color}){
  return {draw({ctx,p,u,seed}){
    const phase=tau*u,r=p.radius,rng=seeded(p.seed^seed)
    const tilt=p.sway*tau/360*Math.sin(phase)
    const corners=[0,1,2].map(i=>[Math.sin(tilt+tau*i/3)*r,-Math.cos(tilt+tau*i/3)*r])
    const [top,right,left]=corners
    const linear=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)]
    const enter=linear(top,left,.53+.117*Math.sin(phase))
    const exit=linear(top,right,.59+.09*Math.sin(phase+.46))
    const energy=p.glare/100
    function polygon(points,fill,stroke,width=1.6){
      ctx.beginPath();for(const point of points)ctx.lineTo(...point)
      ctx.closePath();ctx.fillStyle=fill;ctx.fill()
      if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
    }
    function ray(a,b,tint,w,fade){
      for(const [k,alpha] of [[7,.09*energy],[3,.22*energy],[1,1]]){
        ctx.strokeStyle=fade?gradient(ctx,...a,...b,[[0,color(tint,alpha)],[.77,color(tint,alpha*.91)],[1,color(tint,0)]]):color(tint,alpha)
        ctx.lineWidth=k*w;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
      }
    }
    const duo=[p.warm,'#FF9046','#FFE45B','#78FF9F','#45ECFF','#377CFF',p.cool]
    ctx.lineJoin='round'
    const lum=(x,y,r,hue,a)=>glow(ctx,x,y,r,hue,a*energy)
    lum(0,0,r*1.52,p.glass,.33)
    polygon(corners,gradient(ctx,...top,...right,[[0,color(p.beam,.37)],[.42,color(p.glass,.26)],[.76,color(p.glass,.08)],[1,color(p.beam,.39)]]),p.beam,3)
    for(let j=0;j<3;j++){
      const A=corners[j],B=corners[(j+1)%3]
      const inset=v=>v.map(a=>a*.86)
      polygon([A,B,inset(B),inset(A)],gradient(ctx,...A,...B,[[0,color(p.glass,.65)],[.29,color(p.beam,.09)],[1,color(p.beam,.69)]]),color(p.beam,.72))
    }
    polygon([top,left,[18,19]],color(p.beam,.077))
    ray(enter,[-593,52+89*Math.sin(phase)],p.beam,p.width,true)
    for(let i=0;i<duo.length;i++){
      const b=linear(top,right,.58+.09*Math.sin(phase+.46)+(i-3)*.011)
      const angle=((i-3)/6*p.spread+5*Math.sin(phase)-2)*tau/360
      const end=[b[0]+436*Math.cos(angle),b[1]+436*Math.sin(angle)]
      ray(enter,b,duo[i],p.width*.4,false)
      ray(b,end,duo[i],p.width*1.27,true)
    }
    for(const point of [enter,exit]){
      lum(...point,79,p.beam,.96);lum(...point,22,'#FFFFFF',1.35)
    }
    for(let i=0;i<Math.round(p.dust);i++){
      const x=rng()*1060-530,y=rng()*456-228
      const f=.5+.5*Math.sin(phase*2+tau*rng())
      ctx.fillStyle=color(p.beam,.14+.84*f)
      ctx.beginPath();ctx.arc(x+9*Math.sin(phase+i),y+17*Math.cos(phase+i),.6+rng()*1.23,0,tau);ctx.fill()
    }
  }}
}
