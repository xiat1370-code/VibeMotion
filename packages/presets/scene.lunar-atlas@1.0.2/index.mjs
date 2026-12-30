import * as T from 'three'

const fragment=`
varying vec2 vUv;
uniform float sunAngle,spin,terrain,bias;
uniform vec3 lightTone,darkTone;
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973)+bias);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float craters(vec2 p){
  vec2 id=floor(p);
  vec2 pos=fract(p)-.5-.35*(vec2(hash(id),hash(id+9.))-.5);
  float size=.05+.25*hash(id+24.2);
  float r=length(pos)/size;
  float lip=1.-smoothstep(.04,.18,abs(r-1.));
  return (lip*.68-smoothstep(0.,.39,1.-r)*.63)*(.68+.56*pos.y);
}
void main(){
  vec2 q=(vUv-.5)*2.1;
  float r=length(q);
  float alpha=1.-smoothstep(1.-fwidth(r),1.+fwidth(r),r);
  vec3 n=vec3(q,sqrt(max(0.,1.-dot(q,q))));
  vec2 p=(n.xy+vec2(n.z*.21,0.))*mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
  float land=.49*noise(p*3.)+.25*noise(p*7.1)+.145*noise(p*16.)+.081*noise(p*37.)+.062*noise(p*114.);
  float basins=smoothstep(.31,.65,land);
  float pits=.7*craters(p*4.6)+.41*craters(p*12.1)+.24*craters(p*25.);
  float height=(land-.52)*.82+pits*.32+(basins-.5)*.46;
  vec3 bump=normalize(n+terrain*vec3(dFdx(height),dFdy(height),0.)*1.82);
  vec3 light=normalize(vec3(sin(sunAngle),.12,cos(sunAngle)));
  float solar=dot(bump,light);
  float irradiance=smoothstep(-.065,.18,solar)*(.58+.42*max(0.,solar));
  vec3 rock=mix(darkTone,lightTone,irradiance);
  float contrast=1.+terrain*(height+.22*(hash(floor(p*273.))-.5));
  vec3 rgb=rock*contrast+vec3(.23,.28,.39)*pow(1.-n.z,4.);
  gl_FragColor=vec4(clamp(rgb,0.,1.)*alpha,alpha);
}`
export default function lunar({shared,shaderPass,fit,tau,seeded,color,glow}){
  const uniforms=Object.fromEntries('sunAngle spin terrain bias lightTone darkTone'.split(' ').map(k=>[k,{value:0}]))
  const pass=shaderPass(T,shared,fragment,uniforms)
  const rgb=v=>new T.Color(v).convertLinearToSRGB()
  return {dispose:pass.dispose,draw({ctx,p,u,seed}){
    const rng=seeded(seed^p.seed),a=tau*u,theta=p.tilt*tau/360
    const values={lightTone:rgb(p.light),darkTone:rgb(p.shadow),sunAngle:a+p.phase*tau/360,
      spin:.11*Math.sin(a),terrain:p.grain*.01,bias:rng()*17}
    for(const [k,v] of Object.entries(values))uniforms[k].value=v
    const dot=(x,y,r,fill)=>{ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill()}
    for(let i=0;i<Math.round(p.count);i++){
      const x=(rng()-.5)*1120,y=(rng()-.5)*607
      const f=.5+.5*Math.sin(2*a+rng()*tau)
      const r=.5+2.3*rng()**5
      dot(x,y,r,color(p.sky,.36+.6*f))
      if(i%23===0)glow(ctx,x,y,11,p.sky,.4*f)
    }
    ctx.save();ctx.translate(0,-26)
    const d=p.radius*2.1
    glow(ctx,0,0,p.radius*1.43,p.sky,.36)
    const orbit=(front)=>{
      if(!p.orbit)return
      ctx.save();ctx.rotate(theta)
      const rx=p.radius*1.59,ry=p.radius*.43
      ctx.strokeStyle=color(p.sky,.68);ctx.lineWidth=1.7
      ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,front?0:Math.PI,front?Math.PI:tau);ctx.stroke()
      if((Math.sin(a)>=0)===front){
        const x=rx*Math.cos(a),y=ry*Math.sin(a)
        glow(ctx,x,y,36,p.sky,.75);dot(x,y,6,p.light)
      }
      ctx.restore()
    }
    orbit(false);pass.render(ctx,d,d);orbit(true)
    ctx.restore()
    ctx.fillStyle=p.light;ctx.textAlign='center'
    const b=fit(ctx,p.text,p.font,p.size,500,512)
    ctx.fillText(p.text,0,274+b.baseline)
    ctx.fillStyle=p.sky
    for(const s of [-1,1])ctx.fillRect(s*(b.width*.5+64)-34,273,68,1.8)
  }}
}
