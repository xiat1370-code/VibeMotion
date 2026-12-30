// A single transparent WebGL surface per player, reused by all GPU layers.
export function acquireGPU(T,shared) {
  let slot=shared.get('webgl2')
  if(!slot) {
    const canvas=document.createElement('canvas')
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true,
      preserveDrawingBuffer:true,powerPreference:'low-power',depth:true,stencil:false})
    if(!context)throw Error('该图层需要 WebGL 2。请关闭 CPU 兼容模式，或改用支持硬件加速的浏览器。')
    const renderer=new T.WebGLRenderer({canvas,context,alpha:true,premultipliedAlpha:true,
      preserveDrawingBuffer:true,antialias:true})
    renderer.setClearColor(0x000000,0)
    renderer.setPixelRatio(1)
    renderer.debug.onShaderError=(gl,program,vs,fs)=>{
      throw Error('着色器编译失败 '+[gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join(' '))
    }
    // Drawing a WebGL canvas directly into the composition may promote its
    // 2D backing store. On Chromium this changed antialiasing across seeks
    // even for later Canvas-only scenes. Keep that transfer off the stage.
    const offscreen=typeof OffscreenCanvas==='function'
    const bridge=offscreen?new OffscreenCanvas(1,1):document.createElement('canvas')
    const transfer=bridge.getContext('2d',{alpha:true,willReadFrequently:true,colorSpace:'srgb'})
    const fallback=offscreen?null:document.createElement('canvas')
    const pixels=fallback?.getContext('2d',{alpha:true,willReadFrequently:true,colorSpace:'srgb'})
    if(!transfer||(!offscreen&&!pixels)){
      renderer.dispose();renderer.forceContextLoss()
      throw Error('无法为 WebGL 图层创建合成缓冲区')
    }
    slot={renderer,refs:0,blit(ctx,width,height){
      const w=canvas.width,h=canvas.height
      if(bridge.width!==w||bridge.height!==h){
        bridge.width=w;bridge.height=h
        if(fallback){fallback.width=w;fallback.height=h}
      }
      transfer.clearRect(0,0,w,h)
      transfer.drawImage(canvas,0,0)
      if(pixels)pixels.putImageData(transfer.getImageData(0,0,w,h),0,0)
      ctx.drawImage(fallback||bridge,-width/2,-height/2,width,height)
    },dispose(){
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.width=canvas.height=bridge.width=bridge.height=1
      if(fallback)fallback.width=fallback.height=1
    }}
    shared.set('webgl2',slot)
  }
  slot.refs++
  let released=false
  return {
    render(ctx,scene,camera,width=1280,height=720,tone=false) {
      const renderer=slot.renderer,c=renderer.domElement
      if(renderer.getContext().isContextLost())throw Error('WebGL 上下文丢失，请降低预览画质并重新载入。')
      const tr=ctx.getTransform()
      const density=Math.min(4096/Math.max(width,height),Math.hypot(tr.a,tr.b))
      const w=Math.max(1,Math.round(width*density)),h=Math.max(1,Math.round(height*density))
      if(c.width!==w||c.height!==h)renderer.setSize(w,h,false)
      renderer.toneMapping=tone?T.ACESFilmicToneMapping:T.NoToneMapping
      renderer.outputColorSpace=T.SRGBColorSpace
      renderer.toneMappingExposure=1
      renderer.setClearColor(0x000000,0);renderer.clear(true,true,true)
      renderer.render(scene,camera)
      slot.blit(ctx,width,height)
    },
    dispose() {
      if(released)return
      released=true
      if(--slot.refs===0){slot.dispose();shared.delete('webgl2')}
    }
  }
}
// Legacy shaders normally ask for an implicit texture LOD. A one-level
// CanvasTexture with identical min/mag filters has no mip chain, so sample
// level zero explicitly. This also avoids derivatives across divergent
// fragment branches/loop exits near the edge of a refractive surface.
const canvasSampling=`
#ifdef texture2D
#undef texture2D
#endif
vec4 vmCanvasAt(sampler2D src, vec2 uv){return textureLod(src,uv,0.0);}
vec4 vmCanvasAt(sampler2D src, vec2 uv, float bias){return textureLod(src,uv,0.0);}
#define texture2D vmCanvasAt
`
export function shaderPass(T,shared,fragmentShader,uniforms) {
  const gpu=acquireGPU(T,shared)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,4)
  camera.position.z=1
  const geometry=new T.PlaneGeometry(2,2)
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:'varying vec2 vUv; void main(){vUv = uv; gl_Position = vec4(position.xy,0.0,1.0);}',
    fragmentShader,depthTest:false,depthWrite:false,blending:T.NoBlending
  })
  scene.add(new T.Mesh(geometry,material))
  const legacySampling=/\btexture2D\s*\(/.test(fragmentShader)
  let baseLevel=false
  function render(ctx,w,h){
    if(legacySampling){
      const textures=Object.values(uniforms).map(u=>u.value).filter(v=>v?.isTexture)
      const fixed=textures.length>0&&textures.every(t=>t.isCanvasTexture&&!t.generateMipmaps&&
        !t.mipmaps?.length&&t.minFilter===t.magFilter)
      if(fixed!==baseLevel){
        baseLevel=fixed
        material.fragmentShader=(fixed?canvasSampling:'')+fragmentShader
        material.needsUpdate=true
      }
    }
    gpu.render(ctx,scene,camera,w,h)
  }
  return {render,dispose(){geometry.dispose();material.dispose();scene.clear();gpu.dispose()}}
}
export function releaseTree(group) {
  const resources=new Set()
  group.traverse(o=>{
    if(o.geometry)resources.add(o.geometry)
    for(const m of o.material?[o.material].flat():[]){
      for(const v of Object.values(m))if(v?.isTexture)resources.add(v)
      resources.add(m)
    }
  })
  for(const r of resources)r.dispose()
  group.clear()
}

