import {useEffect,useRef,useState} from 'react'
import {ScanEye,Search,BookmarkPlus,RotateCcw,Settings2,Trash2,WandSparkles,X} from 'lucide-react'
import type {Clock} from './animation'
import type {Field,Layer,Manifest,Notify,Params,PatchLayer} from './types'
import {errorText,IconButton,refKey} from './shared'
import {workspace} from './useDocument'
import {seeded} from '../../packages/renderer/math.mjs'

type Snapshot={id:string;name:string;created:string;params:Params;seed:number;tracks:Layer['tracks']}
type Props={clock:Clock;layer:Layer;m:Manifest;edit:PatchLayer;notify:Notify;query:string;filter:(v:string)=>void
  only:boolean;toggle:(v:boolean)=>void;count:number;compare:(v:boolean)=>void}
const allowed=new Set(['angle','lightAngle','light','pulseSize','spread','radius','twist','curve','pulse','glow','tilt','refract','dispersion',
  'film','ripples','thickness','frost','roughness','elevation','rim','roll','lift','sweep','distance','fan','turns','bead','strength','range',
  'damping','gap','bounce','roundness','amplitude','noise','trail','glitter','drift','gravity','frequency','shine','planet','orbitSize','rotation',
  'parallax','horizon','sun','relief','travel'])
