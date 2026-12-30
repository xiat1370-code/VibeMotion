import * as math from './math.mjs'
import {evaluate,applyTransform,localPoint} from './motion.mjs'
import * as lettering from './type.mjs'
import { acquireGPU, shaderPass, releaseTree } from './gpu.mjs'
import { readGLB } from './glb.mjs'
import { keyOf, defaults } from './project.mjs'

export function buildRuntime(catalog, fontURI,schemas={}) {
  let loading
  async function fontsReady() {
    if (!loading) loading=(async()=>{
      const font=new FontFace('VM Grotesk','url('+fontURI+') format("woff2")',{weight:'300 700',style:'normal'})
      await font.load()
      document.fonts.add(font)
      await Promise.all(Object.values(math.fonts).map(f=>document.fonts.load('700 52px '+f,'Motion 字型')))
      await document.fonts.ready
    })()
    return loading
  }
  async function mount(canvas,initial,options={}) {
    await fontsReady()
    const ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:true,colorSpace:'srgb'})
    if(!ctx)throw Error('设备未提供可用的 Canvas 2D 上下文')
    let scene, time=0, running=false, ticker=0, epoch=0, disposed=false, revision=0
    let image, imageUri, live, activeLayer, width=canvas.width,height=canvas.height
    let instances=new Map()
    const shared=new Map()
    const release=row=>{
      try{row.effect?.dispose?.()}catch(error){if(options.onError)options.onError(error);else console.error(error)}
    }
    const services={...math,...lettering, shared, options, acquireGPU, shaderPass, releaseTree, readGLB}
    async function setProject(next) {
      if(disposed)return
      const rev=++revision
      const src=next.backgroundMode==='image'?next.assets?.backdrop?.uri:null
      if(next.backgroundMode==='image'&&!src)throw Error('方案缺少背景图')
      if(src&&!/^data:image\/(png|jpeg|webp);base64,/.test(src))throw Error('只接受内嵌静态底图')
      let loaded=image
      if(src && src!==imageUri) {
        loaded=new Image()
        loaded.src=src
        await loaded.decode()
      }
      if(disposed||rev!==revision)return
      const required=new Map(),created=[]
      let committed=false
      try {
        for(const layer of next.layers) {
          const key=keyOf(layer),preset=catalog[key]
          if(!preset)throw Error('未注册的组件版本 '+key)
          if(!layer.visible||(layer.opacity<=0&&!layer.tracks?.opacity))continue
          if(required.has(layer.uid))throw Error('重复图层编号')
          let row=instances.get(layer.uid)
          if(row?.key!==key||(row.effect.prepare&&next.assets?.model?.uri!==scene?.assets?.model?.uri)) {
            row={key,effect:preset(services)}
            created.push(row)
            if(typeof row.effect?.draw!=='function')throw Error(key+' 缺少 draw 方法')
          }
          const preparation=row.effect.prepare?.(layer,next.assets)
          if(preparation?.then)await preparation
          if(disposed||rev!==revision)return
          required.set(layer.uid,row)
        }
        const prev={instances,image,imageUri,scene,time}
        instances=required;image=src?loaded:null;imageUri=src;scene=next
        try {setTime(time)}
        catch(error) {
          instances=prev.instances;image=prev.image;imageUri=prev.imageUri;scene=prev.scene;time=prev.time
          if(scene)try{setTime(time)}catch{pause()}
          throw error
        }
        committed=true
        for(const [id,row] of prev.instances)if(required.get(id)!==row)release(row)
        if(running)epoch=performance.now()-time*1000
      } finally {
        if(!committed)for(const row of created)release(row)
      }
    }
    function setTime(seconds) {
      if(disposed||!scene)return
      const duration=scene.timeline.duration
      time=math.clamp(seconds,0,duration)
      const w=width,h=height
      ctx.resetTransform()
      ctx.globalAlpha=1
      ctx.globalCompositeOperation='source-over'
      ctx.clearRect(0,0,w,h)
      if(scene.backgroundMode!=='transparent') {
        ctx.fillStyle=scene.backgroundColor
        ctx.fillRect(0,0,w,h)
        if(image&&scene.backgroundMode==='image') {
          const z=Math.max(w/image.width,h/image.height)
          ctx.drawImage(image,(w-image.width*z)/2,(h-image.height*z)/2,image.width*z,image.height*z)
        }
      }
      // Layer coordinates are proportional to the whole frame. Draw units
      // use a 1280x720 title-safe rectangle with a centred origin.
      const unit=Math.min(w/1280,h/720)
      for(const raw of scene.layers) {
        if(!raw.visible||time<raw.start||time>raw.end||(time===raw.end&&time!==duration))continue
        const slot=instances.get(raw.uid)
        if(!slot)continue
        const state=evaluate(raw,time,schemas[slot.key])
        if(!state||state.layer.opacity<=0)continue
        const {layer,phase,span,t}=state
        const p=layer.params
        const useLive=live&&layer.motion?.trigger!=='timeline'&&(!activeLayer||activeLayer===layer.uid)
        const pointer=useLive?{...live,live:true}:math.sampleCurve(layer.triggerCurve,phase)
        if(!useLive&&(Array.isArray(layer.triggerCurve)||layer.triggerCurve==='still'))pointer.scripted=true
        ctx.save()
        try {
          applyTransform(ctx,layer,w,h)
          if(layer.blend)ctx.globalCompositeOperation=layer.blend
          ctx.globalAlpha=layer.opacity
          slot.effect.draw({ctx,p,t,u:phase,duration:span,pointer,seed:layer.seed,
            width:w,height:h,unit,layer,scene})
        } finally { ctx.restore() }
      }
      options.onFrame?.(time)
      return canvas
    }
    let nextDraw=0
    function tick(stamp) {
      if(!running||disposed)return
      try {
        const now=Math.max(0,(stamp-epoch)/1000),d=scene.timeline.duration
        const area=options.workArea&&scene.timeline.workArea
        const start=area?area[0]:0,end=area?area[1]:d
        if(now>=end&&options.loop===false) {setTime(end);pause();return}
        // Only the interactive workbench requests a presentation cap. Offline
        // setTime(), editor scrubbing and standalone pages stay frame-exact.
        if(!options.previewFps||stamp>=nextDraw-1){
          setTime(now>=end?start+math.mod(now-start,end-start):now)
          if(options.previewFps){
            const period=1000/options.previewFps
            nextDraw=(nextDraw>stamp-period?nextDraw:stamp)+period
          }
        }
        ticker=requestAnimationFrame(tick)
      }catch(error){pause(); if(options.onError)options.onError(error);else throw error}
    }
    function pause() {
      running=false
      cancelAnimationFrame(ticker)
    }
    function play() {
      if(disposed||running||options.offline)return
      const area=options.workArea&&scene.timeline.workArea
      if(area&&(time<area[0]||time>=area[1]))time=area[0]
      else if(time>=scene.timeline.duration)time=0
      epoch=performance.now()-time*1000
      nextDraw=0
      running=true
      ticker=requestAnimationFrame(tick)
    }
    function resize(w,h,dpr=1) {
      if(disposed)return
      width=canvas.width=Math.max(1,Math.round(w*dpr))
      height=canvas.height=Math.max(1,Math.round(h*dpr))
      setTime(time)
    }
    function dispose() {
      if(disposed)return
      pause();disposed=true;revision++
      for(const row of instances.values())release(row)
      instances.clear()
      for(const item of shared.values())item?.dispose?.()
      shared.clear();image=null;scene=null
      ctx.clearRect(0,0,width,height)
    }
    try {await setProject(initial)}
    catch(e){dispose();throw e}
    return {play,pause,resize,dispose,setProject,
      setParams:(params,id=scene.layers[0].uid)=>setProject({...scene,layers:scene.layers.map(l=>l.uid===id?{...l,params:{...l.params,...params}}:l)}),
      setTime(seconds){if(running)epoch=performance.now()-seconds*1000;return setTime(seconds)},
      renderFrame:setTime,
      setPointer(value,uid){live=value;activeLayer=uid;if(!running)setTime(time)},
      at(uid){const l=scene.layers.find(l=>l.uid===uid)||scene.layers[0];return evaluate(l,time,schemas[keyOf(l)])?.layer},
      get time(){return time},get playing(){return running},get project(){return scene}}
  }
  return {mount,fontsReady,defaults,keys:Object.keys(catalog)}
}

