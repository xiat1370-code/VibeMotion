export default function warpField({seeded,tau,mod,color,glow,blend,gradient,smooth}){
  return {draw({ctx,u,p,pointer,seed}){
    const random=seeded(p.seed^seed),phase=tau*u
    const cx=pointer.x*p.reach*2.7,cy=pointer.y*p.reach*1.52
    const light=.86+.14*Math.cos(phase*3)
    glow(ctx,cx,cy,276,p.core,p.shine*.004*light)
    glow(ctx,cx,cy,88,p.far,p.shine*.006*light)
    ctx.lineCap='round'
    for(let i=0;i<Math.round(p.count);i++){
      const z=mod(random()+u)
      const angle=random()*tau+.085*Math.sin(phase)
      const strength=random(),length=374+random()*282
      const tint=blend(p.far,p.near,random()**1.6)
      const projected=t=>{
        const dist=14+length*(Math.pow(Math.max(0,t),1.14+p.density*.009))
        const a=angle+p.twist*tau/360*(t-.5)
        return [cx+dist*Math.cos(a),cy+.76*dist*Math.sin(a)]
      }
      const head=projected(z)
      const a=smooth(0,.13,z)*(1-smooth(.89,1,z))*
        (1-smooth(519,619,Math.abs(head[0])))*(1-smooth(278,344,Math.abs(head[1])))
      if(a<=.003)continue
      const width=p.scale*(.53+strength)*(.57+z)
      if(z<.36){
        ctx.fillStyle=color(tint,a*(.68+.32*strength));ctx.fillRect(head[0],head[1],width,width)
      }else{
        const t=p.speedlines*.00133*(.28+strength)*z
        const tail=projected(z-t),mid=projected(z-t/2)
        ctx.beginPath();ctx.moveTo(...tail)
        ctx.quadraticCurveTo(2*mid[0]-.5*(head[0]+tail[0]),2*mid[1]-.5*(head[1]+tail[1]),...head)
        ctx.strokeStyle=gradient(ctx,...tail,...head,[[0,color(tint,0)],[.76,color(tint,a*.69)],[1,color(blend(tint,'#FFFFFF',.66),a)]])
        ctx.lineWidth=width;ctx.stroke()
        if(strength>.73){
          glow(ctx,...head,6*width,tint,a*.65)
          ctx.fillStyle=color('#FFFFFF',a);ctx.beginPath();ctx.arc(...head,width*.8,0,tau);ctx.fill()
        }
      }
    }
  }}
}
