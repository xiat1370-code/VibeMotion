import fs from 'node:fs'
import {inspect,registry} from '../packages/registry/index.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {openSurface} from '../packages/exporter/browser.mjs'
import {bundle} from '../packages/exporter/source.mjs'
import {projectOf} from '../packages/renderer/project.mjs'
import {at,pretty,ensure} from '../packages/core/paths.mjs'
import {demoBackdrop} from '../packages/renderer/backdrop.mjs'

ensure(at('reports'))
const ids=process.argv.slice(2)
const rows=ids.length?ids.map(name=>inspect('packages/presets/'+name)):[...registry().rows.values()]
const browser=await browserSession()
const surface=await openSurface(await bundle(rows),{browser})
const output=[]
try {
  const plate=await surface.page.evaluate('('+demoBackdrop.toString()+')(640,360)')
  for(const {manifest:m} of rows) {
    const project=projectOf(m)
    if(m.requiresBackdrop){project.backgroundMode='image';project.assets.backdrop=plate}
    if(m.id==='text.numeric-counter')project.layers[0].params.to=2364.52
    await surface.load(project,480,270)
    const checks=await surface.page.evaluate(async({m,p})=>{
      const player=globalThis.framePlayer,times=[.18,.43,.72,.927,.086,.32,.58,.97]
      const capture=u=>player.renderFrame(u*m.defaultDuration).toDataURL()
      const base=times.map(capture)
      const result={}
      for(const [key,d] of Object.entries(m.parameterSchema)) {
        const old=p[key]
        const when={}
        if(key==='endColor'&&m.parameterSchema.gradient)when.gradient=true
        if(['leading','align'].includes(key)&&m.parameterSchema.text?.multiline)when.text='动作\nVIBE'
        if(['shadowColor','glowColor','outlineColor'].includes(key)){
          const target=key.slice(0,-5)
          if(m.parameterSchema[target])when[target]=Math.min(12,m.parameterSchema[target].max)
        }
        let reference=base
        if(Object.keys(when).length){
          await player.setParams(when)
          reference=times.map(capture)
        }
        const sample=d.type==='number'?(old===d.max?d.min:d.max):
          d.type==='select'?d.options.find(o=>o.value!==old).value:
          d.type==='boolean'?!old:d.type==='color'?'#48DD53':'AB'
        await player.setParams({[key]:sample})
        const idx=times.findIndex((u,i)=>capture(u)!==reference[i])
        result[key]={changed:idx!==-1,phase:times[idx],testValue:sample,prerequisites:when}
        await player.setParams({[key]:old,...Object.fromEntries(Object.keys(when).map(k=>[k,p[k]]))})
      }
      return result
    },{m,p:project.layers[0].params})
    const errors=Object.keys(checks).filter(k=>!checks[k].changed)
    output.push({id:m.id,version:m.version,checks,errors})
    console.log(m.id,Object.keys(checks).length,errors.length?'FAILED '+errors.join(', '):'OK')
  }
  fs.writeFileSync(at('reports','parameters.json'),pretty(output))
  if(output.some(entry=>entry.errors.length))process.exitCode=1
}finally{await surface.close();await browser.close()}

