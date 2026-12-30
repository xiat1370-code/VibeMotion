import * as T from 'three'

const fragment=`
varying vec2 vUv;
uniform vec3 nearTint,farTint;
uniform float phase,radius,tilt,width,shine,sweep,variation,radial,fan,bead;
uniform int count,shape;
uniform bool points;
const float PI=3.14159265;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){
  vec2 st=(vUv-0.5)*vec2(1120.,720.);
  vec3 light=vec3(0.);
  float cover=0.;
  for(int i=0;i<12;i++){
    if(i>=count)break;
    float k=float(i),v=k/float(max(1,count-1));
    float spin=phase+v*1.4+variation;
    float inclination=(shape==1?.05+.08*v:.32+.45*v+.085*sin(spin));
    float r=radius*(1.09-.32*v*radial+.03*cos(spin*2.));
    float angle=tilt+(v-.5)*1.24*fan+.17*sin(spin*2.+.51*k);
    vec2 p=rot(-angle)*st;
    vec2 scaled=vec2(p.x,p.y/inclination);
    if(shape==1)scaled=p;
    float a=atan(scaled.y,scaled.x);
    float len=length(scaled);
    if(shape==2)r+=radius*.097*sin(a*4.+spin*2.+k*.5);
    float deriv=shape==1?1.:length(vec2(cos(a),sin(a)/inclination));
    float delta=abs(len-r)/max(1.,deriv);
    float trail=fract((a-phase*(1.+mod(k,2.))-.77*k-variation)/6.2831853);
    float fade=(1.-smoothstep(0.,sweep,trail));
    float front=.29+.71*(.5+.5*sin(a+spin));
    float power=.16+.84*front*(.26+.74*fade);
    vec3 tint=mix(nearTint,farTint,v);
    float edge=width*(.35+.72*power);
    float aa=max(.8,fwidth(delta));
    float line=(1.-smoothstep(edge-.48*aa,edge+aa,delta));
    float halo=exp(-delta/(2.2+edge))*.72+exp(-delta/(12.+edge*2.))*.19;
    vec3 direct=mix(tint,vec3(1.),.22+.61*fade)*line;
    light+=power*(direct+tint*halo*shine);
    cover=max(cover,line*power);
    float dist=length(vec2(delta,min(trail,1.-trail)*r*6.28318/deriv));
    if(points) {
      float point=1.-smoothstep((2.4+width)*bead,(3.5+width)*bead,dist);
      light+=vec3(1.)*point+tint*shine*(.96*exp(-dist/9.)+.21*exp(-dist/34.));
      cover=max(cover,point);
    }
  }
  vec3 tone=1.-exp(-light*1.36);
  float alpha=clamp(max(cover,max(max(tone.r,tone.g),tone.b)),0.,1.);
  gl_FragColor=vec4(min(vec3(alpha),tone+vec3(.15*cover)),alpha);
}
`
export default function rings({shaderPass,shared,tau,seeded}) {
  const uniforms=Object.fromEntries('nearTint farTint phase radius tilt width shine sweep variation count shape points radial fan bead'.split(' ').map(k=>[k,{value:0}]))
  const pass=shaderPass(T,shared,fragment,uniforms)
  const vec=hex=>new T.Color(hex).convertLinearToSRGB()
  return {dispose:pass.dispose,draw({ctx,p,u,seed}) {
    const values={nearTint:vec(p.color),farTint:vec(p.accent),phase:u*tau*p.turns*(p.reverse?-1:1),radius:p.radius,
      radial:p.distance*.01,fan:p.fan*.01,bead:p.bead*.01,
      tilt:p.tilt*Math.PI/180,width:p.width,shine:p.glow/100,sweep:p.sweep/100,
      variation:seeded(seed)()*tau,count:p.count,shape:['ellipse','round','wave'].indexOf(p.shape),points:p.points}
    for(const k of Object.keys(values))uniforms[k].value=values[k]
    pass.render(ctx,1120,720)
  }}
}

