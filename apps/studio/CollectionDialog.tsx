import {useState,useEffect,useRef} from 'react'
import {Archive,ArchiveRestore,Bookmark,Check,Copy,Download,FolderPlus,History,LibraryBig,Link2,LoaderCircle,Plus,Search,Star,Upload} from 'lucide-react'
import {categories} from '../../packages/registry/search.mjs'
import {collection,labelOf,match,tagsOf,type Personal,type Entry,type Revision} from './collection'
import {Dialog,IconButton,Select,CopyButton,errorText} from './shared'
import {EntryThumb} from './Library'
import type {LibraryData,Scene,Notify} from './types'

type Props={library:LibraryData;personal:Personal;initial?:string;close:()=>void;scene:Scene;notify:Notify
  open:(e:Entry,add:boolean,rev?:number)=>Promise<void>;reload:()=>Promise<LibraryData>;importer:(item?:Entry)=>void}
type Plan={backup:unknown;signature:string;packages:string[];items:number;skipped:number;folders:number}
type Meta={name:string;folder:string;tags:string;notes:string;category:string}
const of=(e?:Entry):Meta=>({name:e?.name||'',folder:e?.folder||'',tags:e?.tags.join('，')||'',notes:e?.notes||'',category:e?.category||'ui'})
const when=(v:string)=>new Date(v).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
export function Collection({library,personal,initial,close,scene,open,notify,reload,importer}:Props){
  const {data,act}=personal
  const [archive,trash]=useState(false),[selected,select]=useState(initial||'')
  const [q,query]=useState(''),[folder,filter]=useState(''),[newFolder,changeFolder]=useState(''),[organize,organizing]=useState(false)
  const list=data.items.filter(x=>x.archived===archive&&(!folder||x.folder===folder)&&match(x,q))
  const item=list.find(x=>x.id===selected)||list[0]
  const [meta,setMeta]=useState<Meta>(of(item)),[past,showPast]=useState(false),[history,versions]=useState<Revision[]>([])
  const [error,setError]=useState(''),[busy,pending]=useState(''),[plan,setPlan]=useState<Plan>(),[revision,version]=useState(false),[note,setNote]=useState('')
  const input=useRef<HTMLInputElement>(null)
  useEffect(()=>{setMeta(of(item));showPast(false);version(false);setNote('')},[item?.id,item?.rev,item?.modified])
  useEffect(()=>{
    if(!item||!past)return
    let active=true
    collection<Revision[]>('history',{id:item.id}).then(r=>{if(active)versions(r)}).catch(e=>setError(errorText(e)))
    return ()=>{active=false}
  },[item?.id,item?.rev,past])
  const run=async (title:string,fn:()=>Promise<unknown>)=>{
    if(busy)return
    pending(title);setError('')
    try{await fn()}catch(e){setError(errorText(e))}finally{pending('')}
  }
  const backup=async()=>{
    const content=await collection('backup')
    const blob=new Blob([JSON.stringify(content)],{type:'application/json'})
    if(blob.size>95*1024**2)throw Error('备份超过单次迁移容量，请在关闭工作台后按说明完整复制本地库。')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob);a.download='VibeMotion-个人库-'+new Date().toISOString().slice(0,10)+'.json'
    a.click();window.setTimeout(()=>URL.revokeObjectURL(a.href),2000)
    notify('已准备个人库备份，含历史版本和内嵌素材，请妥善保管')
  }
  const inspect=async(f:File)=>{
    if(f.size>95*1024**2)throw Error('备份文件超过 95 MiB')
    const backup=JSON.parse(await f.text())
    setPlan({...await collection<Omit<Plan,'backup'>>('restore',{backup}),backup})
  }
  const migrate=async()=>{
    if(!plan)return
    await act('restore',{backup:plan.backup,approve:plan.signature})
    await reload();setPlan(undefined);query('');filter('');trash(false)
    notify('已恢复 '+plan.items+' 条记录，保留现有内容')
  }
  const selectItem=(id:string)=>{select(id);setError('');setPlan(undefined)}
  const change=(k:keyof Meta,v:string)=>setMeta(m=>({...m,[k]:v}))
  const commit=()=>run('保存资料',async()=>{
    const updated=await act('update',{id:item.id,rev:item.rev,meta:{...meta,tags:tagsOf(meta.tags)}})
    query('');filter('');select(updated.id);notify('已更新个人库资料')
  })
  const saveRevision=()=>run('保存版本',async()=>{
    await personal.save({...scene,name:item.name},{id:item.id,rev:item.rev,note})
    notify('新版本已保存，可在版本记录中打开旧版')
  })
  return <Dialog title="管理个人库" close={()=>{if(!busy)close()}} wide>
    <div className="collection-tools">
      <button className="muted-button" onClick={()=>importer()}><Plus/>导入组件</button>
      <button className="muted-button" onClick={()=>void run('存入预设',async()=>{
        const fresh=await personal.save(scene)
        trash(false);query('');filter('');selectItem(fresh.id);personal.show('mine');notify('当前画布已存为个人预设')
      })}><Bookmark/>存入当前画布</button>
      <div className="spacer"/>
      <button className="link" onClick={()=>void run('备份',backup)}><Download/>备份</button>
      <button className="link" onClick={()=>input.current?.click()}><Upload/>恢复备份</button>
      <input type="file" accept=".json" hidden aria-label="选择个人库备份" ref={input} onChange={e=>{
        const file=e.target.files?.[0];e.target.value=''
        if(file)void run('核对备份',()=>inspect(file))
      }}/>
    </div>
    {(error||busy)&&<div className="lib-status" role={error?'alert':'status'}>{error||<><LoaderCircle className="turn"/>{busy}中…</>}</div>}
    {plan?<div className="dialog-body restore-plan">
      <h2>确认迁移到本机</h2>
      <p>新增 {plan.items} 条记录和 {plan.packages.length} 个组件版本，包含 {plan.folders} 个分组。{plan.skipped} 条记录的 ID 已存在，将保留本机版本。</p>
      {plan.packages.map(k=><code key={k}>{k}</code>)}
      <small>请仅恢复你信任的个人库备份。新增组件会重新核对模板和授权信息，逐一检查其离线绘制。已验证的包将保留在本地。</small>
      <div className="inline-actions"><button className="muted-button" onClick={()=>setPlan(undefined)}>取消</button>
        <button className="primary" disabled={!!busy} onClick={()=>void run('迁移并验证',migrate)}>确认恢复</button></div>
    </div>:<div className="collection-body">
      <div className="catalog-index">
        <div className="inline-actions">
          <div className="search-field"><Search/><input aria-label="搜索个人库" value={q} onChange={e=>query(e.target.value)} placeholder="搜索名称、标签、备注…"/></div>
          <IconButton label={archive?'返回个人库':'查看回收站'} aria-pressed={archive} onClick={()=>{trash(!archive);filter('');query('')}}>{archive?<LibraryBig/>:<Archive/>}</IconButton>
        </div>
        <div className="inline-actions">
          <Select label="按分组筛选" value={folder} options={{'':archive?'回收站':'全部分组',...Object.fromEntries(data.folders.map(f=>[f,f]))}} onChange={n=>{filter(n);organizing(false)}}/>
          <IconButton label="管理分组" aria-pressed={organize} onClick={()=>{organizing(!organize);changeFolder(folder)}}><FolderPlus/></IconButton>
        </div>
        {organize&&<div className="folder-line"><input aria-label="新分组名称" className="text-input" value={newFolder} maxLength={48} placeholder={folder?'留空可解散分组':'填写新分组名'} onChange={e=>changeFolder(e.target.value)}/>
          <button className="link" disabled={!folder&&!newFolder.trim()} onClick={()=>void run('更新分组',async()=>{
            await act('folder',{before:folder,after:newFolder.trim()});filter(newFolder.trim());organizing(false)
          })}>{folder?(newFolder.trim()?'重命名':'解散'):'新建'}</button>
        </div>}
        <div className="catalog-list">{list.map(e=><button key={e.id} className="catalog-row" aria-pressed={item?.id===e.id} onClick={()=>selectItem(e.id)}>
          <EntryThumb library={library} item={e}/>
          <span>{e.name}<small>{labelOf[e.kind]} · {e.folder||'未分组'} · v{e.rev}</small></span>
          {e.star&&<Star fill="currentColor"/>}
        </button>)}
        {!list.length&&<small>{archive?'回收站里暂无预设':'当前分组没有匹配的记录'}</small>}</div>
      </div>
      {!item?<div className="empty catalog-detail"><LibraryBig/><b>{archive?'回收站为空':'保存你喜欢的动效'}</b>
        <small>可导入网页组件，或直接保存画布和多层动画。</small></div>:
      <div className="catalog-detail">
        <div className="inline-actions entry-title">
          <b>{item.name}</b><div className="spacer"/>
          <IconButton label="收藏此预设" aria-pressed={item.star} onClick={()=>void personal.star(item)}><Star fill={item.star?'currentColor':'none'}/></IconButton>
          <IconButton label="创建副本" onClick={()=>void run('复制',async()=>{
            const copy=await act('copy',{id:item.id});query('');filter('');trash(false);select(copy.id);notify('已创建独立副本')
          })}><Copy/></IconButton>
          <IconButton label={archive?'移回个人库':'放入回收站'} onClick={()=>void run('更新状态',async()=>{
            await act('update',{id:item.id,rev:item.rev,meta:{archived:!archive}});notify(archive?'已移回个人库':'已放入回收站，已有工程保留引用')
          })}>{archive?<ArchiveRestore/>:<Archive/>}</IconButton>
        </div>
        <div className="entry-banner">
          <EntryThumb library={library} item={item}/>
          <div><b>{labelOf[item.kind]} · 第 {item.rev} 版</b><small>{item.ref||item.layers?.length&&item.layers?.length+' 层 · '+item.seconds+' s'||item.source.kind}</small>
            {item.kind!=='reference'?<div className="inline-actions">
              <button className="primary" onClick={()=>void run('打开',()=>open(item,false))}>打开编辑</button>
              <button className="muted-button" onClick={()=>void run('叠加',()=>open(item,true))}><Plus/>叠加</button>
            </div>:<small>只保留出处和说明，未导入可执行组件。</small>}
          </div>
        </div>
        <div className="entry-panel-tabs">
          <button aria-pressed={!past} onClick={()=>showPast(false)}>预设资料</button>
          <button aria-pressed={past} onClick={()=>showPast(true)}><History/>版本记录 ({item.rev})</button>
        </div>
        {past?<div className="entry-timeline">
          {!archive&&['project','variant'].includes(item.kind)&&(!revision?<button className="muted-button" onClick={()=>version(true)}>将当前画布存为新版</button>:<>
            <small>把画布「{scene.name}」的 {scene.layers.length} 个图层追加为第 {item.rev+1} 版。旧版仍可打开。</small>
            <input className="text-input" aria-label="版本说明" placeholder="本次修改了什么？" maxLength={160} value={note} onChange={e=>setNote(e.target.value)}/>
            <div className="inline-actions"><button className="muted-button" onClick={()=>version(false)}>取消</button><button className="primary" disabled={!!busy} onClick={saveRevision}>保存新版</button></div>
          </>)}
          {!archive&&item.kind==='component'&&<button className="muted-button" onClick={()=>importer(item)}>导入组件新版本</button>}
          {history.map(v=><div className="entry-version" key={v.rev}><div><b>第 {v.rev} 版 · {when(v.created)}</b><small>{v.ref||v.note||'已保存'}</small></div>
            <div className="spacer"/>
            {v.rev!==item.rev&&<button className="link" onClick={()=>void run('恢复版本',()=>act('rollback',{id:item.id,rev:v.rev}))}>恢复为新版</button>}
            {item.kind!=='reference'&&<button className="muted-button" onClick={()=>void run('打开记录',()=>open(item,false,v.rev))}>打开</button>}
          </div>)}
        </div>:<>
          <div className="meta-grid">
            <label>名称<input className="text-input" aria-label="预设名称" maxLength={80} value={meta.name} onChange={e=>change('name',e.target.value)}/></label>
            <label>分类<Select label="预设分类" value={meta.category} options={categories} onChange={v=>change('category',v)}/></label>
            <label>分组<input className="text-input" aria-label="预设分组" list="folder-list" value={meta.folder} maxLength={48} onChange={e=>change('folder',e.target.value)}/></label>
            <datalist id="folder-list">{data.folders.map(f=><option key={f}>{f}</option>)}</datalist>
            <label>标签<input className="text-input" aria-label="预设标签" placeholder="用逗号分隔" value={meta.tags} onChange={e=>change('tags',e.target.value)}/></label>
            <label className="span-two">备注<textarea rows={2} aria-label="预设备注" maxLength={500} value={meta.notes} onChange={e=>change('notes',e.target.value)}/></label>
          </div>
          <div className="inline-actions"><button className="primary" disabled={!!busy||!meta.name.trim()} onClick={commit}><Check/>保存资料</button>
            <small>保存资料只影响个人库。</small></div>
          <div className="source-note"><b><Link2/>{item.source.kind} · {item.source.license}</b>
            <small>{item.source.label}</small>
            {item.source.signature&&<small>SHA · {item.source.signature}</small>}
            {item.source.warnings.map((v,i)=><small key={i}>{v}</small>)}
            <CopyButton label="复制出处" content={item.source.label} notify={notify}/>
          </div>
        </>}
      </div>}
    </div>}
  </Dialog>
}
