import {ParameterTools} from './ParameterTools'
import {Transforms,TimingPanel,PropertyRow} from './MotionUI'
import {propertyEdit,useTime,type Clock} from './animation'
import {valueAt,evaluate,fitClip,sourceDuration,periodOf} from '../../packages/renderer/motion.mjs'
import {useState,useEffect,useRef,useMemo} from 'react'
import {
  SlidersHorizontal,Layers,CodeXml,RotateCcw,Plus,Eye,EyeOff,ArrowDown,ArrowUp,
  Trash2,Dices,Copy,FileCode2,FolderOpen,Upload,Info,Lock,LockOpen,GripVertical
} from 'lucide-react'
import type {Manifest,LibraryData,Layer,Scene,PatchLayer,Commit,Notify,Panel,ParamValue,Field} from './types'
import {assetFrom,api,refKey,IconButton,NumberField,ColorField,Toggle,Select,FieldRow,Section,
  errorText,Thumb,reveal,CopyButton} from './shared'
import {demoBackdrop} from '../../packages/renderer/backdrop.mjs'
import {TriggerPath} from './TriggerPath'
import {defaults,outputSelection} from '../../packages/renderer/project.mjs'

type Props={
  clock:Clock;compare:(value:boolean)=>void;
  library:LibraryData;layer:Layer;m:Manifest;scene:Scene;panel:Panel;setPanel:(p:Panel)=>void;edit:PatchLayer;commit:Commit
  choose:(id:string)=>void;add:()=>void;notify:Notify;solo:boolean;setSolo:(value:boolean)=>void;info:()=>void
}
export function Param({field:d,value,update}:{field:Field;value:ParamValue;update:(v:ParamValue)=>void}){
  if(d.type==='text'&&d.multiline)return <textarea rows={Math.min(5,Math.max(2,String(value).split('\n').length))}
    aria-label={d.label} className="text-input multiline" maxLength={d.maxLength} value={String(value)}
    placeholder="回车换行" onChange={e=>update(e.target.value.split('\n').slice(0,10).join('\n'))}
    onBlur={e=>{if(!d.allowEmpty&&!e.target.value.trim())update(d.default)}}/>
  if(d.type==='text')return <input className="text-input" aria-label={d.label} placeholder={String(d.default)}
    maxLength={d.maxLength} value={String(value)} onChange={e=>update(e.target.value)}
    onBlur={e=>{if(!d.allowEmpty&&!e.target.value.trim())update(d.default)}}/>
  if(d.type==='number')return <NumberField label={d.label} value={value as number} min={d.min!} max={d.max!}
    step={d.step} unit={d.unit} onChange={update} slider={d.max!-d.min!>5*(d.step||1)&&d.max!<100000}/>
  if(d.type==='color')return <ColorField label={d.label} value={String(value)} onChange={update}/>
  if(d.type==='boolean')return <Toggle label={d.label} checked={!!value} onChange={update}/>
  return <Select label={d.label} options={Object.fromEntries(d.options!.map(op=>[op.value,op.label]))} value={String(value)} onChange={update}/>
}
function viewFullText(layer:Layer,m:Manifest,clock:Clock,notify:Notify){
  const fps=60,span=layer.end-layer.start,count=Math.min(2400,Math.max(120,Math.ceil(span*fps)))
  let best=Infinity,at=layer.start
  for(let i=0;i<=count;i++){
    const t=layer.start+span*i/count
    const state=evaluate(layer,t,m.parameterSchema)
    if(!state)continue
    const distance=Math.abs(state.phase-.5)+.25*(1-state.layer.opacity)
    if(distance<best){best=distance;at=t}
    if(best<1e-6)break
  }
  if(best>.12)notify('当前速度、透明度或裁剪范围限制了展示，已定位到最接近整字的帧')
  clock.seek(at)
}
function Parameters({m,layer,edit,scene,commit,notify,info,clock,compare}:Props){
  const time=useTime(clock,!!Object.keys(layer.tracks||{}).length)
  const [query,filter]=useState(''),[only,toggle]=useState(false)
  const q=query.trim().toLowerCase(),search=!!q||only
  const changed=([k,d]:[string,Field])=>d.default!==layer.params[k]||!!layer.tracks?.['params.'+k]?.length
  const all=Object.entries(m.parameterSchema)
  const count=all.filter(changed).length
  const fields=all.filter(([k,d])=>(!q||[d.group,d.label,k].join(' ').toLowerCase().includes(q))&&(!only||changed([k,d])))
  const groups=Array.from(new Set(fields.map(([,field])=>field.group)))
  const [showHint,setShowHint]=useState(true)
  const adjustable=m.supportedTriggers.some(t=>t!=='time')
  const hasCjk=Object.values(layer.params).some(x=>typeof x==='string'&&/[\u3400-\u9fff]/.test(x))
  const modelInput=useRef<HTMLInputElement>(null)
  return <>
    <ParameterTools {...{query,filter,only,toggle,count,compare,m,layer,clock,edit,notify}}/>
    {!fields.length&&<div className="param-empty"><small>{q?'没有匹配的组件参数':'还没有修改组件参数'}</small>
      <button className="link" onClick={()=>{toggle(false);filter('')}}>显示全部</button></div>}
    {!search&&m.requiresBackdrop&&<div className="notice"><Info/><span>折射仅作用于已知底图或下层。独立透明素材保留边缘、高光和纹理，无法折射后加的视频。</span></div>}
    {!search&&m.inputs.includes('backdrop')&&<div className="backdrop-picker">
      <button className="muted-button" onClick={()=>{
        if(scene.backgroundMode==='image')commit({...scene,backgroundMode:'transparent'})
        else commit({...scene,backgroundMode:'image',assets:{...scene.assets,backdrop:scene.assets.backdrop||demoBackdrop() as Scene['assets']['backdrop']}})
      }}>{scene.backgroundMode==='image'?'切回透明预览':scene.assets.backdrop?'显示底图':'加载折射试片'}</button>
      <small>可在画布「背景」中导入自己的图片。</small>
    </div>}
    {!search&&m.inputs.includes('model')&&<Section title="模型插槽">
      <input type="file" ref={modelInput} hidden accept=".glb" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value=''
        if(!file)return
        try{
          const model=await assetFrom(file,'model')
          const candidate={...scene,assets:{...scene.assets,model}}
          commit(await api<Scene>('check',{project:candidate}))
        }catch(e){notify(errorText(e),true)}
      }}/>
      <button className="muted-button" onClick={()=>modelInput.current?.click()}><Upload/>{scene.assets.model?.name||'载入独立 GLB'}</button>
      {scene.assets.model&&<button className="link" onClick={()=>{const {model,...assets}=scene.assets;void model;commit({...scene,assets})}}>恢复内置几何体</button>}
      <small>仅静态网格，使用当前材质，文件不超过 8 MB。</small>
    </Section>}
    {groups.map((group,i)=><Section title={group} key={group+String(search)} closed={!search&&group==='文字效果'} after={i===0?<div className="inline-action">
      {m.id==='text.glyph-reveal'&&<button className="link still-type" onClick={()=>viewFullText(layer,m,clock,notify)}>查看整字</button>}
      <IconButton label="恢复默认参数" onClick={()=>{
        edit({params:defaults(m),seed:m.seed,motion:{},tracks:Object.fromEntries(Object.entries(layer.tracks||{}).filter(([k])=>!k.startsWith('params.')))})
        notify('已恢复参数并移除参数关键帧')
      }}><RotateCcw/></IconButton></div>:null}>
      {fields.filter(([k,d])=>d.group===group&&(search||
        (k!=='endColor'||layer.params.gradient!==false)&&
        (!['outlineColor','shadowColor','glowColor'].includes(k)||layer.params[k.slice(0,-5)]!==0))).map(([k,d])=>{
        const key='params.'+k
        const value=valueAt(layer,key,time,m.parameterSchema)
        return <PropertyRow key={key} {...{clock,layer,m,edit}} path={key} label={d.label}
          animated={d.animatable&&(d.type==='number'||d.type==='color')} changed={d.default!==value||!!layer.tracks?.[key]}
          reset={()=>{
            const tracks={...layer.tracks};delete tracks[key]
            edit({params:{...layer.params,[k]:d.default},tracks})
          }}>
          <Param field={d} value={value} update={v=>propertyEdit(clock,layer,key,v,edit)}/>
        </PropertyRow>
      })}
      {group==='内容'&&fields.some(([k])=>k==='weight'||k==='weightEnd')&&
        (hasCjk||layer.params.font!=='space')&&<small className="warning">系统字体可能仅支持常规和粗体，字重会匹配到最接近的可用档位。</small>}
    </Section>)}
    {!search&&<><TimingPanel {...{m,layer,edit,clock}}/>
    {adjustable&&<Section title="交互模拟">
      <FieldRow title="触发来源"><Select label="触发来源" options={{auto:'指针或时间线',timeline:'仅时间线'}} value={layer.motion?.trigger||'auto'}
        onChange={trigger=>edit({motion:{...layer.motion,trigger}})}/></FieldRow>
      <TriggerPath key={layer.uid} {...{m,layer,edit,clock}}/>
      <small>移出画布后恢复曲线预览。离线与网页使用同一曲线，导出时忽略现场指针。</small>
    </Section>}
    <Section title="随机与版本" closed>
      <FieldRow title="种子"><div className="inline-action">
        <NumberField label="随机种子" value={layer.seed} min={0} max={4294967295} onChange={seed=>edit({seed},'seed')}/>
        <IconButton label="更换种子" onClick={()=>edit({seed:crypto.getRandomValues(new Uint32Array(1))[0]})}><Dices/></IconButton>
      </div></FieldRow>
      <button className="detail-link" onClick={info}>{refKey(m)} <Info/></button>
      {m.limitations.length>0&&<button className="link" onClick={()=>setShowHint(!showHint)}>{showHint?'收起说明':'使用说明'}</button>}
      {showHint&&m.limitations.map(t=><small key={t}>{t}</small>)}
    </Section></>}
  </>
}

