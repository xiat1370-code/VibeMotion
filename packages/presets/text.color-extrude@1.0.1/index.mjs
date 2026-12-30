export default function colorExtrude({fit,tau,blend,color}){
  return {draw({ctx,p,u}){
    const a=tau*u
    const angle=1.1+p.rotate*.022*Math.sin(a)
    const depth=p.depth*(.81+.19*Math.cos(a*2+.36))
    const x=depth*Math.cos(angle),y=depth*Math.sin(angle)
    ctx.rotate(p.tilt*tau/360)
    ctx.transform(1,0,-.11,1,0,0)
    ctx.textAlign='center';ctx.lineJoin='round'
    const m=fit(ctx,p.text,p.font,p.size,p.weight,948)
    const lift=m.baseline
    const unit=Math.min(1,306/(m.size*.45+depth*.55+m.width*.5*Math.abs(Math.sin(p.tilt*tau/360))+p.edge*2))
    ctx.scale(unit,unit);ctx.translate(-x*.5,lift-y*.5)
    const layers=Math.max(8,Math.ceil(depth/2.5))
    const bands=Math.round(p.band)
    // The continuous dark contour is separate from the stepped print colours.
    ctx.strokeStyle=p.ink;ctx.lineWidth=4*p.edge
    for(let i=layers;i>=0;i--)ctx.strokeText(p.text,x*i/layers,y*i/layers)
    for(let i=layers;i>=0;i--){
      const t=i/layers,k=Math.floor(t*bands)
      const ink=blend(p.side,p.end,k/bands)
      ctx.lineWidth=2.2*p.edge
      ctx.strokeStyle=i&&k!==Math.floor((i+1)/layers*bands)?blend(ink,p.ink,.65):ink
      ctx.strokeText(p.text,x*t,y*t)
    }
    ctx.lineWidth=2*p.edge;ctx.strokeStyle=p.ink
    ctx.strokeText(p.text,0,0);ctx.fillStyle=p.color;ctx.fillText(p.text,0,0)
    if(p.detail){
      ctx.lineWidth=1.6;ctx.strokeStyle=color(p.color,.64);ctx.strokeText(p.text,-1.9,-2.4)
    }
  }}
}
