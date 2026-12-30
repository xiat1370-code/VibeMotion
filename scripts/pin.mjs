import fs from 'node:fs'
import {inspect,stockIndex} from '../packages/registry/index.mjs'
import {json,pretty,check} from '../packages/core/paths.mjs'
// Maintainer workflow. Never executed at startup. Always pin by explicit name.
const requested=process.argv.slice(2)
const pins=fs.existsSync(stockIndex)?json(stockIndex):[]
for(const name of requested) {
  const dir='packages/presets/'+name
  const r=inspect(dir)
  const prev=pins.find(x=>x.key===r.key)
  if(prev)check(prev.sha256===r.hash,'同版本已锁定，先增加版本号 '+r.key)
  else pins.push({key:r.key,sha256:r.hash,dir})
}
if(requested.length)fs.writeFileSync(stockIndex,pretty(pins))
console.log(pins.map(x=>x.key))

