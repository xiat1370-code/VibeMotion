import {useRef,useState} from 'react'
import {Image as Picture,Box,FolderOpen,Trash2,Upload} from 'lucide-react'
import type {LibraryData,Scene,Commit} from './types'
import {api,assetFrom,Dialog,IconButton,errorText,fmtSize,refKey} from './shared'
import {fonts} from '../../packages/renderer/math.mjs'

type Kind='backdrop'|'model'
type Props={scene:Scene;commit:Commit;close:()=>void;library:LibraryData;file?:File}
const label={backdrop:'底图',model:'模型'}
const explanation={backdrop:'PNG、JPEG 或 WebP，最高 2500 万像素',model:'仅含静态网格的 GLB，使用组件材质'}
export function Assets({scene,commit,close,library,file}:Props){
  const [busy,setBusy]=useState(false),[error,fail]=useState(''),[incoming,select]=useState(file)
  const inputs=useRef<Partial<Record<Kind,HTMLInputElement|null>>>({})
  const usingModel=scene.layers.filter(l=>library.presets.find(m=>refKey(l)===refKey(m))?.inputs.includes('model')).length
  const active={backdrop:scene.backgroundMode==='image',model:usingModel>0}
  const idle=(['backdrop','model'] as const).filter(k=>scene.assets[k]&&!active[k])
  const take=async(file:File,kind:Kind)=>{
    if(busy)return
    setBusy(true);fail('')
    try{
      if(kind==='model'&&!/\.glb$/i.test(file.name))throw Error('模型请选择 .glb 文件')
      const value=await assetFrom(file,kind)
      const next={...scene,assets:{...scene.assets,[kind]:value}}
      if(kind==='backdrop')next.backgroundMode='image'
      commit(await api<Scene>('check',{project:next}));select(undefined)
    }catch(e){fail(errorText(e))}finally{setBusy(false)}
  }
  const clear=(keys:Kind[])=>{
    const assets={...scene.assets}
    for(const k of keys)delete assets[k]
    commit({...scene,assets,backgroundMode:keys.includes('backdrop')&&active.backdrop?'transparent':scene.backgroundMode})
  }
  const usedFonts=[...new Set(scene.layers.flatMap(l=>Object.entries(l.params).flatMap(([k,v])=>
    /^(font|typeface)\d*$/i.test(k)&&typeof v==='string'&&Object.hasOwn(fonts,v)?[v]:[])))]
  return <Dialog title="项目素材" close={()=>{if(!busy)close()}} wide><div className="dialog-body resource-list">
    <p>当前项目使用一张底图和一个共享模型槽。每个文件最多 8 MiB，替换或移除后可撤销。</p>
    {incoming&&<div className="notice"><FolderOpen/><div><b>{incoming.name}</b><p>{fmtSize(incoming.size)}</p>
      <button className="link" disabled={busy} onClick={()=>take(incoming,/\.glb$/i.test(incoming.name)?'model':'backdrop')}>将拖入的文件用于当前项目</button></div></div>}
    {(['backdrop','model'] as const).map(k=>{
      const a=scene.assets[k],I=k==='model'?Box:Picture
      return <section key={k}>
        <div className="asset-line"><b>{label[k]}</b><small>{a?active[k]?k==='backdrop'?'正在使用':usingModel+' 个图层使用':'当前未使用':k==='model'?'内置几何体':'未载入'}</small></div>
        <div className="asset-card">
          {a&&k==='backdrop'?<img src={a.uri} alt="项目底图"/>:<I/>}
          <div><b>{a?.name||'选择'+label[k]}</b><small>{a?fmtSize(a.uri.length*.75)+' · '+(a.license==='generated'?'内置试片':'自备素材'):explanation[k]}</small></div>
          <input hidden type="file" aria-label={'选择项目'+label[k]} accept={k==='model'?'.glb':'image/png,image/jpeg,image/webp'}
            ref={e=>{inputs.current[k]=e}} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void take(f,k)}}/>
          <button className="link" disabled={busy} onClick={()=>inputs.current[k]?.click()}><Upload/>{a?'替换':'载入'}</button>
          {a&&<IconButton label={'移除项目'+label[k]} disabled={busy} onClick={()=>clear([k])}><Trash2/></IconButton>}
        </div>
        {k==='backdrop'&&a&&<button className="link" disabled={busy} onClick={()=>commit({...scene,backgroundMode:active.backdrop?'transparent':'image'})}>{active.backdrop?'切换为透明背景':'使用此底图'}</button>}
      </section>
    })}
    <details><summary>字体与回退 · {usedFonts.length} 组</summary>
      {usedFonts.map(f=><p key={f} style={{fontFamily:fonts[f as keyof typeof fonts]}}>{fonts[f as keyof typeof fonts].replace('VM Grotesk','Space Grotesk')}</p>)}
      <small>Space Grotesk 使用 OFL 授权。中文等缺字由本机字体补齐。系统字体不会随项目分发，换机后字形和换行可能变化。</small>
    </details>
    <small>分享包和独立源码会忽略未使用的素材。移除只影响项目副本，不会删除原文件。</small>
    {error&&<p role="alert" className="error">{error}</p>}
  </div><footer>{!!idle.length&&<button className="muted-button" disabled={busy} onClick={()=>clear(idle)}>清除未用素材</button>}
    <button className="primary" disabled={busy} onClick={close}>完成</button></footer></Dialog>
}
