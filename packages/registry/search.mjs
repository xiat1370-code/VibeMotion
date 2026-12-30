import {isArrival} from './arrivals.mjs'
export const categories={text:'文字',ui:'交互',fx:'光效',scene:'场景'}
export const triggerLabels={time:'时间',click:'点击',hover:'悬停',scroll:'滚动'}
const lower=s=>String(s).normalize('NFKC').toLowerCase().trim()
const words=s=>lower(s).split(/[\s·,，、/]+/).filter(Boolean)
export function versionCompare(a,b) {
  const x=a.split('.').map(Number),y=b.split('.').map(Number)
  return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]
}
export function latest(all) {
  const keep=new Map()
  for(const m of all)if(!keep.has(m.id)||versionCompare(m.version,keep.get(m.id).version)>0)keep.set(m.id,m)
  return [...keep.values()]
}
export function search(all,query='',filters={},limit=100) {
  const terms=words(query)
  return all.map((m,index)=>{
    const {category,style,usage,stack,trigger}=filters
    if(category&&category!==m.category || trigger&&!m.supportedTriggers.includes(trigger) ||
      style&&!m.tags.style.includes(style) || usage&&!m.tags.usage.includes(usage) || stack&&!m.tags.stack.includes(stack))return null
    const labels=lower([m.id,m.name,m.description,categories[m.category],isArrival(m)?'上新 本期新增':'',...Object.values(m.tags).flat(),...m.supportedTriggers.map(t=>triggerLabels[t])].join(' '))
    let score=0
    for(const term of terms) {
      if(lower(m.name).includes(term))score+=20
      else if(m.id.includes(term))score+=14
      else if(labels.includes(term))score+=10
      else if(/^[\p{Script=Han}]{3,}$/u.test(term)) {
        // Accept a contiguous query made of longer known keywords, e.g. 粒子标题.
        const reached=new Set([0])
        for(let i=0;i<term.length;i++)if(reached.has(i)){
          for(let j=i+2;j<=term.length;j++)if(labels.includes(term.slice(i,j)))reached.add(j)
        }
        if(!reached.has(term.length))return null
        score+=6
      }else return null
    }
    return {m,index,score}
  }).filter(Boolean).sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,limit).map(row=>row.m)
}

