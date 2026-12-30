import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export default function depthCard({shared,acquireGPU,releaseTree,canvas,face,fit,gradient,color,blend,seeded,tau}) {
  const gpu=acquireGPU(T,shared),scene=new T.Scene(),root=new T.Group()
  const camera=new T.PerspectiveCamera(38,16/9,.1,5000)
  camera.position.set(0,0,1080)
  scene.add(root)
  function mesh(geo,mat,x=0,y=0,z=0) {
    const o=new T.Mesh(geo,mat)
    o.position.set(x,y,z);root.add(o);return o
  }
  const w=735,h=449
  const plate=mesh(new RoundedBoxGeometry(w,h,32,5,15.6),new T.MeshStandardMaterial({metalness:.35,roughness:.34}))
  function decal(z) {
    const source=canvas(w*2,h*2)
    const c=source.getContext('2d')
    c.scale(2,2)
    const map=new T.CanvasTexture(source)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const o=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,0,z)
    return {o,c,map}
  }
  const art=decal(17),print=decal(25),shine=decal(26)
  art.o.renderOrder=1;shine.o.renderOrder=2;print.o.renderOrder=3
  let last=''
  function textures(p,seed) {
    const c=art.c,rand=seeded(seed)
    c.clearRect(0,0,w,h);c.save();c.beginPath();c.roundRect(0,0,w,h,14);c.clip()
    c.fillStyle=gradient(c,0,0,w,h,[[0,blend(p.color,'#070B32',.53)],[.62,p.color],[1,blend(p.color,p.accent,.36)]])
    c.fillRect(0,0,w,h)
    c.fillStyle=p.letters
    for(let i=0;i<380;i++) {
      c.globalAlpha=rand()*.79
      c.beginPath();c.arc(rand()*w,rand()*h,rand()**3*1.55+.18,0,tau);c.fill()
    }
    c.globalAlpha=1
    for(let line=0;line<46;line++) {
      c.strokeStyle=color(p.accent,.13+.19*line/46)
      c.lineWidth=1.4
      c.beginPath()
      for(let x=0;x<=w;x+=4)c.lineTo(x,321+line*4.7+44*Math.sin(x*.006-.84+line*.007)+22*Math.sin(x*.014+line*.27))
      c.stroke()
    }
    c.lineWidth=1.8;c.strokeStyle=color(p.letters,.38)
    c.beginPath();c.roundRect(12,12,w-24,h-24,13);c.stroke()
    c.restore();art.map.needsUpdate=true
    const label=print.c
    label.clearRect(0,0,w,h)
    label.fillStyle=p.letters
    label.font=face('space',17,500);label.letterSpacing='4px'
    label.fillText(p.subtitle,51,65,400)
    label.letterSpacing='0px'
    label.fillRect(53,90,55,2)
    const metric=fit(label,p.text,p.font,p.size,p.weight,490)
    label.fillText(p.text,45,309+metric.baseline)
    label.font=face('space',17,500)
    label.fillText(p.serial,53,397,430)
    for(let i=0;i<30;i++)label.fillRect(535+i*4.8,381,rand()*2.7+.4,19)
    print.map.needsUpdate=true
    const gl=shine.c
    gl.clearRect(0,0,w,h)
    gl.save();gl.beginPath();gl.roundRect(0,0,w,h,18);gl.clip()
    gl.fillStyle=gradient(gl,0,0,w,h,[[0,'#FFFFFF40'],[.46,'#FFFFFF00'],[.5,'#FFFFFF28'],[.58,'#FFFFFF00'],[1,'#FFFFFF20']])
    gl.fillRect(0,0,w,h);gl.restore()
    shine.map.needsUpdate=true
  }
  const sphere=mesh(new T.SphereGeometry(90,64,48),new T.MeshStandardMaterial({roughness:.32,metalness:.22}),157,49,96)
  const ring=mesh(new T.TorusGeometry(132,2.8,12,166),new T.MeshStandardMaterial({metalness:.25,roughness:.36}),157,49,90)
  const moon=mesh(new T.SphereGeometry(13,32,24),new T.MeshStandardMaterial({roughness:.23}),0,0,0)
  const key=new T.DirectionalLight('#FFEDF7',3.2);key.position.set(-2,4,2)
  const kick=new T.DirectionalLight('#BAB6FF',2.6);kick.position.set(2,1,-2)
  scene.add(new T.HemisphereLight('#F6F2FF','#4E3372',1.4),key,kick)
  return {dispose(){releaseTree(scene);gpu.dispose()},draw({ctx,p,pointer,u,seed}) {
    const hash=[p.text,p.subtitle,p.font,p.size,p.color,p.accent,p.letters,p.weight,p.serial,seed].join(',')
    if(last!==hash){textures(p,seed);last=hash}
    const x=pointer.x,y=pointer.y,spread=p.depth/100
    root.rotation.set(y*p.tilt*.01745,x*p.tilt*.01745,-x*.045,'YXZ')
    plate.material.color.set(p.color)
    sphere.material.color.set(p.accent)
    key.color.set(p.keyColor)
    sphere.scale.setScalar(p.planet*.01);ring.scale.setScalar(p.orbitSize/132)
    ring.material.color.set(p.letters)
    moon.material.color.set(p.letters)
    const z=164+39*spread
    sphere.position.set(136+x*19*spread,45-y*10*spread,z)
    ring.position.copy(sphere.position)
    ring.rotation.set(1.23,.09*Math.cos(u*tau),.47+.17*Math.sin(u*tau),'ZYX')
    const a=u*tau*p.rotation
    moon.position.set(p.orbitSize*Math.cos(a),p.orbitSize*Math.sin(a),0).applyEuler(ring.rotation).add(sphere.position)
    print.o.position.set(-x*23*spread,y*21*spread,17+spread*44)
    shine.o.visible=p.shine
    shine.o.position.set(x*4,y*4,19)
    shine.o.material.opacity=.46+.4*(1-y)
    ctx.shadowColor=color('#05041B',p.shadow*.01)
    const mat=ctx.getTransform(),unit=Math.hypot(mat.a,mat.b)
    ctx.shadowBlur=p.shadowSize*unit
    ctx.shadowOffsetY=22*unit
    gpu.render(ctx,scene,camera)
  }}
}

