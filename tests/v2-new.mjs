import fs from 'node:fs'
import path from 'node:path'
import {isolated} from './isolated.mjs'
import {at,ensure,pretty,newFile} from '../packages/core/paths.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {inspect} from '../packages/registry/index.mjs'
import {auditPackage} from '../packages/exporter/source.mjs'
isolated()
const out=ensure(at('reports','thumbs'))
const names=fs.readdirSync(at('packages','presets')).filter(n=>n.endsWith('@1.1.0')&&!n.startsWith('text.'))
const report=[]
const browser=await browserSession()
try{
  for(const id of names){
    const row=inspect('packages/presets/'+id)
    const audit=await auditPackage(row,browser,bytes=>newFile(path.join(out,row.hash+'.png'),bytes))
    console.log(id,'✓',audit.changed,audit.repeatable)
    report.push({id,hash:row.hash,audit})
  }
}finally{await browser.close()}
newFile(at('reports','new-presets.json'),pretty(report))
process.argv=[...process.argv.slice(0,2),...names]
await import('./parameters.mjs')
