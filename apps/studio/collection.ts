import {useCallback,useEffect,useState} from 'react'
import {api,errorText,refKey} from './shared'
import type {LibraryData,Manifest,Notify,Scene} from './types'

export type Source={kind:string;label:string;license:string;signature:string;warnings:string[]}
export type Revision={rev:number;created:string;ref?:string;note:string;seconds?:number;layers?:string[];source:Source}
export type Entry=Revision&{
  id:string;kind:'component'|'variant'|'project'|'reference';modified:string
  name:string;folder:string;category:string;tags:string[];notes:string;star:boolean;archived:boolean;thumbnail:boolean
}
export type CollectionData={items:Entry[];folders:string[];favorites:string[]}
export const tagsOf=(s:string)=>[...new Set(s.split(/[,，、\n]/).map(v=>v.trim()).filter(Boolean))]
export const collection=<T>(op:string,options={})=>api<T>('collection',{op,...options})
export const emptyCollection:CollectionData={items:[],folders:[],favorites:[]}
export const labelOf={component:'导入组件',variant:'变体',project:'组合',reference:'参考'}
export const match=(entry:Entry,query:string)=>{
  const haystack=[entry.name,entry.ref,entry.notes,entry.folder,entry.source.label,entry.source.kind,...entry.tags,...(entry.layers||[])].join(' ').toLowerCase()
  return query.trim().toLowerCase().split(/\s+/).every(s=>haystack.includes(s))
}
export function manifestOf(library:LibraryData,item:Entry){
  return library.presets.find(m=>refKey(m)===(item.ref||item.layers?.at(-1)))
}
export async function snapshot(project:Scene){
  const canvas=document.createElement('canvas')
  const {width,height}=project.canvasSize
  const k=Math.min(350/width,228/height)
  canvas.width=Math.max(1,Math.round(width*k));canvas.height=Math.max(1,Math.round(height*k))
  const player=await window.VibeMotion.mount(canvas,project,{loop:false,onFrame:()=>{},onError:e=>{throw e}})
  try{
    const top=project.layers.filter(l=>l.visible).at(-1)
    player.setTime(top?top.start+(top.end-top.start)*.427:project.timeline.duration*.4)
    return canvas.toDataURL('image/webp',.84)
  }finally{player.dispose()}
}
export function useCollection(notify:Notify){
  const [data,set]=useState<CollectionData>(emptyCollection),[tab,show]=useState('all')
  const refresh=useCallback(async()=>{
    const state=await api<CollectionData>('collection')
    set(state)
    return state
  },[])
  useEffect(()=>{refresh().catch(e=>notify(errorText(e),true))},[refresh,notify])
  const act=useCallback(async <T=Entry>(op:string,options={})=>{
    const value=await collection<T>(op,options)
    await refresh()
    return value
  },[refresh])
  const star=async (target:Manifest|Entry)=>{
    try{
      if('rev' in target)await act('update',{id:target.id,rev:target.rev,meta:{star:!target.star}})
      else await act('favorite',{ref:refKey(target),value:!data.favorites.includes(refKey(target))})
    }catch(e){notify(errorText(e),true)}
  }
  const save=async (project:Scene,options={})=>act('save',{project,thumb:await snapshot(project).catch(()=>undefined),...options})
  return {data,tab,show,act,star,save,refresh}
}
export type Personal=ReturnType<typeof useCollection>
