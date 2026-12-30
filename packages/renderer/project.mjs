import {fitClip} from './motion.mjs'
export const keyOf=m=>m.id+'@'+m.version
// Cross-boundary copies never carry inactive image/model bytes. In-memory
// documents and recovery drafts retain the originals for undo and reuse.
export function pruneAssets(project,resolve,visibleOnly=true) {
  const layers=project.layers.filter(l=>!visibleOnly||l.visible)
  const assets={}
  if(project.backgroundMode==='image'&&project.assets?.backdrop)assets.backdrop=project.assets.backdrop
  if(project.assets?.model&&layers.some(l=>resolve?resolve(keyOf(l))?.inputs?.includes('model'):l.id==='scene.product-orbit'))
    assets.model=project.assets.model
  return {...project,layers,assets}
}
export const defaults=m=>Object.fromEntries(Object.entries(m.parameterSchema).map(([k,v])=>[k,v.default]))
export const curveNames={sweep:'指针环绕',click:'弹性点击',scroll:'平滑滚动',still:'居中静止'}
export function makeLayer(manifest,uid='layer-1',duration=manifest.defaultDuration,params={}) {
  return {uid,id:manifest.id,version:manifest.version,params:{...defaults(manifest),...params},
    seed:manifest.seed,position:{x:0,y:0},scale:1,opacity:1,start:0,end:duration,visible:true,
    triggerCurve:manifest.supportedTriggers.includes('scroll')?'scroll':manifest.supportedTriggers.includes('click')?'click':'sweep'}
}
export function projectOf(manifest,params={}) {
  return {schemaVersion:1,name:manifest.name,canvasSize:{width:1920,height:1080},
    timeline:{duration:manifest.defaultDuration,fps:manifest.fps},layers:[makeLayer(manifest,'layer-1',manifest.defaultDuration,params)],
    backgroundMode:'transparent',backgroundColor:'#08090e',assets:{}}
}
export function resizeDuration(project,duration,mode='loop') {
  const old=project.timeline.duration
  if(old===duration)return {...project,timeline:{...project.timeline}}
  if(mode==='stretch')return stretch(project,duration)
  const timeline={...project.timeline,duration}
  const area=timeline.workArea
  if(area){
    if(area[0]>=duration)delete timeline.workArea
    else timeline.workArea=[area[0],Math.min(duration,area[1])]
  }
  const layers=project.layers.map(l=>{
    // Shortening only moves the composition boundary. An extended timeline
    // can recover a clipped layer, its keyframes and its original source clock.
    if(duration<=old||l.end<old-1e-6||l.end>=duration||mode==='trim'||l.locked)return l
    return fitClip(l,l.start,duration,mode)
  })
  return {...project,timeline,layers}
}
// Rebase a selected interval on zero. sourceOffset advances the source clock,
// including scripted triggers and keyframes, by the part sliced off the left.
export function outputSelection(project,layerUid,range,resolve) {
  const [a,b]=range||[0,project.timeline.duration]
  if(a<0||b>project.timeline.duration+1e-5||b-a<.1-1e-8)throw Error('输出区间需在画布内，至少保留 0.1 秒')
  const selected=project.layers.filter(l=>(layerUid?l.uid===layerUid:l.visible)&&l.start<b&&l.end>a)
  if(!selected.length)throw Error('所选时间没有可见图层，请调整范围或取消独览')
  const layers=selected.map(l=>{
    const clip={...l,visible:true}
    if(!range)return clip
    const lo=Math.max(a,l.start),hi=Math.min(b,l.end)
    return {...fitClip(clip,lo-a,hi-a,l.playback||'hold'),sourceOffset:(l.sourceOffset||0)+lo-l.start}
  })
  const timeline={duration:Math.max(.1,b-a),fps:project.timeline.fps}
  return pruneAssets({...project,layers,timeline},resolve)
}
export function stretch(project,duration) {
  const factor=duration/project.timeline.duration
  const timeline={...project.timeline,duration}
  if(timeline.workArea)timeline.workArea=timeline.workArea.map(t=>t*factor)
  return {...project,timeline,layers:project.layers.map(l=>{
    const next={...l,start:l.start*factor,end:l.end*factor}
    if(l.sourceDuration)next.sourceDuration=l.sourceDuration*factor
    if(l.sourceOffset)next.sourceOffset=l.sourceOffset*factor
    if(l.motion){
      next.motion={...l.motion}
      for(const k of ['delay','attack','release'])if(l.motion[k]!=null)next.motion[k]=Math.min(k==='delay'?300:3000,next.motion[k]*factor)
    }
    return next
  })}
}
export function migrate(data) {
  if(data?.schemaVersion===1)return structuredClone(data)
  if(data?.schemaVersion===0 && Array.isArray(data.layers)) {
    return {schemaVersion:1,name:data.name,canvasSize:{width:data.width,height:data.height},timeline:{fps:data.fps,duration:data.duration},
      layers:data.layers.map(l=>({visible:true,triggerCurve:'sweep',...l})),
      backgroundMode:'transparent',backgroundColor:'#08090e',assets:{}}
  }
  throw Error('不支持的方案版本，请先导出 v1 JSON')
}
export function estimate(settings) {
  const {width,height,fps,duration,loops,format}=settings
  const framesPerLoop=Math.max(1,Math.round(duration*fps))
  const totalFrames=framesPerLoop*loops
  const frameBytes=width*height*4
  return {framesPerLoop,totalFrames,bytesPerFrame:frameBytes,
    memory:frameBytes*8,disk:Math.ceil(frameBytes*totalFrames*(format==='mp4'?.075:format==='png'?1.02:.52))}
}