function compatible(def:Field,v:ParamValue){
  if(def.type==='number')return typeof v==='number'&&v>=def.min!&&v<=def.max!&&Math.abs((v-def.min!)/def.step!-Math.round((v-def.min!)/def.step!))<1e-5
  if(def.type==='boolean')return typeof v==='boolean'
  if(typeof v!=='string')return false
  if(def.type==='color')return /^#[0-9a-f]{6}$/i.test(v)
  if(def.type==='select')return def.options?.some(q=>q.value===v)===true
  return (!!def.allowEmpty||v.trim().length>0)&&Array.from(v).length<=(def.maxLength||64)&&(!v.includes('\n')||!!def.multiline)
}
function LayersPanel({scene,m,library,layer,edit,commit,choose,add,notify,solo,setSolo,clock}:Props){
  const dragId=useRef('')
  const canSort=!layer.locked
  const all=scene.layers
  const selected=all.findIndex(l=>l.uid===layer.uid)
  const update=(layers:Layer[])=>commit({...scene,layers})
  const shift=(amount:number)=>{
    const layers=[...all]
    const idx=selected+amount
    if(idx>=0&&idx<layers.length){[layers[selected],layers[idx]]=[layers[idx],layers[selected]];update(layers)}
  }
  const duration=scene.timeline.duration
  const field=(label:string,value:number,min:number,max:number,fn:(v:number)=>Partial<Layer>,unit='',step=.01,slider=false)=>
    <FieldRow title={label} key={label}><NumberField {...{label,value,min,max,unit,step,slider}} onChange={v=>edit(fn(v),layer.uid+label)}/></FieldRow>
  return <>
    <Section title={'图层 · '+all.length} after={<IconButton label="添加图层" onClick={add}><Plus/></IconButton>}>
      <div className="layer-list">
        {[...all].reverse().map(l=>{
          const preset=library.presets.find(item=>refKey(l)===refKey(item))!
          const title=l.name?.trim()||preset.name
          return <div key={l.uid} draggable={!l.locked} onDragStart={e=>{dragId.current=l.uid;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',l.uid)}}
            onDragOver={e=>{if(dragId.current&&!l.locked)e.preventDefault()}} onDragEnd={()=>{dragId.current=''}}
            onDrop={e=>{
              e.preventDefault()
              const from=all.findIndex(x=>x.uid===dragId.current),to=all.indexOf(l)
              dragId.current=''
              if(from<0||from===to||l.locked||all[from].locked)return
              const arr=[...all];arr.splice(to,0,...arr.splice(from,1));update(arr)
            }} className={'layer-row'+(l.uid===layer.uid?' active':'')+(!l.visible?' hidden-layer':'')}>
            <GripVertical className="drag-handle"/><button className="layer-label" aria-pressed={l.uid===layer.uid} onClick={()=>choose(l.uid)}>
              <Thumb m={preset} hash={library.thumbs[refKey(l)]}/><span>{title}</span>
            </button>
            <IconButton label={(l.locked?'解锁 ':'锁定 ')+title} aria-pressed={!!l.locked}
              onClick={()=>update(all.map(a=>a.uid===l.uid?{...a,locked:!l.locked}:a))}>{l.locked?<Lock/>:<LockOpen/>}</IconButton>
            <IconButton label={(l.visible?'隐藏 ':'显示 ')+title} onClick={()=>update(all.map(a=>a.uid===l.uid?{...a,visible:!a.visible}:a))}>
              {l.visible?<Eye/>:<EyeOff/>}
            </IconButton>
          </div>
        })}
      </div>
      <div className="row-actions">
        <IconButton label="上移图层" disabled={!canSort||selected===all.length-1||all[selected+1]?.locked} onClick={()=>shift(1)}><ArrowUp/></IconButton>
        <IconButton label="下移图层" disabled={!canSort||selected===0||all[selected-1]?.locked} onClick={()=>shift(-1)}><ArrowDown/></IconButton>
        <IconButton label="复制图层" disabled={all.length>=16} onClick={()=>{
          const copy={...structuredClone(layer),uid:crypto.randomUUID(),locked:false,name:((layer.name||m.name)+' 副本').slice(0,64)}
          update([...all,copy]);choose(copy.uid)
        }}><Copy/></IconButton>
        <IconButton label="移除图层" disabled={all.length===1||!!layer.locked} onClick={()=>{
          const next=all.filter(l=>l.uid!==layer.uid);update(next);choose(next.at(-1)!.uid)
        }}><Trash2/></IconButton><div className="spacer"/>
        <button className="link" disabled={all.length<2||all.some(l=>l.locked)} onClick={()=>setSolo(!solo)}>{solo?'预览组合':'单独预览'}</button>
      </div>
    </Section>
    <fieldset className="lockable" disabled={!!layer.locked}>
    <Section title="时间范围">
      <FieldRow title="图层名称"><input className="text-input" aria-label="图层名称" placeholder={m.name} maxLength={64}
        value={layer.name||''} onChange={e=>edit({name:e.target.value},layer.uid+'name')}/></FieldRow>
      {field('开始时间',layer.start,0,Math.max(0,layer.end-.01),start=>fitClip(layer,start,layer.end),'s')}
      {field('结束时间',layer.end,layer.start+.01,Math.max(duration,layer.end),end=>fitClip(layer,layer.start,end),'s')}
      <FieldRow title="末尾处理"><Select label="图层末尾处理" value={layer.playback||'loop'} options={{loop:'原速循环',hold:'播完定格',pingpong:'原速往返'}}
        onChange={v=>edit(fitClip(layer,layer.start,layer.end,v))}/></FieldRow>
      {field('源动作时长',sourceDuration(layer),Math.max(.01,(layer.motion?.delay||0)+.01),300,sourceDuration=>({sourceDuration,playback:layer.playback||'loop'}),'s')}
      <small>每段 {+periodOf(layer).toFixed(3)} 秒。改结束时间保留速度，改源动作时长会变速。循环时每段共用关键帧。</small>
      {layer.end>duration&&<small>片段超过项目时长，延长画布可显示后面的内容。</small>}
      <div className="row-actions">
        <button className="muted-button" onClick={()=>update(all.map(l=>l.locked?l:fitClip(l,0,duration)))}>同步播放</button>
        <button className="muted-button" disabled={all.length<2||all.some(l=>l.locked)} title={all.some(l=>l.locked)?'请先解锁所有图层':'按图层顺序平均分配显示区间，保持原速'} onClick={()=>{
          update(all.map((l,i)=>fitClip(l,i*duration/all.length,(i+1)*duration/all.length)))
          notify('已按图层从底到顶依次播放')
        }}>依次播放</button>
      </div>
    </Section>
    <Transforms {...{clock,m,layer,edit}}/>
    <Section title="锁定版本">
      <FieldRow title="版本"><Select label="组件版本" options={Object.fromEntries(library.presets.filter(p=>p.id===m.id).map(p=>[p.version,'v'+p.version]))}
        value={m.version} onChange={v=>{
          const next=library.presets.find(p=>p.id===m.id&&p.version===v)!
          const params=defaults(next)
          const lost=new Set<string>()
          for(const [key,value] of Object.entries(layer.params)){
            const field=next.parameterSchema[key]
            if(field&&m.parameterSchema[key]?.type===field.type&&compatible(field,value))params[key]=value
            else lost.add(key)
          }
          const tracks=Object.fromEntries(Object.entries(layer.tracks||{}).filter(([key,frames])=>{
            if(!key.startsWith('params.'))return true
            const k=key.slice(7),def=next.parameterSchema[k]
            if(!lost.has(k)&&def?.animatable&&frames.every(f=>compatible(def,f.value)))return true
            lost.add(k);return false
          }))
          edit({version:v,params,tracks})
          notify('已切换至 v'+v+(lost.size?'，有 '+lost.size+' 个不兼容字段未迁移，可撤销':'，已保留兼容参数与关键帧'))
        }}/></FieldRow>
      <small>切换版本会保留兼容的参数与关键帧。新增字段采用默认值，原方案保持不变。</small>
    </Section>
    </fieldset>
  </>
}

function SourcePanel({scene:full,m,layer,solo,library,notify,info}:Props) {
  const [one,single]=useState(solo||!layer.visible),[area,limit]=useState(false)
  const {scene,reason}=useMemo(()=>{
    try{
      const p=outputSelection(full,one?layer.uid:undefined,area?full.timeline.workArea:undefined,(key:string)=>library.presets.find(m=>refKey(m)===key))
      return {scene:p as Scene,reason:''}
    }catch(e){return {scene:null,reason:errorText(e)}}
  },[full,layer.uid,one,area,library.presets])
  const [data,setData]=useState<{source:Record<string,string>;html:string}|null>(null)
  const [mode,setMode]=useState('source'),[busy,setBusy]=useState(false),[directory,setDirectory]=useState('')
  const [error,setError]=useState('')
  useEffect(()=>{
    let live=true;setError('');setData(null);setDirectory('')
    if(!scene)return
    api<{source:Record<string,string>;html:string}>('source',{project:scene}).then(r=>{if(live)setData(r)})
      .catch(e=>{if(live)setError(errorText(e))})
    return ()=>{live=false}
  },[scene])
  const body=!scene?'':mode==='config'?JSON.stringify(scene,null,2):mode==='source'?data?.source[refKey(m)]||'':data?.html||''
  const missing=mode==='source'&&data&&!body?'当前层不在导出范围，请改选“仅选中层”或切换到完整时间线。':''
  const save=async()=>{
    setBusy(true)
    try{const r=await api<{directory:string}>('export-source',{project:scene})
      setDirectory(r.directory);notify('已导出独立网页与源码')}
    catch(e){notify(errorText(e),true)}finally{setBusy(false)}
  }
  return <div className="code-panel">
    <button className="detail-link" onClick={info}>{refKey(m)} <Info/></button>
    <Select label="源码图层范围" value={one?'one':'all'} onChange={v=>single(v==='one')} options={{all:'全部可见层',one:'仅选中层'}}/>
    {full.timeline.workArea&&<Select label="源码时间范围" value={area?'area':'all'} onChange={v=>limit(v==='area')} options={{all:'完整时间线',area:'仅工作区'}}/>}
    <div className="code-tools"><Select label="代码内容" value={mode} onChange={setMode}
      options={{source:'当前层源码',config:'方案 JSON',html:'独立 HTML'}}/>
      <CopyButton content={body} notify={notify}/>
    </div>
    <pre tabIndex={0}>{reason||error||missing||(!body?'正在构建独立源码…':body.slice(0,16000)+(body.length>16000?'\n… 界面节选，复制可取得全文':''))}</pre>
    <small>{mode==='source'?'组件工厂需要共用渲染器。独立包包含所选图层、锁定依赖、授权和使用示例。':'复制所选范围使用的参数和素材。隐藏底图和未引用的模型已排除。'}</small>
    <button className="primary full" onClick={save} disabled={busy||!data}><FileCode2/>{busy?'正在导出…':'导出独立源码'}</button>
    {directory&&<div className="out-folder"><small>{directory}</small><button className="link" onClick={()=>reveal(directory,notify)}><FolderOpen/>打开目录</button></div>}
  </div>
}

export function Inspector(props:Props){
  const {panel,setPanel,layer}=props
  const sections=[['params','参数',SlidersHorizontal],['layers','图层',Layers],['source','源码',CodeXml]] as const
  return <aside className="inspector" aria-label="编辑面板">
    <nav className="panel-tabs">{sections.map(([key,title,Icon])=>
      <button key={key} aria-pressed={panel===key} onClick={()=>setPanel(key)}><Icon/>{title}</button>)}</nav>
    <div className="inspector-scroll" key={panel+(panel==='params'?layer.uid+layer.id:'')}>
      {layer.locked&&panel!=='source'&&<div className="notice"><Lock/>图层已锁定<button className="link" onClick={()=>props.edit({locked:false})}>解锁图层</button></div>}
      {panel==='params'?<fieldset className="lockable" disabled={!!layer.locked}><Parameters {...props}/></fieldset>:panel==='layers'?<LayersPanel {...props}/>:<SourcePanel {...props}/>}
    </div>
  </aside>
}

