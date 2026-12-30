import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Original palm-sized sound controller. Geometry is in local studio units.
export default function product({shared,acquireGPU,releaseTree,canvas,face,readGLB,tau,ease}) {
  const gpu=acquireGPU(T,shared),scene=new T.Scene()
  const camera=new T.PerspectiveCamera(27,16/9,.03,100)
  const body=new T.Group(),slot=new T.Group()
  scene.add(body,slot)
  const finish=(color,metalness=.25,roughness=.38)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const shell=finish('#ECEFF4'),ink=finish('#181A21',.52,.32),rim=finish('#8A8E9A',.88,.26)
  const rubber=finish('#24242B',.13,.66),accent=finish('#FF6336',.32,.28),recess=finish('#070708',.03,.48)
  const aluminum=finish('#BFC3CA',.74,.25)
  const mark=new T.MeshBasicMaterial({color:'#F6F3EA'})
  const display=new T.MeshBasicMaterial()
  const surface=canvas(660,312),dc=surface.getContext('2d')
  display.map=new T.CanvasTexture(surface)
  display.map.colorSpace=T.SRGBColorSpace
  function part(geometry,material,x,y,z) {
    const o=new T.Mesh(geometry,material)
    body.add(o);o.position.set(x,y,z)
    return o
  }
  const box=(w,h,d,r,mat,x,y,z)=>part(new RoundedBoxGeometry(w,h,d,3,r),mat,x,y,z)
  function disc(r,h,mat,x,y,z) {
    const o=part(new T.CylinderGeometry(r,r,h,96),mat,x,y,z)
    o.rotation.x=Math.PI/2
    return o
  }
  function hoop(r,thickness,mat,x,y,z){
    return part(new T.TorusGeometry(r,thickness,10,128),mat,x,y,z)
  }
  // Sintered enclosure, seam, front panel, rubber back, feet and vent slots.
  box(3.68,2.28,.88,.28,shell,0,0,0)
  box(3.55,2.16,.47,.18,rubber,0,0,-.295)
  box(3.55,2.15,.29,.14,shell,0,0,.323)
  box(3.24,1.9,.044,.022,ink,0,0,-.529)
  for(let side of [-1,1])for(let j of [-1,1])disc(.11,.075,rubber,side*1.39,j*.73,-.552)
  for(let i=-12;i<=12;i++)box(.039,1.11,.052,.015,rubber,i*.092,0,-.551)
  for(let i=-4;i<=4;i++)box(.019,.30,.042,.009,recess,-1.838,.057+i*.13,.008).rotation.x=1.57
  // Circular encoder: bevel, knurled edge and independent scale.
  const X=.696,Y=.022
  disc(.897,.036,ink,X,Y,.472)
  disc(.843,.06,aluminum,X,Y,.501)
  hoop(.838,.014,rim,X,Y,.535)
  disc(.71,.095,recess,X,Y,.543)
  disc(.635,.252,ink,X,Y,.625)
  disc(.604,.05,rubber,X,Y,.755)
  hoop(.556,.012,rim,X,Y,.779)
  disc(.492,.027,ink,X,Y,.778)
  for(let i=0;i<9;i++)hoop(.17+i*.037,.0048,rubber,X,Y,.792)
  for(let i=0;i<48;i++){
    const a=i*tau/48
    const tick=box(.017,i%4?.046:.091,.02,.004,i<16?accent:ink,X+.773*Math.sin(a),Y+.773*Math.cos(a),.535)
    tick.rotation.z=-a
  }
  const teeth=new T.InstancedMesh(new T.BoxGeometry(.022,.047,.182),rim,96)
  for(let i=0;i<96;i++){
    const a=i*tau/96
    const mat=new T.Matrix4().makeRotationZ(-a)
    mat.setPosition(X+.632*Math.sin(a),Y+.632*Math.cos(a),.632)
    teeth.setMatrixAt(i,mat)
  }
  body.add(teeth)
  const pointer=box(.055,.19,.022,.011,accent,X+.379,Y+.271,.799)
  pointer.rotation.z=-.945
  // Display window, rectangular switches, grille and side thumb-wheel.
  box(1.36,.695,.126,.06,ink,-.878,.483,.495)
  box(1.246,.593,.062,.03,recess,-.878,.483,.543)
  part(new T.PlaneGeometry(1.17,.547),display,-.878,.483,.576)
  for(let k=0;k<3;k++){
    box(.402,.377,.085,.04,ink,-1.334+k*.452,-.169,.488)
    box(.355,.325,.13,.049,k===0?accent:rubber,-1.334+k*.452,-.169,.548)
  }
  disc(.046,.019,mark,-1.334,-.17,.619)
  for(let k=0;k<2;k++)box(.018,.084,.015,.006,mark,-.901+k*.041,-.168,.619)
  box(.084,.084,.015,.007,mark,-.434,-.168,.619)
  const grille=new T.InstancedMesh(new T.CylinderGeometry(.025,.025,.014,12),recess,85)
  for(let k=0;k<85;k++) {
    const mat=new T.Matrix4().makeRotationX(Math.PI/2)
    mat.setPosition(-1.515+(k%17)*.076+(Math.floor(k/17)%2)*.015,-.53-Math.floor(k/17)*.076,.469)
    grille.setMatrixAt(k,mat)
  }
  body.add(grille)
  box(.625,.144,.248,.064,ink,-.89,1.102,.049)
  box(.401,.156,.224,.06,accent,-.94,1.163,.049)
  for(let i=0;i<10;i++)box(.016,.046,.129,.008,accent,-1.092+i*.034,1.233,.049)
  const light=(col,power,x,y,z)=>{
    const lamp=new T.DirectionalLight(col,power)
    lamp.position.set(x,y,z);scene.add(lamp);return lamp
  }
  const key=light('#FFF4E2',2.9,-3.6,6,3),back=light('#C5DCFF',4.5,3.7,2.4,-3.1)
  const fill=light('#E8EFFF',1.25,4,-.8,2.8)
  scene.add(new T.HemisphereLight('#F6F8FF','#9EA6C2',1.65))
  // Analytic softbox map. Never load an HDR image or model over a network.
  const pixels=new Uint8Array(256*128*4)
  for(let y=0;y<128;y++)for(let x=0;x<256;x++) {
    const a=x/256,b=y/128
    const stripe=Math.max(0,Math.cos(a*tau*4+.35))**22
    const c=Math.min(1,.08+.24*b+stripe*.82+Math.exp(-((b-.67)**2)/.0014)*.71)
    pixels.set([c*239,c*245,c*255,255],4*(y*256+x))
  }
  const environment=new T.DataTexture(pixels,256,128)
  environment.mapping=T.EquirectangularReflectionMapping;environment.needsUpdate=true
  scene.environment=environment
  let uri='',labelColor='',userMaterial
  function prepare(layer,assets) {
    if((assets?.model?.uri||'')===uri)return
    const next=assets?.model?.uri||''
    const parsed=next?readGLB(next):null
    releaseTree(slot);slot.scale.setScalar(1);slot.position.set(0,0,0)
    if(parsed){
      userMaterial=finish(layer.params.color)
      userMaterial.side=T.DoubleSide
      function add(n,parent) {
        const g=new T.Group();parent.add(g)
        if(n.matrix)g.applyMatrix4(new T.Matrix4().fromArray(n.matrix))
        else {
          if(n.scale)g.scale.fromArray(n.scale)
          if(n.translation)g.position.fromArray(n.translation)
          if(n.rotation)g.quaternion.fromArray(n.rotation)
        }
        for(const {pos,normal,indices} of n.parts){
          const ge=new T.BufferGeometry()
          ge.setAttribute('position',new T.BufferAttribute(pos,3))
          if(indices)ge.setIndex(new T.BufferAttribute(indices,1))
          if(normal)ge.setAttribute('normal',new T.BufferAttribute(normal,3))
          else ge.computeVertexNormals()
          g.add(new T.Mesh(ge,userMaterial))
        }
        for(const child of n.children)add(child,g)
      }
      for(const node of parsed.nodes)add(node,slot)
      const bounds=new T.Box3().setFromObject(slot)
      const scale=3.12/bounds.getSize(new T.Vector3()).length()
      if(!Number.isFinite(scale)||scale<=0)throw Error('GLB 模型没有有效体积')
      slot.scale.setScalar(scale)
      slot.position.copy(bounds.getCenter(new T.Vector3()).multiplyScalar(-scale))
    }
    body.visible=!parsed;slot.visible=!!parsed;uri=next
  }
  function label(col,text,badge) {
    const cache=JSON.stringify([col,text,badge])
    if(labelColor===cache)return
    labelColor=cache
    dc.fillStyle='#0C1219';dc.fillRect(0,0,660,312)
    dc.font=face('space',53,700);dc.fillStyle='#ECEFE8';dc.fillText(text,34,73,436)
    dc.font=face('space',31,500);dc.fillStyle=col;dc.fillText(badge,513,71,126)
    for(let i=0;i<65;i++){
      const h=7+Math.abs(Math.cos(i*.14)*Math.sin(i*.51)*Math.cos(i*.033))*151
      dc.fillRect(37+i*9,179-h/2,5,h)
    }
    dc.fillStyle='#E2E8EF';dc.fillRect(35,275,440,5);dc.fillStyle=col;dc.fillRect(478,273,117,9)
    display.map.needsUpdate=true
  }
  return {prepare,dispose(){releaseTree(scene);environment.dispose();teeth.dispose();grille.dispose();gpu.dispose()},
    draw({ctx,p,u}){
      label(p.accent,p.text,p.badge)
      key.color.set(p.keyColor);back.color.set(p.rimColor)
      const mat=body.visible?shell:userMaterial
      mat.color.set(p.color);mat.metalness=p.finish*.01;mat.roughness=p.roughness*.01
      accent.color.set(p.accent)
      key.intensity=p.light*.027;back.intensity=p.light*.038*p.rim*.01;fill.intensity=p.light*.012
      scene.environmentIntensity=.96*p.light*.01
      const cycle=ease(p.easing,1-Math.abs(2*u-1))
      const az=p.angle*Math.PI/180+(p.mode==='orbit'?tau*ease(p.easing,u):p.mode==='swing'?(cycle-.36)*1.05:0)
      const tilt=p.elevation*Math.PI/180+Math.sin(u*tau)*.09*p.lift*.01
      const radius=(p.mode==='front'?8.9-1.75*cycle:8.12)*90/p.zoom
      camera.position.set(Math.sin(az)*Math.cos(tilt)*radius,Math.sin(tilt)*radius,Math.cos(az)*Math.cos(tilt)*radius)
      camera.lookAt(0,0,0)
      camera.rotateZ(p.roll*Math.PI/180)
      gpu.render(ctx,scene,camera,1280,720,true)
    }}
}

