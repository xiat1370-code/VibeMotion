// Network QA. Do not install or redistribute any external component.
import {createImporter} from '../packages/importer/index.mjs'
import {offlinePool} from '../packages/importer/pool.mjs'
import {at,ensure,pretty} from '../packages/core/paths.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const pool=offlinePool(),api=createImporter({pool},()=>4186)
ensure(at('reports'))
const summary=[]
try{
  for(const slug of ['n3r4zzurr0/svg-spinners','tobiasahlin/SpinKit']){
    const {id,repo}=await api.action({op:'open',source:'github',url:'https://github.com/'+slug})
    const {items}=await api.action({op:'discover',id})
    const rows=[]
    for(const [i,r] of items.entries()){
      if(i%8===0)await api.action({op:'clearBatch',id})
      try{
        const plan=await api.action({op:'batchReview',key:r.key,id})
        assert.equal(plan.manifest.license,'MIT')
        assert.match(plan.licenseText,/permission is hereby granted/i)
        rows.push({title:r.title,passed:true,parameters:Object.keys(plan.manifest.parameterSchema).length})
      }catch(e){rows.push({title:r.title,passed:false,reason:e.message})}
    }
    const report={slug,sha:repo.sha,files:repo.files.length,candidates:items.length,passed:rows.filter(r=>r.passed).length,rows}
    console.log(slug,report.passed,'/',items.length,rows.filter(r=>!r.passed))
    summary.push(report)
    fs.writeFileSync(at('reports','v3-public.json'),pretty(summary))
    await api.action({op:'close',id})
    assert(report.passed>0)
  }
}finally{api.close();pool.close()}