const variations=(k:string,f:Field)=>f.type==='color'||(f.type==='number'&&allowed.has(k))
function tint(h:number,s:number,v:number){
  const rgb=[5,3,1].map(n=>{
    const a=(n+h/60)%6
    const b=v-v*s*Math.max(0,Math.min(a,4-a,1))
    return Math.round(b*255).toString(16).padStart(2,'0')
  })
  return '#'+rgb.join('').toUpperCase()
}
export function suggest(m:Manifest,layer:Layer,locked:string[],seed:number){
  const rand=seeded(seed),hue=rand()*360,spread=rand()>.5?48:160
  const next={...layer.params}
  let index=0
  for(const [k,f] of Object.entries(m.parameterSchema)){
    if(!variations(k,f)||locked.includes(k)||layer.tracks?.['params.'+k]?.length)continue
    if(f.type==='color'){
      const old=String(f.default).slice(1)
      const v=Math.max(...(old.match(/../g)||[]).map(c=>parseInt(c,16)))/255
      const dim=v<.45
      next[k]=tint((hue+index++*spread)%360,.32+rand()*.43,dim?.12+rand()*.21:.87+rand()*.13)
    }else{
      const lo=f.min!,hi=f.max!,step=f.step||1,start=Number(f.default)
      // Keep simulation and layout close to their tested ranges.
      const range=Math.min((hi-lo)*.32,Math.max((hi-lo)*.08,Math.abs(start)*.58,step*3))
      const v=start+(rand()-.5)*range*2
      next[k]=+Math.min(hi,Math.max(lo,lo+Math.round((v-lo)/step)*step)).toFixed(6)
    }
  }
  return next
}
function readLocks(key:string):string[]{
  try{const r=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(r))return r.filter(k=>typeof k==='string')}catch{}
  return []
}
export function ParameterTools({clock,layer,m,edit,notify,query,filter,only,toggle,count,compare}:Props){
  const [panel,open]=useState<'snap'|'scope'|null>(null),[list,rows]=useState<Snapshot[]>([]),[name,rename]=useState('')
  const [busy,working]=useState(false),[show,setShow]=useState(false)
  const version=refKey(m),key='vm.locks.'+version
  const [locked,protect]=useState(()=>readLocks(key))
  const lock=(next:string[])=>{protect(next);localStorage.setItem(key,JSON.stringify(next))}
  const load=()=>workspace<Snapshot[]>('snapshotList',{version}).then(rows)
  const report=(e:unknown)=>notify(errorText(e),true)
  useEffect(()=>{if(panel==='snap')load().catch(report)},[panel,version])
  const save=async()=>{
    if(busy)return
    working(true)
    try{
      await workspace('snapshotSave',{version,name:name.trim()||'快照 '+(list.length+1),params:layer.params,tracks:layer.tracks,seed:layer.seed})
      await load();rename('');notify('参数快照已保存在本机')
    }catch(e){report(e)}finally{working(false)}
  }
  const use=(snap:Snapshot)=>{
    const transforms=Object.fromEntries(Object.entries(layer.tracks||{}).filter(([k])=>!k.startsWith('params.')))
    clock.pause()
    edit({params:snap.params,seed:snap.seed,tracks:{...transforms,...snap.tracks}})
    notify('已应用「'+snap.name+'」，可撤销')
  }
  const remove=async(s:Snapshot)=>{
    if(!confirm('删除本机参数快照「'+s.name+'」？画布不受影响。'))return
    try{await workspace('snapshotDelete',{id:s.id,version});await load()}catch(e){report(e)}
  }
  const inspire=()=>{
    clock.pause()
    const params=suggest(m,layer,locked,crypto.getRandomValues(new Uint32Array(1))[0])
    if(Object.keys(params).every(k=>layer.params[k]===params[k]))notify('没有可变动的参数，检查灵感范围或已有关键帧')
    else{edit({params});notify('已生成一组外观参数，可撤销')}
  }
  const held=useRef(false)
  const change=(v:boolean)=>{
    if(v===held.current)return
    if(v)clock.pause()
    held.current=v;setShow(v);compare(v)
  }
  useEffect(()=>{
    const off=()=>change(false)
    window.addEventListener('blur',off)
    return()=>{window.removeEventListener('blur',off);if(held.current)compare(false)}
  },[compare,layer.uid])
  return <div className="param-tools">
    <div className="param-query">
      <label><Search/><input type="search" placeholder="查找参数" aria-label="查找参数" value={query} onChange={e=>filter(e.target.value)}/></label>
      <button aria-pressed={only} aria-label="仅看已修改参数" onClick={()=>toggle(!only)}>已改 {count}</button>
    </div>
    <div className="param-actions">
      <button title="按住查看默认参数，松开返回当前帧" disabled={!count} aria-label="按住对比原参数" aria-pressed={show}
        onPointerDown={e=>{if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);change(true)}}}
        onPointerUp={()=>change(false)} onPointerCancel={()=>change(false)} onLostPointerCapture={()=>change(false)} onBlur={()=>change(false)}
        onKeyDown={e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)change(true)}}}
        onKeyUp={e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();change(false)}}}><ScanEye/>按住对比</button>
      <button onClick={inspire} title="随机生成外观，保留文字和时间"><WandSparkles/>灵感</button>
      <IconButton label="灵感调整范围" aria-pressed={panel==='scope'} onClick={()=>open(panel==='scope'?null:'scope')}><Settings2/></IconButton>
      <button aria-pressed={panel==='snap'} onClick={()=>open(panel==='snap'?null:'snap')}><BookmarkPlus/>快照</button>
    </div>
    {panel==='scope'&&<section className="param-expanded">
      <div><b>允许灵感调整</b><IconButton label="关闭灵感设置" onClick={()=>open(null)}><X/></IconButton></div>
      <small>取消勾选即可锁定。文字、时间和已有关键帧的参数始终保留。</small>
      <div className="param-scope">{Object.entries(m.parameterSchema).filter(([k,d])=>variations(k,d)).map(([k,d])=>
        <label key={k}><input type="checkbox" checked={!locked.includes(k)} aria-label={'允许调整 '+d.label}
          disabled={!!layer.tracks?.['params.'+k]?.length} onChange={e=>lock(e.target.checked?locked.filter(v=>v!==k):[...locked,k])}/>{d.label}</label>)}</div>
      {!!locked.length&&<button className="link" onClick={()=>lock([])}>解除全部锁定</button>}
    </section>}
    {panel==='snap'&&<section className="param-expanded">
      <div><b>本机参数快照</b><IconButton label="关闭快照" onClick={()=>open(null)}><X/></IconButton></div>
      <small>记录当前组件的文字、参数、种子和参数关键帧。应用后可撤销。</small>
      <div><input className="text-input" placeholder="快照名称（可选）" aria-label="快照名称" maxLength={48} value={name} onChange={e=>rename(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)void save()}}/><button className="link" disabled={busy} onClick={save}>保存快照</button></div>
      {list.map(s=><div key={s.id} className="snapshot-row">
        <span title={s.name}>{s.name}<small>{new Date(s.created).toLocaleString('zh-CN')}</small></span>
        <IconButton label={'应用快照 '+s.name} onClick={()=>use(s)}><RotateCcw/></IconButton>
        <IconButton label={'删除快照 '+s.name} onClick={()=>remove(s)}><Trash2/></IconButton>
      </div>)}
    </section>}
  </div>
}
