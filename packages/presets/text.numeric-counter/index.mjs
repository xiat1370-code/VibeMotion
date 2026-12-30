// Only rotate a higher drum during the last part of a lower drum's turn.
export default function counter({face,clamp,ease,color,gradient}) {
  return {draw({ctx,p,u}) {
    const factor=10**p.decimals
    const a=Math.round(p.from*factor),b=Math.round(p.to*factor)
    const value=a+(b-a)*ease(p.easing,clamp((u-.07)/.81))
    const x=Math.abs(value)
    const count=Math.max(p.decimals+1,String(Math.max(Math.abs(a),Math.abs(b),Math.floor(x))).length)
    const sign=value<-.00001?'\u2212':''
    const dir=p.direction==='up'?1:-1
    const fs=p.size,dw=fs*.74,h=fs*1.17,spacing=fs*.052
    ctx.textAlign='center'
    ctx.font=face(p.font,fs,650)
    const m=ctx.measureText('8')
    const baseline=.5*(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)
    const boxes=[]
    if(p.prefix||sign)boxes.push({label:p.prefix+sign,scale:.7})
    for(let idx=count-1;idx>=0;idx--){
      if(idx===p.decimals-1)boxes.push({label:'.',scale:.82})
      if(p.thousands&&idx<count-1&&idx>=p.decimals&&(idx+1-p.decimals)%3===0)boxes.push({label:',',scale:.82})
      boxes.push({idx})
    }
    if(p.suffix)boxes.push({label:p.suffix,scale:.65})
    const widths=boxes.map(d=>d.label?Math.max(fs*.24,ctx.measureText(d.label).width*d.scale):dw)
    const total=widths.reduce((a,b)=>a+b,0)+spacing*(boxes.length-1)
    const k=Math.min(1,1110/total)
    ctx.scale(k,k)
    const alpha=ctx.globalAlpha
    let left=-total/2
    boxes.forEach((drum,i)=>{
      const w=widths[i],cx=left+w/2
      left+=w+spacing
      ctx.save();ctx.translate(cx,0)
      if(drum.label) {
        ctx.scale(drum.scale,drum.scale)
        ctx.fillStyle=p.color;ctx.fillText(drum.label,0,baseline+(1-drum.scale)*fs*.17)
        ctx.restore();return
      }
      const weight=10**drum.idx,t=x/weight,num=Math.floor(t)%10
      const fraction=t-Math.floor(t)
      const progress=drum.idx===0?fraction:clamp(1-(1-fraction)*weight/1.35)**2
      if(p.tiles) {
        ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,fs*.08)
        ctx.fillStyle=gradient(ctx,0,-h/2,0,h/2,[[0,color(p.accent,.23)],[.52,color(p.accent,.1)],[1,color(p.accent,.20)]])
        ctx.fill();ctx.strokeStyle=color(p.accent,.44);ctx.lineWidth=1.6;ctx.stroke()
      }
      ctx.beginPath();ctx.rect(-w/2,-h*.493,w,h*.986);ctx.clip()
      for(let n=-1;n<=2;n++){
        const offset=(n-progress)*dir
        if(Math.abs(offset)>1.17)continue
        ctx.save()
        ctx.globalAlpha=alpha*(1-.65*clamp(Math.abs(offset)))
        ctx.translate(0,offset*h*.902)
        ctx.scale(1,Math.max(.24,1-.51*Math.abs(offset)))
        ctx.fillStyle=p.color;ctx.fillText(String((num+n+10)%10),0,baseline,dw*.91)
        ctx.restore()
      }
      if(p.tiles){
        ctx.fillStyle=color(p.accent,.46);ctx.fillRect(-w/2,-1.3,w,2.6)
        ctx.fillStyle=color(p.color,.65);ctx.fillRect(-w/2,-2.4,5,4.8);ctx.fillRect(w/2-5,-2.4,5,4.8)
      }
      ctx.restore()
    })
  }}
}

