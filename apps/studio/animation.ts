import {useSyncExternalStore} from 'react'
import {editAt,fields,sourceTime,timeOfKey,writeKey,deleteKey,valueAt} from '../../packages/renderer/motion.mjs'
import type {Layer,Manifest,Key,ParamValue,PatchLayer} from './types'

// Canvas events stay at display frequency. Sliders and curve readouts may
// subscribe without invalidating the project or rebuilding a frame.
export function createClock(){
  const subs=new Set<()=>void>()
  let time=0,snapshot=0,last=0,focus=''
  const signal=()=>subs.forEach(fn=>fn())
  return {
    subscribe(fn:()=>void){subs.add(fn);return ()=>{subs.delete(fn)}},
    read:()=>snapshot,time:()=>time,
    update(t:number,playing=false){
      time=t
      if(playing&&performance.now()-last<70)return
      last=performance.now()
      if(snapshot!==t){snapshot=t;signal()}
    },
    focus:()=>focus,select(k:string){focus=k;signal()},
    seek:(_t:number)=>{},pause:()=>{},play:()=>{},playing:()=>false
  }
}
export type Clock=ReturnType<typeof createClock>
const none=()=>()=>{}
export const useTime=(clock:Clock,active=true)=>useSyncExternalStore(active?clock.subscribe:none,active?clock.read:()=>0)
export const useFocus=(clock:Clock)=>useSyncExternalStore(clock.subscribe,clock.focus)
export const limits=fields as unknown as Record<string,[string,number,number,number,number,string]>
export function labelOf(key:string,m:Manifest){return limits[key]?.[0]||m.parameterSchema[key.slice(7)]?.label||key}
export function currentKey(l:Layer,key:string,time:number){
  if(time<l.start-1e-6||time>l.end+1e-6)return undefined
  return l.tracks?.[key]?.find(k=>Math.abs(timeOfKey(l,k.at,time)-time)<.0001)
}
export function propertyEdit(clock:Clock,layer:Layer,key:string,value:ParamValue,edit:PatchLayer){
  if(layer.locked)return
  const time=clock.time()
  if(layer.tracks?.[key]?.length){
    clock.pause()
    clock.select(key)
    if(time<layer.start||time>layer.end)clock.seek(Math.max(layer.start,Math.min(layer.end,time)))
  }
  edit(editAt(layer,key,value,clock.time()),layer.uid+'-field-'+key+'-'+(layer.tracks?.[key]?clock.time():0))
}
export function removeKey(layer:Layer,key:string,k:Key){
  const next=deleteKey(layer,key,k.at) as Layer
  // A last key becomes the static value the user was looking at.
  return next.tracks?.[key]?next:editAt(next,key,k.value,0) as Layer
}
export const quantize=(v:number,min:number,max:number,step:number)=>+Math.max(min,Math.min(max,min+Math.round((v-min)/step)*step)).toFixed(7)
export function toggleKey(clock:Clock,l:Layer,key:string,m:Manifest,edit:PatchLayer) {
  if(l.locked)return
  const t=Math.max(l.start,Math.min(l.end,clock.time()))
  clock.seek(t);clock.select(key)
  const exists=currentKey(l,key,t)
  if(exists){edit(removeKey(l,key,exists));return}
  let v=valueAt(l,key,t,m.parameterSchema)
  const def=m.parameterSchema[key.slice(7)]
  if(key.startsWith('params.')&&def?.type==='number')v=quantize(v,def.min!,def.max!,def.step!)
  edit(writeKey(l,key,sourceTime(l,t),v))
}
export function retime(l:Layer,start:number,end:number):Layer{
  const k=(end-start)/(l.end-l.start)
  const clip={...l,start,end}
  if(l.sourceDuration)clip.sourceDuration=l.sourceDuration*k
  if(l.sourceOffset)clip.sourceOffset=l.sourceOffset*k
  if(!l.motion)return clip
  const motion={...l.motion}
  for(const n of ['delay','attack','release'] as const)if(motion[n]!=null)motion[n]=Math.min(n==='delay'?300:3000,motion[n]!*k)
  return {...clip,motion}
}
