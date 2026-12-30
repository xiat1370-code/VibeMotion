import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {at,ensure,pretty,root,digest,safe} from '../packages/core/paths.mjs'
import {openCollection} from '../packages/collection/index.mjs'
import {registry} from '../packages/registry/index.mjs'
import {isolated} from './isolated.mjs'
isolated()
const source=process.env.VM_QA_COLLECTION
assert.match(source,/^acceptance-[0-9a-f]{8}$/)
const parent=path.dirname(path.dirname(root))
const backupFile=path.join(parent,source,path.basename(root),'local','qa-collection.json')
const backup=JSON.parse(fs.readFileSync(backupFile,'utf8'))
const db=openCollection()
try{
 assert.equal(db.list().items.length,0)
 const plan=await db.action({op:'restore',backup})
 assert.equal(plan.packages.length,2)
 assert.equal(plan.items,backup.records.length)
 assert.throws(()=>registry().resolve('ui.sunrise'))
 const bad=structuredClone(backup)
 const pack=bad.packages.find(p=>p.ref==='ui.sunrise@1.0.0')
 pack.files['index.mjs']+='\nwindow.bad=true'
 pack.hash=digest(JSON.stringify(Object.fromEntries(Object.entries(pack.files).sort(([a],[b])=>a<b?-1:1))))
 await assert.rejects(()=>db.action({op:'restore',backup:bad}),/模板|脚本|绘制器/)
 assert.equal(db.list().items.length,0)
 const result=await db.action({op:'restore',backup,approve:plan.signature})
 assert.equal(result.items,backup.records.length)
 const store=db.list()
 assert.equal(store.items.length,result.items)
 assert.deepEqual(store.favorites,backup.favorites)
 for(const row of store.items){
   if(row.kind==='reference')continue
   const scene=await db.action({op:'get',id:row.id})
   assert.ok(scene.layers.length)
   for(const l of scene.layers)assert.ok(registry().resolve(l.id+'@'+l.version))
 }
 const r=await db.action({op:'restore',backup})
 assert.equal(r.skipped,store.items.length)
 console.log('✓ 新目录迁移、被篡改源码拦截、指纹、项目引用与收藏复核',result)
 ensure(at('reports'))
 fs.writeFileSync(safe(at('reports'),at('reports/migration.json')),pretty(result))
}finally{db.close()}
