export default function voiceCapsule({fit,color,ease,clamp,tau,seeded,blend,gradient}){
  return {draw({ctx,p,u,duration,pointer,seed}){
    const open=ease('out',Math.min(u,1-u)*100/p.expand)
    const press=pointer.press
    const w=176+(p.width-176)*open,h=169
    const hot=blend(p.hot,p.color,press*.59)
    const r=seeded(p.seed^seed)
    function rect(x,y,w,h,r,fill){
      ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill()
    }
    ctx.scale(1-.04*press,1-.04*press)
    rect(-w/2,-h/2,w,h,h/2,gradient(ctx,0,-85,0,85,[[0,blend(p.panel,'#FFFFFF',.105)],[.54,p.panel],[1,blend(p.panel,'#000000',.23)]]))
    ctx.strokeStyle=color(p.color,.26);ctx.lineWidth=2.4;ctx.stroke()
    const bx=-w/2+88
    ctx.beginPath();ctx.arc(bx,0,55,0,tau);ctx.strokeStyle=color(hot,.28);ctx.stroke()
    const pulse=1+.075*Math.sin(u*tau*7)*(1-press)
    if(press<.002){
      ctx.fillStyle=hot;ctx.beginPath();ctx.arc(bx,0,32*pulse,0,tau);ctx.fill()
    }else for(let i=0;i<2;i++){
      const width=(1-press)*32*pulse+press*13
      rect(bx+(i*2-1)*(width/2+6*press),-32*pulse,width,64*pulse, [i?0:32,i?32:0,i?32:0,i?0:32].map(x=>x*(1-press)+press*6),hot)
    }
    const visible=clamp((open-.83)/.17)
    if(!visible)return
    ctx.globalAlpha*=visible
    const left=-w/2+170,right=w/2-202
    const bars=Math.round(p.bars),gap=(right-left)/bars
    for(let i=0;i<bars;i++){
      const t=i/bars
      const signal=Math.abs(Math.sin(t*13+u*tau*3)*.62+Math.cos(36*t-u*tau*4)*.38)
      const envelope=Math.pow(Math.sin(Math.PI*(i+.5)/bars),.52)
      const h=7+p.amplitude*1.03*(.25+signal*.8)*(.8+r()*.39)*envelope*(1-.95*press)
      rect(left+i*gap,-h/2,Math.max(2,gap*.64),h,gap*.32,color(hot,.6+.4*signal))
    }
    const seconds=Math.floor(p.count+u*duration)
    const digits=n=>String(n).padStart(2,'0')
    const time=digits(Math.floor(seconds/60))+':'+digits(seconds%60)
    const center=w/2-113
    ctx.fillStyle=p.color;ctx.textAlign='center'
    const clock=fit(ctx,'00:00',p.font,45,700,145)
    for(let k=0;k<time.length;k++)ctx.fillText(time[k],center+27*(k-2),clock.baseline-18,27)
    const label=press>.5?p.paused:p.text
    const small=fit(ctx,label,p.font,p.size,600,144)
    ctx.fillStyle=hot;ctx.fillText(label,center,small.baseline+31)
  }}
}
