import * as T from 'three'

const fragment=`
varying vec2 vUv;
uniform vec3 lowerTone,upperTone,edgeTone;
uniform float phase,fold,depth,rise,bend,energy,randomPhase;
void main(){
  vec2 p=vec2(vUv.x-.5,vUv.y-.5)*vec2(1280.,720.);
  float border=(1.-smoothstep(490.,631.,abs(p.x)))*(1.-smoothstep(282.,359.,abs(p.y)));
  vec3 emitted=vec3(0.);
  float peak=0.;
  for(int i=0;i<5;i++){
    if(float(i)>=depth)break;
    float j=float(i),offset=j*1.34+randomPhase;
    float x=p.x*.0047*fold+offset;
    float a=phase+offset;
    float pleat=x+.62*sin(x*.69+phase)+.53*cos(.49*x-phase*2.);
    float seam=-107.+j*50.+bend*(.69*sin(pleat*.72+a)+.34*cos(pleat*1.63-phase)+.77*sin(p.x*.006+a));
    float y=p.y-seam;
    float strands=.62+.18*sin(pleat*12.21+1.8*cos(a))+.12*sin(pleat*26.62)+.08*cos(pleat*46.63);
    float reach=rise*(.81+.25*cos(pleat*1.57+a)+.14*sin(pleat*5.3-phase));
    float h=max(0.,y)/max(1.,reach);
    float light=exp(-h*2.95)*smoothstep(-15.,4.,y)*(.65+.35*cos(pleat*.83+a))*(.33+strands);
    float line=exp(-abs(y)*.099)*energy*pow(.55+.45*cos(pleat*.87+a),2.);
    vec3 tint=mix(lowerTone,upperTone,smoothstep(.035,.86,h+j*.061));
    emitted+=tint*light*.93+edgeTone*line*.67+lowerTone*exp(-abs(y)*.022)*.097;
    peak=max(peak,light*.83+line*.49);
  }
  vec3 rgb=1.-exp(-emitted*1.59);
  float a=clamp(max(peak,max(max(rgb.r,rgb.g),rgb.b)),0.,1.)*border;
  gl_FragColor=vec4(rgb*border,a);
}`
export default function aurora({shaderPass,shared,tau,seeded,color}){
  const uniforms=Object.fromEntries('lowerTone upperTone edgeTone phase fold depth rise bend energy randomPhase'.split(' ').map(k=>[k,{value:0}]))
  const pass=shaderPass(T,shared,fragment,uniforms)
  const srgb=h=>new T.Color(h).convertLinearToSRGB()
  return {dispose:pass.dispose,draw({ctx,p,u,seed}){
    const rng=seeded(p.seed^seed)
    const phase=tau*u*(p.reverse?-1:1)
    const props={lowerTone:srgb(p.low),upperTone:srgb(p.high),edgeTone:srgb(p.tint),
      phase,fold:p.folds,depth:Math.round(p.layers),rise:p.height*2.4,bend:p.bend,
      energy:p.edge/100,randomPhase:rng()*tau}
    for(const [key,value] of Object.entries(props))uniforms[key].value=value
    for(let i=0;i<Math.round(p.stars);i++){
      const x=(rng()-.5)*1150,y=(rng()-.55)*534
      const r=.7+2.1*rng()**3
      ctx.fillStyle=color(p.tint,i%11===0?1:.56+.39*Math.cos(phase*2+tau*rng()))
      ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
    }
    pass.render(ctx,1280,720)
  }}
}
