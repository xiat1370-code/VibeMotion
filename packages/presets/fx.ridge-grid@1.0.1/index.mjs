export default function ridgeGrid({seeded,tau,blend,color,smooth}){
  return {draw({ctx,p,u,seed}){
    const t=tau*(p.reverse?-u:u)
    const random=seeded(p.seed^seed),offset=random()*tau
    const rows=Math.round(p.rows),cols=Math.round(p.columns)
    const lines=Math.max(92,cols*2)
    function point(x,z){
      const horizon=1-(1-z)*p.depth*.0064
      const q=(x-.5)*p.focus*tau
      const a=1.9*z*Math.PI+t
      const spine=Math.cos(q+a+.52*Math.cos(t-z*5+offset))*.53
      const wave=spine+.25*Math.sin(q*.59-a+offset)+.2*Math.cos(q*1.66-z*4+t*2)
      const fade=.51+.49*Math.sin(z*Math.PI)
      const h=p.lift*wave*fade
      return [(x-.5)*1120*horizon+28*Math.sin(z*5+t),-142+345*z-h]
    }
    ctx.lineJoin='round'
    for(let k=0;k<rows;k++){
      const z=k/(rows-1)
      const peak=(.5+.5*Math.cos(z*tau-t))**22*p.ripple*.01
      const hue=blend(blend(p.far,p.near,z),p.shine,peak)
      const fade=.5+.5*z
      ctx.beginPath()
      for(let x=0;x<=lines;x++)ctx.lineTo(...point(x/lines,z))
      ctx.lineWidth=p.width*(.72+z*.43+peak*.75)
      ctx.strokeStyle=color(hue,k%7===0?1:Math.min(1,fade*.91+peak));ctx.stroke()
      if(k===rows-1)continue
      ctx.beginPath()
      for(let j=0;j<=cols;j++){
        ctx.moveTo(...point(j/cols,z));ctx.lineTo(...point(j/cols,(k+1)/(rows-1)))
      }
      ctx.strokeStyle=color(hue,.39+.33*peak);ctx.lineWidth=p.width*.72;ctx.stroke()
    }
  }}
}