export function bindInteractions(canvas,player,choices={}) {
  const abort=new AbortController(),signal=abort.signal
  const point={x:0,y:0,press:0,scroll:0}
  const selected=()=>typeof choices.layer==='function'?choices.layer():choices.layer
  const modes=()=>typeof choices.triggers==='function'?choices.triggers():choices.triggers||[]
  function update() {player.setPointer({...point},selected())}
  let swipe,pressed=false
  function activate(){
    canvas.dispatchEvent(new CustomEvent('vibemotion:activate',{bubbles:true,detail:{uid:selected()||player.project.layers[0].uid}}))
  }
  function isHit(e){
    const r=canvas.getBoundingClientRect()
    const layer=player.at(selected())
    if(!layer?.visible||layer.motion?.trigger==='timeline'||layer.opacity<=0||player.time<layer.start||player.time>=layer.end)return false
    const {x:px,y:py}=localPoint(layer,r,e.clientX,e.clientY)
    return Math.abs(px)<(layer.params.width||590)*.5+74&&Math.abs(py)<134
  }
  function move(e) {
    if(swipe&&modes().includes('scroll')){
      point.scroll=math.clamp(swipe.scroll+(swipe.y-e.clientY)/Math.max(140,canvas.clientHeight*.88))
      update()
    }
    if(!modes().includes('hover')&&!modes().includes('click'))return
    const box=canvas.getBoundingClientRect()
    const layer=player.at(selected())
    if(!layer||layer.motion?.trigger==='timeline')return
    const pos=localPoint(layer,box,e.clientX,e.clientY)
    const unit=Math.min(box.width/1280,box.height/720)
    point.x=math.clamp(pos.x*unit*2/box.width,-1,1)
    point.y=math.clamp(pos.y*unit*2/box.height,-1,1)
    update()
  }
  function clear(){point.press=0;pressed=false;swipe=null;player.setPointer(null)}
  canvas.addEventListener('pointermove',move,{signal})
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    if(modes().includes('scroll')){swipe={scroll:point.scroll,y:e.clientY};canvas.setPointerCapture(e.pointerId)}
    pressed=modes().includes('click')&&isHit(e)
    if(pressed)canvas.setPointerCapture(e.pointerId)
    point.press=pressed?1:0;move(e)
  },{signal})
  canvas.addEventListener('pointerup',e=>{
    if(pressed&&isHit(e))activate()
    point.press=0;pressed=false;move(e);swipe=null
    if(e.pointerType==='touch'&&!modes().includes('scroll'))clear()
  },{signal})
  canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'||!modes().includes('scroll'))clear()},{signal})
  canvas.addEventListener('pointercancel',clear,{signal})
  canvas.addEventListener('keydown',e=>{
    if(modes().includes('click')&&['Enter',' '].includes(e.key)){
      e.preventDefault();e.stopPropagation()
      const layer=player.at(selected())
      if(!layer?.visible||layer.motion?.trigger==='timeline'||layer.opacity<=0||player.time<layer.start||player.time>=layer.end)return
      if(!e.repeat)activate()
      point.press=1;point.x=0;point.y=0;update()
    }else if(modes().includes('scroll')&&['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();point.scroll=math.clamp(point.scroll+(e.key==='ArrowDown'?.08:-.08));update()
    }else if(e.key==='Escape')clear()
  },{signal})
  canvas.addEventListener('keyup',e=>{if(modes().includes('click')&&['Enter',' '].includes(e.key))clear()},{signal})
  canvas.addEventListener('blur',clear,{signal})
  canvas.addEventListener('wheel',e=>{
    if(!modes().includes('scroll'))return
    e.preventDefault();point.scroll=math.clamp(point.scroll+e.deltaY*.0012);update()
  },{signal,passive:false})
  return ()=>abort.abort()
}

