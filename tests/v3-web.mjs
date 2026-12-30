// Read public pages without scripts. No acceptance, registry writes or redistribution.
import {openPicker} from '../packages/importer/browser.mjs'
import {vectorDraft,validateSamples,vectorFiles} from '../packages/importer/recipe.mjs'
import {auditPackage} from '../packages/exporter/source.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {at,ensure,pretty} from '../packages/core/paths.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const report=[],browser=await browserSession({cpu:true})
try{
  for (const url of ['https://tobiasahlin.com/spinkit/','https://loading.io/css/']){
    const h=await openPicker({url,scripts:false})
    try{
      let list=(await h.start()).list
      for(let i=0;i<8&&!list.some(t=>/double-bounce1|lds-dual-ring/.test(t.label));i++){
        await new Promise(r=>setTimeout(r,500));list=(await h.action({kind:'scan'})).list
      }
      const pick=el=>h.action({kind:'pick',id:el.id})
      const m=list.find(v=>/double-bounce1$/.test(v.label))
      const nodes=url.includes('spinkit')?[(await pick(m)).parent,list.find(v=>/^div\.sk-chase$/.test(v.label)),list.find(v=>/rotating-plane/.test(v.label))]:[list.find(v=>/lds-dual-ring/.test(v.label))]
      for(const e of nodes){
        const info=await pick(e)
        const raw=validateSamples({nodes:info.nodes,effects:info.effects})
        const selected=raw.effects.flatMap((a,i)=>a.reason?[]:[i])
        console.log(e.label,selected.length,raw.nodes.filter(n=>n.label.includes('::')).slice(0,1).map(n=>[n.w,n.h,n.dash]))
        const draft=vectorDraft(raw,selected)
        const files=vectorFiles(draft,{name:'网页动效预检',category:'fx'},{kind:'网页',label:url,warnings:info.warnings})
        const manifest=JSON.parse(files['manifest.json'])
        const test=JSON.parse(files['test.json'])
        const result=await auditPackage({key:manifest.id+'@'+manifest.version,manifest,files,test},browser)
        assert.ok(result.changed&&result.repeatable)
        const record={url,element:e.label,actions:selected.length,fields:Object.keys(draft.fields).length,frames:result.times.length,distinct:new Set(result.hashes).size,changed:result.changed,repeatable:result.repeatable}
        report.push(record);console.log('✓',JSON.stringify(record))
      }
    }finally{await h.close()}
  }
  assert.equal(report.length,4);ensure(at('reports'));fs.writeFileSync(at('reports','v3-web.json'),pretty(report))
}finally{await browser.close()}
