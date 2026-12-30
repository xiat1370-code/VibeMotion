import {useState} from 'react'
import {Check,Grid2X2,List,Plus,Search,SlidersHorizontal,X,SearchX,Star,FolderHeart,PlusCircle,Link2,Ellipsis,Bookmark} from 'lucide-react'
import {latest,search,categories,triggerLabels} from '../../packages/registry/search.mjs'
import {isArrival} from '../../packages/registry/arrivals.mjs'
import {refKey,Thumb,Select,IconButton} from './shared'
import {manifestOf,match,labelOf,type Entry,type Personal} from './collection'
import type {LibraryData,Manifest} from './types'

type Props={library:LibraryData;active?:string;pick:(m:Manifest)=>void;add:(m:Manifest)=>void;adding?:boolean;personal?:Personal;open?:(e:Entry,add:boolean)=>void;manage?:(e?:Entry)=>void;importer?:()=>void}
export function Library({library,active,pick,add,adding=false,personal,open,manage,importer}:Props) {
  const [query,setQuery]=useState(''),[category,setCategory]=useState('')
  const [detail,setDetail]=useState(false),[list,setList]=useState(false)
  const [filters,setFilters]=useState<Record<string,string>>({})
  const [recent,setRecent]=useState(false)
  const tab=personal?.tab||'all',collection=personal?.data
  const rows=collection?.items||[]
  const all:Manifest[]=latest(library.presets).filter((m:Manifest)=>!rows.some(h=>h.ref===refKey(m)&&h.archived))
  const pinned=(m:Manifest)=>collection?.favorites.includes(refKey(m))||rows.some(e=>!e.archived&&e.ref===refKey(m)&&e.star)
  const stars=tab==='stars'
  const arrivals=all.filter(isArrival)
  const newOnly=tab==='all'&&recent&&arrivals.length>0
  const matches:Manifest[]=tab==='mine'?[]:search(newOnly?arrivals:all,query,{category,...filters},all.length).filter((m:Manifest)=>!stars||pinned(m)&&!rows.some(e=>!e.archived&&e.ref===refKey(m)))
  const entries=tab==='all'?[]:rows.filter(e=>!e.archived&&(!stars||e.star||collection?.favorites.includes(e.ref||''))&&(!category||category===e.category)
    &&match(e,query)&&(!adding||e.kind!=='reference')&&Object.entries(filters).every(([k,v])=>!v||manifestOf(library,e)?.tags[k]?.includes(v)))
  const count=tab==='all'&&!newOnly?all.length:matches.length+entries.length
  function fav(m:Manifest){const item=rows.find(r=>r.ref===refKey(m));void personal?.star(item||m)}
  const constraints=Object.values(filters).filter(Boolean).length
  const reset=()=>{setFilters({});setCategory('');setQuery('');setRecent(false)}
  return <aside className={'library'+(adding?' picker':'')} aria-label="组件列表">
    {!adding&&<header className="library-heading"><h2>组件库</h2><span className="count">{count}</span>
      <div className="spacer"/>
      <button className="library-import" onClick={importer} aria-label="导入组件"><PlusCircle/>导入</button>
      <div className="segmented"><IconButton label="网格视图" aria-pressed={!list} onClick={()=>setList(false)}><Grid2X2/></IconButton>
        <IconButton label="列表视图" aria-pressed={list} onClick={()=>setList(true)}><List/></IconButton></div>
    </header>}
    {personal&&<div className="library-switch">
      <button aria-pressed={tab==='all'&&!newOnly} onClick={()=>{personal.show('all');reset()}}>全部组件</button>
      {arrivals.length>0&&<button title={'本期新增 '+arrivals.length+' 个内置组件'} aria-pressed={newOnly}
        onClick={()=>{personal.show('all');reset();setRecent(true)}}>上新</button>}
      {([['mine','个人库'],['stars','收藏']] as const).map(([key,title])=><button key={key} aria-pressed={tab===key} onClick={()=>{personal.show(key);reset()}}>{title}</button>)}
      {!adding&&<IconButton label="管理个人库" onClick={()=>manage?.()}><FolderHeart/></IconButton>}
    </div>}
    <div className="search-row">
      <div className="search-field"><Search/><input aria-label="搜索组件" maxLength={250} value={query} placeholder="搜索组件…" onChange={e=>setQuery(e.target.value)}/>
        {query?<IconButton label="清空搜索" onClick={()=>setQuery('')}><X/></IconButton>:<kbd>/</kbd>}</div>
      <IconButton label="筛选条件" aria-pressed={detail||!!constraints} className="filter-button" onClick={()=>setDetail(!detail)}>
        <SlidersHorizontal/>{constraints>0&&<i/>}
      </IconButton>
    </div>
    {detail&&<div className="filter-panel">
      {Object.entries({usage:'用途',style:'风格',trigger:'触发方式',stack:'技术栈'}).map(([k,v])=>
        <Select key={k} label={v} value={filters[k]||''} options={{'':v,...Object.fromEntries(
          [...new Set(all.flatMap(m=>m.tags[k]))].map(w=>[w,k==='trigger'?triggerLabels[w as keyof typeof triggerLabels]:w]))}}
        onChange={value=>setFilters({...filters,[k]:value})}/>)}
      <button className="link" onClick={reset}>清除筛选</button>
    </div>}
    <div className="categories">{Object.entries({'':'全部',...categories}).map(([k,v])=>
      <button key={k} aria-pressed={category===k} onClick={()=>setCategory(k)}>{v}</button>)}</div>
    <div className="library-scroll">
      <div className={'preset-grid'+(list?' list':'')}>
        {entries.map(e=><article key={e.id} className="preset personal-card">
          <button className="preset-pick" aria-label={(e.kind==='reference'?'查看参考 ':adding?'添加预设 ':'预览预设 ')+e.name}
            title={[e.name,labelOf[e.kind],e.folder,...e.tags].filter(Boolean).join(' · ')}
            onClick={()=>e.kind==='reference'?manage?.(e):open?.(e,adding)}>
            <EntryThumb library={library} item={e}/>
            <span className="preset-name">{e.name}{list&&<small>{e.folder||labelOf[e.kind]}</small>}</span>
            <span className="preset-kind">{labelOf[e.kind]}</span>
          </button>
          {!adding&&<>
            <StarButton name={e.name} starred={e.star} click={()=>void personal?.star(e)}/>
            <IconButton className="card-manage" label={'管理 '+e.name} onClick={()=>manage?.(e)}><Ellipsis/></IconButton>
            {e.kind!=='reference'&&<IconButton className="add-layer" label={'叠加预设 '+e.name} onClick={()=>open?.(e,true)}><Plus/></IconButton>}
          </>}
        </article>)}
        {matches.map(m=><article key={m.id} className={'preset'+(!adding&&m.id===active?' selected':'')}>
          <button className="preset-pick" aria-label={(adding?'添加 ':'预览 ')+m.name} aria-pressed={!adding&&m.id===active}
            title={m.description} onClick={()=>adding?add(m):pick(m)}>
            <Thumb m={m} hash={library.thumbs[refKey(m)]}/>
            <span className="preset-name">{m.name}{list&&<small>{m.tags.stack[0]}</small>}</span>
            {!adding&&m.id===active&&<span className="check"><Check/></span>}
          </button>
          {!adding&&personal&&<StarButton name={m.name} starred={!!pinned(m)} click={()=>fav(m)}/>}
          {!adding&&<IconButton label={'叠加 '+m.name} className="add-layer" onClick={()=>add(m)}><Plus/></IconButton>}
        </article>)}
      </div>
      {!matches.length&&!entries.length&&(tab!=='all'&&!query&&!category&&!constraints?
        <div className="empty">{stars?<Star/>:<Bookmark/>}<b>{stars?'还没有收藏':'把常用动效放在这里'}</b>
          <small>{stars?'点卡片上的星标即可收藏。':'导入网页动效，或把当前编辑保存为预设。'}</small>
          {!adding&&!stars&&<button className="link" onClick={importer}>导入组件</button>}
        </div>:<div className="empty"><SearchX/><b>没有匹配的组件</b><button className="link" onClick={reset}>显示全部组件</button></div>)}
    </div>
  </aside>
}
function StarButton({name,starred,click}:{name:string;starred:boolean;click:()=>void}){
  return <IconButton label={(starred?'取消收藏 ':'收藏 ')+name} className="star-preset" aria-pressed={starred} onClick={click}>
    <Star fill={starred?'currentColor':'none'}/>
  </IconButton>
}
export function EntryThumb({library,item}:{library:LibraryData;item:Entry}){
  const m=manifestOf(library,item)
  if(item.thumbnail)return <span className="thumbnail user-thumb"><img alt="" loading="lazy" src={'/api/snapshot?id='+item.id+'&rev='+item.rev}/></span>
  if(m)return <Thumb m={m} hash={library.thumbs[refKey(m)]}/>
  return <span className="thumbnail ref-thumb"><Link2/></span>
}

