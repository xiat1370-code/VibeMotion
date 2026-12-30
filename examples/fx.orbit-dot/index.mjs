// Protocol example: an orbit with a short trail, recomputed from u on every draw.
export default function orbitDot({tau,color}) {
  return {
    draw({ctx,p,u}) {
      for(let i=24;i>=0;i--) {
        const angle=tau*u-i*.048
        ctx.fillStyle=color(p.color,(1-i/25)**2)
        ctx.beginPath()
        ctx.arc(Math.cos(angle)*p.radius,Math.sin(angle)*p.radius*.64,p.size*(1-i/26),0,tau)
        ctx.fill()
      }
    }
  }
}
