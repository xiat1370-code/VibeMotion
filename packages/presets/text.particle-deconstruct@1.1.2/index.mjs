// Extract a real raster mask once per glyph configuration. The mask, trajectories
// and noise coordinates remain independent of playback order and output size.
export default function dust({canvas,textLayout,paintGlyph,seeded,color,blend,ease,clamp,smooth,mix,glow,tau}) {
  let field
  function prepare(p,seed) {
    const w=1200,h=480,source=canvas(w*2,h*2),mask=source.getContext('2d',{willReadFrequently:true})
    mask.scale(2,2)
    const metrics=textLayout(mask,p,{width:1090,height:440})
    mask.save()
    mask.translate(w/2,h/2)
    mask.scale(metrics.scale,metrics.scale)
    const dye=mask.createLinearGradient(-metrics.width*.45/metrics.scale,-metrics.block*.15,metrics.width*.48/metrics.scale,metrics.block*.15)
    dye.addColorStop(0,p.color)
    dye.addColorStop(.49,blend(p.color,p.tint,.19))
    dye.addColorStop(.86,blend(p.color,p.tint,.82))
    dye.addColorStop(1,p.tint)
    mask.fillStyle=dye
    for(const g of metrics.glyphs)paintGlyph(mask,p,g.char,g.x,g.y,dye)
    mask.restore()
    const alpha=mask.getImageData(0,0,w*2,h*2).data,spots=[]
    for(let y=0;y<h*2;y+=2) for(let x=0;x<w*2;x+=2) {
      if(alpha[4*(x+y*w*2)+3]>80)spots.push(x,y)
    }
    const rand=seeded(seed)
    const data=new Float32Array(p.count*9)
    const colors=Array.from({length:24},(_,i)=>blend(p.tint,p.color,(i/23)**1.4))
    const dx=({left:-1,right:1})[p.direction]||0,dy=({up:-1,down:1})[p.direction]||0
    const hw=Math.max(10,metrics.width/2),hh=Math.max(10,metrics.height*.5)
    function start(x,y) {
      if(p.direction==='radial')return 1-Math.min(1,Math.hypot(x/hw,y/hh)*.75)
      return .5-.48*(dx*x/hw+dy*y/hh)
    }
    for(let n=0;n<data.length;n+=9) {
      const idx=Math.floor(rand()*spots.length/2)*2
      const x=(spots[idx]||w)/2-w/2+rand(),y=(spots[idx+1]||h)/2-h/2+rand()
      const z=rand(),v=rand(),r=rand(),a=rand()*tau
      data.set([x,y,start(x,y)+(rand()-.5)*.21,z,v,r,a,(rand()-.5)*2,(rand()-.5)*2],n)
    }
    // The offscreen mask keeps the colour ramp and subpixel type edges.
    return {source,w,h,data,colors,dx,dy,hw,hh,start,mask:canvas(w*2,h*2),valid:spots.length>0}
  }
  function draw({ctx,p,u,seed}) {
    const {radius,speed,easing,spread,regroup,...shape}=p
    const key=JSON.stringify([shape,seed])
    if(field?.key!==key)field={...prepare(p,seed),key}
    const {source,w,h,data,colors,dx,dy,hw,hh,mask}=field
    if(!field.valid)return
    const q=p.regroup?(.5-.5*Math.cos(u*tau))**2.4:u
    const stage=clamp(ease(p.easing,clamp(.04+q*.94)))
    const wind=p.spread/100
    const edge=stage*1.31-.13
    const phase=u*tau
    const k=mask.getContext('2d')
    k.resetTransform();k.clearRect(0,0,w*2,h*2)
    k.drawImage(source,0,0)
    k.setTransform(2,0,0,2,w,h)
    k.globalCompositeOperation='destination-in'
    if(!dx&&!dy) {
      k.save();k.scale(hw,hh)
      const radius=Math.max(0,(1-edge)/.75)
      const g=k.createRadialGradient(0,0,0,0,0,Math.max(.001,radius+.16))
      g.addColorStop(0,color('#FFFFFF',smooth(-.06,.14,radius)))
      g.addColorStop(clamp((radius-.22)/(radius+.16)),color('#FFFFFF',smooth(0,.18,radius)))
      g.addColorStop(1,'transparent')
      k.fillStyle=g;k.fillRect(-80,-80,160,160);k.restore()
    } else {
      k.save()
      k.rotate(Math.atan2(dy,dx))
      const fw=dx?hw:hh,x=fw*(.5-edge)/.48
      const g=k.createLinearGradient(x-fw*.24,0,x+fw*.17,0)
      g.addColorStop(0,'white');g.addColorStop(.53,'rgba(255,255,255,.40)');g.addColorStop(1,'transparent')
      k.fillStyle=g;k.fillRect(-700,-700,1400,1400)
      k.restore()
    }
    k.globalCompositeOperation='source-over'
    const baseAlpha=ctx.globalAlpha
    ctx.drawImage(mask,-w/2,-h/2,w,h)
    if(wind>0) {
      const r=dx?hw:hh
      glow(ctx,dx*r*(.5-edge)*1.65,dy*r*(.5-edge)*1.65,340,p.tint,.24*wind)
      glow(ctx,dx*r*(.5-edge)*2.08,dy*r*(.5-edge)*2.08,178,p.tint,.20*wind)
    }
    // Each particle carries an activation coordinate, depth and a pair of
    // independent eddies. Returning particles don't retrace a rigid path.
    const size=p.radius
    for(let i=0;i<data.length;i+=9) {
      const x=data[i],y=data[i+1],gate=data[i+2],depth=data[i+3],v=data[i+4],radius=data[i+5],a=data[i+6]
      const scatter=data[i+7],turbulence=data[i+8]
      const ghost=i%13===0
      const d=smooth(-.28,.62,edge-gate+depth*.14)
      if(!ghost&&d<.001)continue
      const travel=wind*(ghost?.95+.35*Math.sin(a+phase):d)
      const ux=(dx||dy)?dx:Math.cos(Math.atan2(y,x))
      const uy=(dx||dy)?dy:Math.sin(Math.atan2(y,x))
      const along=(ghost?(v-.48)*1000:35+v*v*620+scatter*116)*travel
      const wave=35*Math.sin(x*.012+y*.018+phase+a*.11)+18*Math.cos(x*.023+phase*2)
      const across=(wave*1.6+scatter*(32+310*depth)+turbulence*80*Math.sin(a+phase))*travel
      const px=x+ux*along-uy*across+Math.sin(a+phase*2)*12*travel
      const py=y+uy*along+ux*across+Math.cos(a+phase)*20*travel
      const opacity=ghost?.49+.4*Math.sin(a+phase):
        smooth(0,.12,d)*(.72+.28*Math.cos(phase*2+a))*(1-d*.46)
      const s=size*(.24+1.44*radius*radius)*(1+travel*.25)
      if((i%71===0||ghost&&i%17===0)&&s>1.1) {
        ctx.globalAlpha=baseAlpha
        glow(ctx,px,py,s*4.2,p.tint,.68*opacity)
      }
      ctx.globalAlpha=baseAlpha*clamp(opacity)
      ctx.fillStyle=colors[Math.floor(23*clamp(mix(depth,1-d,.4)))]
      if(ghost && i%19===0 && s>1.45) {
        ctx.fillRect(px-.35,py-s*2,.75,s*4);ctx.fillRect(px-s*2,py-.35,s*4,.75)
        ctx.fillStyle=p.color
      }
      ctx.fillRect(px-s*.5,py-s*.5,s*(1+d*v*v*1.4),s)
    }
    ctx.globalAlpha=baseAlpha
  }
  return {draw,dispose(){field=null}}
}

