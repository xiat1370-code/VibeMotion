import fs from 'node:fs'
import { browserSession } from '../packages/core/environment.mjs'
import { at, ensure, pretty } from '../packages/core/paths.mjs'
import { inspect,registry } from '../packages/registry/index.mjs'
import { auditPackage, bundle } from '../packages/exporter/source.mjs'
import { openSurface } from '../packages/exporter/browser.mjs'
import { demoBackdrop } from '../packages/renderer/backdrop.mjs'
import { projectOf } from '../packages/renderer/project.mjs'
const names=process.argv.slice(2)
const rows=names.length?names.map(name=>inspect('packages/presets/'+name)):[...registry().rows.values()]
const browser=await browserSession()
const results=[]
try {
  ensure(at('reports','previews'))
  for(const row of rows) {
    const m=row.manifest
    const check=await auditPackage(row,browser)
    results.push(check)
    console.log(check.key,check.bytes,'repeatable',check.repeatable,check.changed,check.alpha.map(a=>a.solid))
    const surface=await openSurface(await bundle([row]),{browser})
    try {
      const p=projectOf(m)
      p.backgroundMode='color';p.backgroundColor=m.preview.background
      if(m.requiresBackdrop) {
        p.assets.backdrop=await surface.page.evaluate('('+demoBackdrop.toString()+')()')
        p.backgroundMode='image'
      }
      await surface.load(p,1280,720)
      fs.writeFileSync(at('reports','previews',m.id+'.png'),await surface.capture(m.preview.time))
      await surface.load({...p,layers:[{...p.layers[0],scale:m.preview.zoom}]},400,250)
      ensure(at('packages','thumbnails'))
      fs.writeFileSync(at('packages','thumbnails',row.hash+'.png'),await surface.capture(m.preview.time))
    } finally {await surface.close()}
  }
  fs.writeFileSync(at('reports','components-'+rows.length+'.json'),pretty(results))
}finally{await browser.close()}

