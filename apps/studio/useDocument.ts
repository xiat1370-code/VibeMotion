import {useCallback,useEffect,useRef,useState} from 'react'
import {api,errorText} from './shared'
import type {Clock} from './animation'
import type {Commit,Scene,Target,Draft,Notify,Opened} from './types'
import {snapshot} from './collection'

type Doc={scene:Scene;base:Scene|null;id:string;target:Target|null;past:Scene[];future:Scene[];group?:string;stamp:number}
type Parked={doc:Doc;selection:string;time:number}
export const workspace=<T,>(op:string,options={})=>api<T>('workspace',{op,...options})
const fresh=(scene:Scene,target:Target|null=null,dirty=false,id:string=crypto.randomUUID()):Doc=>
  ({scene,base:dirty?null:scene,id,target,past:[],future:[],stamp:0})
export async function storeProject(scene:Scene,kind:string,target?:Target|null){
  const thumb=await snapshot(scene).catch(()=>undefined)
  return workspace<Target>('store',{project:scene,kind,target,thumb})
}
export function useDocument(initial:Scene,clock:Clock,notify:Notify){
  const [doc,setDoc]=useState(()=>fresh(initial))
  const [parked,park]=useState<Parked|null>(null)
  const [drafts,setDrafts]=useState<Draft[]>([])
  const [status,mark]=useState(''),[busy,saving]=useState(false)
  const current=useRef(doc),selection=useRef('')
  const writes=useRef(Promise.resolve()),timer=useRef<number|undefined>(undefined)
  const stored=useRef(new Map<string,Scene>())
  const dirty=doc.base!==doc.scene
  const [hint,showHint]=useState(true)
  const refresh=useCallback(async()=>{
    const data=await workspace<Draft[]>('drafts')
    setDrafts(data.filter(r=>r.id!==current.current.id))
  },[])
  useEffect(()=>{refresh().catch(e=>notify(errorText(e),true))},[refresh,notify])
  const change=useCallback((next:Doc)=>{current.current=next;setDoc(next)},[])
  const commit:Commit=useCallback((scene,group)=>{
    const d=current.current,stamp=performance.now()
    const past=!group||d.group!==group||stamp-d.stamp>800?[...d.past.slice(-59),d.scene]:d.past
    change({...d,scene,group,stamp,past,future:[]})
  },[change])
  const undo=useCallback(()=>{
    const d=current.current
    if(d.past.length)change({...d,past:d.past.slice(0,-1),future:[...d.future,d.scene],group:undefined,scene:d.past.at(-1)!})
  },[change])
  const redo=useCallback(()=>{
    const d=current.current
    if(d.future.length)change({...d,future:d.future.slice(0,-1),past:[...d.past,d.scene],group:undefined,scene:d.future.at(-1)!})
  },[change])
  // Serialize writes so a slow, older save cannot overwrite new work. Each
  // editing session has its own id, even when two instances open the same file.
  const flush=useCallback((d=current.current)=>{
    clearTimeout(timer.current)
    const {scene,base,id,target}=d,time=clock.time(),picked=selection.current
    const work=async()=>{
      if(scene===base){
        if(stored.current.has(id)){await workspace('forget',{id});stored.current.delete(id)}
      }else if(stored.current.get(id)!==scene){
        await workspace('draft',{id,project:scene,target,selection:picked,time})
        stored.current.set(id,scene)
      }
      if(d===current.current)mark(scene===base?'':'草稿已保存')
    }
    const next=writes.current.catch(()=>{}).then(work)
    writes.current=next
    next.catch(e=>{
      if(current.current===d)mark('草稿保存失败')
      notify('草稿未保存。请用“另存为”或下载方案 JSON。'+errorText(e),true)
    })
    return next
  },[clock,notify])
  useEffect(()=>{
    if(dirty)mark('保存草稿中…')
    else mark('')
    timer.current=window.setTimeout(()=>void flush(doc),dirty?550:0)
    return ()=>clearTimeout(timer.current)
  },[doc,dirty,flush])
  useEffect(()=>{
    const before=(e:BeforeUnloadEvent)=>{
      const d=current.current
      if(d.base!==d.scene&&stored.current.get(d.id)!==d.scene){e.preventDefault();e.returnValue=true}
    }
    const flushAll=async()=>{
      let ref
      do{ref=current.current;await flush(ref)}while(ref!==current.current)
    }
    const hide=()=>{if(document.hidden)void flush()}
    const post=(msg:string)=>window.chrome?.webview?.postMessage(msg)
    window.vmFlushDraft=flushAll
    window.vmRequestClose=()=>{
      flushAll().then(()=>post('vm-close-ready'),()=>post('vm-close-failed'))
      return true
    }
    document.addEventListener('visibilitychange',hide)
    window.addEventListener('beforeunload',before)
    return ()=>{delete window.vmRequestClose;delete window.vmFlushDraft;document.removeEventListener('visibilitychange',hide);window.removeEventListener('beforeunload',before)}
  },[flush])
  const leave=useCallback(async()=>{
    const d=current.current
    await flush(d)
    if(d!==current.current)throw Error('画布刚刚更新，请再试一次')
    return d
  },[flush])
  const switchDoc=async(p:Opened,preview=false,draftId?:string)=>{
    const old=await leave()
    if(preview&&!parked&&(old.target||old.base!==old.scene||old.scene.layers.length>1)){
      park({doc:old,selection:selection.current,time:clock.time()})
    }else{
      stored.current.delete(old.id)
      if(!preview){
        if(parked)stored.current.delete(parked.doc.id)
        park(null)
      }
    }
    if(draftId)stored.current.set(draftId,p.project)
    change(fresh(p.project,p.target,!!draftId,draftId))
    showHint(false)
    refresh().catch(e=>notify(errorText(e),true))
  }
  const back=async()=>{
    if(!parked)return
    const old=await leave()
    stored.current.delete(old.id)
    change(parked.doc);park(null)
    refresh().catch(e=>notify(errorText(e),true))
    return parked
  }
  const keepPreview=()=>{
    if(parked)stored.current.delete(parked.doc.id)
    park(null)
  }
  const persisted=(project:Scene,target:Target,original:Scene)=>{
    const d=current.current
    if(d.scene!==original){
      if(d.id===doc.id)change({...d,target,base:original})
      notify('已保存提交时的版本，后续修改仍在草稿中');return
    }
    const scene={...d.scene,name:project.name}
    change({...d,scene,base:scene,target})
  }
  const quick=async()=>{
    const d=current.current
    if(!d.target||busy)return
    saving(true)
    try{
      const ref=await storeProject(d.scene,d.scene.layers.length>1?'project':d.target.kind,d.target)
      persisted(d.scene,ref,d.scene)
      notify('已保存「'+d.scene.name+'」')
    }catch(e){notify(errorText(e),true)}
    finally{saving(false)}
  }
  return {scene:doc.scene,commit,undo,redo,canUndo:!!doc.past.length,canRedo:!!doc.future.length,dirty,status,selection,
    target:doc.target,parked,keepPreview,back,switchDoc,persisted,quick,busy,refresh,drafts,showHint,hint,session:doc.id,flush}
}
