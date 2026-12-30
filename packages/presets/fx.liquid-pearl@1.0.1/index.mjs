import * as T from 'three'

const fragment=`
varying vec2 vUv;
uniform vec3 balls[10],baseColor,rimColor,keyColor;
uniform float number,bridge,shine,opacityLevel,phase;
void main(){
  vec2 p=(vUv-.5)*vec2(1280.,720.);
  float field=0.;
  vec2 slope=vec2(0.);
  for(int i=0;i<10;i++){
    if(float(i)>=number)break;
    vec2 d=p-balls[i].xy;
    float r=balls[i].z;
    float s=dot(d,d)/(r*r)+.055;
    float w=1./(s*s);
    field+=w;
    slope+=4.*w*d/(s*r*r);
  }
  float value=field-bridge;
  float alpha=smoothstep(-.72,.72,value/max(.00001,fwidth(field)));
  if(alpha<=.001){gl_FragColor=vec4(0.);return;}
  float z=sqrt(clamp(1.-sqrt(bridge/field),0.,1.));
  vec2 grad=normalize(slope+vec2(.0000001));
  vec3 n=vec3(grad*sqrt(max(0.,1.-z*z)),z);
  vec3 r=reflect(vec3(0.,0.,-1.),n);
  float fresnel=pow(1.-z,2.);
  float flow=.5+.5*sin(n.x*3.5+n.y*2.9+p.x*.006+phase);
  vec3 rgb=mix(rimColor,baseColor,clamp(.53+n.y*.46+n.x*.19-.24*fresnel,0.,1.));
  rgb=mix(rgb,keyColor,.46*flow+.24*fresnel);
  float delta=(r.y-.51-.19*r.x)*7.;
  float strip=exp(-delta*delta)*(.45+.45*cos(r.x*3.14));
  float gloss=pow(max(0.,dot(n,normalize(vec3(-.43,.72,.63)))),34.);
  float line=exp(-abs(r.y+.56-.11*sin(r.x*3.))*17.);
  float light=shine*(.84*strip+.96*gloss+.61*line+.8*pow(fresnel,3.));
  rgb=rgb*(.39+.61*z)+light*vec3(1.,.97,1.)+keyColor*fresnel*.48;
  alpha*=mix(opacityLevel,1.,smoothstep(.35,.88,light+fresnel));
  gl_FragColor=vec4(min(rgb,vec3(1.))*alpha,alpha);
}`
export default function liquidPearl({shaderPass,shared,seeded,tau}){
  const balls=Array.from({length:10},()=>new T.Vector3())
  const uniforms={balls:{value:balls}}
  for(const k of ['baseColor','rimColor','keyColor','phase','bridge','number','opacityLevel','shine'])uniforms[k]={value:0}
  const pass=shaderPass(T,shared,fragment,uniforms)
  const vec=h=>new T.Color(h).convertLinearToSRGB()
  return {dispose:pass.dispose,draw({ctx,p,u,pointer,seed}){
    const rng=seeded(p.seed^seed),phase=u*tau*(p.reverse?-1:1)
    const count=Math.round(p.count),k=p.spacing/100
    const radius=p.radius
    balls[0].set(2.8*p.pointer*pointer.x+61*Math.sin(phase),-1.8*p.pointer*pointer.y+44*Math.cos(phase),radius*1.23)
    for(let j=1;j<count;j++){
      const a=tau*j/(count-1)+phase+(.5-rng())*.48
      const r=radius*(.51+.46*rng())
      const w=(218+159*rng())*k
      const h=(111+78*rng())*k
      balls[j].set(w*Math.cos(a)+35*Math.sin(phase*2+j),h*Math.sin(a)+30*Math.cos(phase*2+j),r)
    }
    const props={baseColor:vec(p.color),rimColor:vec(p.edge),keyColor:vec(p.hot),phase,
      bridge:2.03-p.cohesion*.0118,number:count,opacityLevel:p.opacity/100,shine:p.sheen*.01}
    for(const [k,v] of Object.entries(props))uniforms[k].value=v
    pass.render(ctx,1280,720)
  }}
}
