import * as T from 'three'

const vertex=`
varying vec3 nrm,eye;
uniform float tube;
void main(){
  vec3 local=position+normal*(tube-.30);
  vec4 v=modelViewMatrix*vec4(local,1.);
  eye=-v.xyz;
  nrm=normalMatrix*normal;
  gl_Position=projectionMatrix*v;
}`
const fragment=`
varying vec3 nrm,eye;
uniform vec3 albedo,rim,key;
uniform float sharp,light;
float box(float x,float position,float width,float softness){
  return 1.-smoothstep(width,width+softness,abs(x-position));
}
void main(){
  vec3 n=normalize(nrm),v=normalize(eye),r=reflect(-v,n);
  float edge=pow(1.-clamp(dot(n,v),0.,1.),2.);
  float y=r.y+.14*r.x;
  float a=.016+.24*(1.-sharp);
  float strip=box(y,.48,.115,a)*(.45+smoothstep(-.88,.3,r.z)*.55);
  float thin=box(y,-.38,.024,a*.54);
  float side=box(r.x-.21*r.y,-.63,.079,a)*smoothstep(-.9,.45,r.z);
  float top=box(r.z+.13*r.y,.62,.06,a)*max(0.,n.y);
  float rimLight=smoothstep(.61,.99,r.x+.21*r.z);
  float shade=.085+.47*smoothstep(-.6,.85,y)+.12*sin(5.2*r.y+1.7*r.z);
  vec3 c=albedo*shade+rim*(edge*.67+rimLight*.85+.35*thin);
  c+=key*(strip*.93+thin*.39+side*.91+top*.81+.16*edge);
  c+=vec3(.075,.065,.12)*smoothstep(-1.,.05,n.z);
  gl_FragColor=vec4(clamp(c*light,0.,1.),1.);
}`
export default function chromeKnot({shared,acquireGPU,releaseTree,tau}){
  const gpu=acquireGPU(T,shared),scene=new T.Scene()
  const camera=new T.PerspectiveCamera(36,16/9,.1,32)
  const uniforms=Object.fromEntries(['tube','albedo','key','rim','light','sharp'].map(n=>[n,{value:0}]))
  const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment})
  const mesh=new T.Mesh(new T.BufferGeometry(),mat)
  let previous
  scene.add(mesh)
  const rgb=h=>new T.Color(h).convertLinearToSRGB()
  return {draw({ctx,u,p,pointer}){
    if(p.form!==previous){
      const [a,b]={trefoil:[2,3],cinque:[2,5],weave:[3,4]}[p.form]
      mesh.geometry.dispose()
      mesh.geometry=new T.TorusKnotGeometry(1,.30,336,52,a,b)
      previous=p.form
    }
    uniforms.albedo.value=rgb(p.tone);uniforms.rim.value=rgb(p.rim);uniforms.key.value=rgb(p.key)
    uniforms.sharp.value=p.gloss*.01;uniforms.light.value=p.strength*.012;uniforms.tube.value=p.thickness*.01
    const phase=u*tau,turn=phase*Math.round(p.turns)*(p.reverse?-1:1)
    mesh.rotation.set(p.tilt*tau/360+Math.sin(phase)*.42-pointer.y*p.follow*.009,
      turn+.42+pointer.x*p.follow*.009,.16+Math.cos(phase)*.27,'YXZ')
    camera.position.set(0,0,7.36*100/p.size)
    gpu.render(ctx,scene,camera,1280,720)
  },dispose(){releaseTree(scene);gpu.dispose()}}
}
