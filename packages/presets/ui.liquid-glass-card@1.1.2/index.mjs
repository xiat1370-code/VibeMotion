import * as T from 'three'

// Sample the already composed frame. Screen coordinates are transformed back
// from local card space, so moving or scaling a layer keeps refraction aligned.
const fragment=`
varying vec2 vUv;
uniform sampler2D backing;
uniform vec2 frame,origin,axisX,axisY,extent,pointer;
uniform vec3 tint;
uniform float radius,warp,gloss,dispersion,phase,frost,thickness,density,lightAngle,ripples;
float boxSdf(vec2 p,vec2 s,float r){
  vec2 d=abs(p)-s+r;
  return min(max(d.x,d.y),0.)+length(max(d,0.))-r;
}
vec4 sampleAt(vec2 loc){
  vec2 uv=(origin+loc.x*axisX+loc.y*axisY)/frame;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return vec4(0.);
  return texture2D(backing,vec2(uv.x,1.-uv.y));
}
void main(){
  vec2 p=(vUv-.5)*vec2(1040.,-580.);
  float d=boxSdf(p,extent,radius);
  float aa=max(.4,fwidth(d));
  float cover=1.-smoothstep(-aa,aa,d);
  if(cover<.001){gl_FragColor=vec4(0.);return;}
  vec2 n=normalize(vec2(boxSdf(p+vec2(1.,0.),extent,radius)-d,
     boxSdf(p+vec2(0.,1.),extent,radius)-d)+.00001);
  vec2 st=p/extent;
  float bevel=exp(-abs(d)/thickness);
  float bulge=clamp(1.-dot(st,st)*.47,0.,1.);
  vec2 flow=.055*ripples*vec2(sin(7.*st.y+phase),cos(5.*st.x-phase));
  vec2 refr=warp*(n*bevel*(.7+.26*sin(phase+st.y*3.))+.29*st*bulge+.14*pointer+flow);
  vec2 loc=p-refr;
  vec2 ca=dispersion*refr*.19;
  vec4 C=sampleAt(loc);
  vec4 R=sampleAt(loc-ca), B=sampleAt(loc+ca);
  vec4 scene=vec4(mix(C.r,R.r,R.a),C.g,mix(C.b,B.b,B.a),C.a);
  vec4 haze=vec4(0.);
  for(int i=0;i<8;i++){
    float a=float(i)*.785398;
    vec2 delta=vec2(cos(a),sin(a))*frost*12.;
    haze+=sampleAt(loc+delta);
  }
  scene=mix(scene,haze/8.,frost*.84);
  vec2 lamp=normalize(vec2(cos(lightAngle),sin(lightAngle))+pointer*.49);
  float facing=abs(dot(n,lamp));
  float glint=pow(facing,5.)+.17*pow(1.-facing,7.);
  float sharp=exp(-abs(d+2.2)*.51);
  float streak=pow(.5+.5*cos(2.6*st.x+1.59*st.y+.65*phase+pointer.x),9.);
  float highlight=gloss*(glint*(.67*sharp+.33*bevel)+.17*streak+.29*sharp);
  float film=density*(.082+frost*.21+.13*(.5-.5*st.y))+.13*bevel;
  float a=clamp(film+highlight,0.,.97);
  vec3 coat=mix(tint,vec3(1.),clamp(highlight+.28*bevel,0.,1.));
  // Compose premultiplied values only. Unknown transparent pixels contribute
  // zero radiance. The outer sample still retains independent Fresnel highlights.
  vec3 rgb=coat*a+scene.rgb*scene.a*(1.-a);
  float opacity=a+scene.a*(1.-a);
  gl_FragColor=vec4(rgb,opacity)*cover;
}
`
export default function glass({shared,shaderPass,fit,face,tau}) {
  const uniforms=Object.fromEntries('backing frame origin axisX axisY extent pointer tint radius warp gloss dispersion phase frost thickness density lightAngle ripples'.split(' ').map(k=>[k,{value:0}]))
  const pass=shaderPass(T,shared,fragment,uniforms)
  let texture
  return {dispose(){texture?.dispose();pass.dispose()},draw({ctx,p,u,pointer,width,height}) {
    const phase=u*tau,x=pointer.x*p.tilt*.01,y=pointer.y*p.tilt*.01
    ctx.translate(34*x,26*y)
    ctx.rotate(x*.045+y*.034)
    const mat=ctx.getTransform()
    if(!texture) {
      texture=new T.CanvasTexture(ctx.canvas)
      texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
      texture.colorSpace=T.NoColorSpace
    }
    texture.needsUpdate=true
    const values={backing:texture,frame:new T.Vector2(width,height),origin:new T.Vector2(mat.e,mat.f),
      axisX:new T.Vector2(mat.a,mat.b),axisY:new T.Vector2(mat.c,mat.d),
      extent:new T.Vector2(p.width*.5,p.height*.5),pointer:new T.Vector2(x,y),
      tint:new T.Color(p.color).convertLinearToSRGB(),radius:Math.min(p.radius,p.height/2),warp:p.refract,thickness:p.thickness,
      density:p.film*.01,lightAngle:p.lightAngle*Math.PI/180,ripples:p.ripples*.01,
      gloss:p.light*.01,dispersion:p.dispersion*.01,phase,frost:p.frost*.01}
    for(const k of Object.keys(values))uniforms[k].value=values[k]
    pass.render(ctx,1040,580)
    ctx.translate(9*x,7*y)
    const safeInset=Math.max(51,p.radius*.47)
    const left=-p.width/2+safeInset
    const half=p.height/2,markY=-half+82
    const lineY=half-58
    const center=Math.min(half-142,Math.max(0,half-92-p.size*.55))
    ctx.fillStyle=p.accent;ctx.strokeStyle=p.accent
    const m=fit(ctx,p.text,p.font,Math.min(p.size,p.height*.33),p.weight,p.width-safeInset*2-6)
    ctx.fillText(p.text,left,center+m.baseline)
    ctx.font=face(p.font,p.subtitleSize,500)
    ctx.letterSpacing=p.tracking+'px'
    ctx.fillText(p.subtitle,left+2,lineY,p.width-safeInset*2-8)
    ctx.letterSpacing='0px'
    ctx.save()
    if(!p.showMark){ctx.restore();return}
    ctx.translate(left+28,markY)
    for(let i=0;i<4;i++) {
      ctx.lineWidth=3.5;ctx.rotate(.68+phase*.011)
      ctx.beginPath();ctx.ellipse(0,0,32,15,0,0,tau);ctx.stroke()
    }
    ctx.restore()
    ctx.translate(-left-25,markY)
    ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round'
    ctx.beginPath();ctx.moveTo(-15,15);ctx.lineTo(15,-15);ctx.lineTo(-11,-15);ctx.moveTo(15,-15);ctx.lineTo(15,11);ctx.stroke()
  }}
}

