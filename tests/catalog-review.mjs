// Authoring checks for trusted built-in packages, before pinning a new version.
// No personal registry or project files are loaded. Never pass an imported folder.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {PNG} from 'pngjs'
import {at,ensure,pretty,segment,digest} from '../packages/core/paths.mjs'
import {inspect} from '../packages/registry/index.mjs'
import {browserSession} from '../packages/core/environment.mjs'
import {auditPackage,bundle} from '../packages/exporter/source.mjs'
import {openSurface} from '../packages/exporter/browser.mjs'
import {projectOf} from '../packages/renderer/project.mjs'

const [batch,...names]=process.argv.slice(2)
assert(batch&&names.length,'node tests/catalog-review.mjs <batch> <new preset folders...>')
const out=ensure(at('reports','catalog-42'))
const rows=names.map(n=>inspect('packages/presets/'+segment(n)))
const label=segment(batch)
const browser=await browserSession()
const results=[],errors=[]
const save=(name,blob)=>fs.writeFileSync(path.join(out,name),blob)
function alpha(bytes){
  const {width:w,height:h,data}=PNG.sync.read(bytes)
  let left=w,top=h,right=-1,bottom=-1,opaque=0,partial=0,clear=0
  for(let i=0;i<w*h;i++){
    const a=data[4*i+3]
    if(a===255)opaque++
    else if(a===0)clear++
    else partial++
    if(a<28)continue
    const x=i%w,y=Math.floor(i/w)
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
  return {opaque,partial,clear,bounds:right<0?null:[left,top,w-1-right,h-1-bottom]}
}
try{
  for(const row of rows){
    const {manifest:m}=row
    try{
      const report=await auditPackage(row,browser,b=>save(row.hash+'.png',b))
      const surface=await openSurface(await bundle([row]),{browser})
      try{
        const proj=projectOf(m)
        await surface.load(proj,960,540)
        const sample=await surface.capture(m.preview.time)
        const info=alpha(sample)
        assert(info.bounds&&info.partial&&info.clear,'preview needs visible ink and transparency')
        save(m.id+'-alpha.png',sample)
        proj.backgroundMode='color';proj.backgroundColor=m.preview.background
        await surface.load(proj,1280,720)
        save(m.id+'.png',await surface.capture(m.preview.time))
        const alt=projectOf(m,m.exampleParams)
        await surface.load(alt,540,540)
        const variant=await surface.capture(m.preview.time)
        save(m.id+'-example.png',variant)
        assert(alpha(variant).bounds,'empty example')
        const a=await surface.capture(.32*m.defaultDuration)
        await surface.capture(.74*m.defaultDuration)
        assert((await surface.capture(.32*m.defaultDuration)).equals(a),'non-deterministic example')
        const frames=new Set(report.hashes).size
        results.push({id:m.id,name:m.name,key:row.key,hash:row.hash,frames,info,signature:digest(report.hashes.join('')),changed:report.changed,repeatable:report.repeatable,fields:Object.keys(m.parameterSchema).length})
        console.log(m.id,frames,'frames',info.bounds,info.opaque,'opaque')
      }finally{await surface.close()}
    }catch(e){
      console.error(row.key,e.message.slice(0,330))
      errors.push({key:row.key,message:e.stack?.slice(0,800)})
    }
    save(label+'.json',pretty({results,errors}))
  }
  const page=await browser.newPage({viewport:{width:1180,height:450},deviceScaleFactor:1,offline:true})
  await page.setContent('<style>*{box-sizing:border-box}body{margin:0;background:#0d0e13;padding:22px;color:#eeeef6;font:17px "Microsoft YaHei",sans-serif;display:grid;grid-template-columns:repeat(3,1fr);gap:24px 16px}img{width:100%;border-radius:9px;display:block;margin-bottom:9px}small{display:block;color:#9d9db0;font:13px/1.55 Consolas,monospace}</style>')
  for(const r of results){
    const img=fs.readFileSync(path.join(out,r.id+'.png')).toString('base64')
    await page.evaluate(async({img,r})=>{
      const block=document.createElement('div'),picture=document.createElement('img')
      const id=document.createElement('small')
      picture.src='data:image/png;base64,'+img;id.textContent=r.id
      block.append(picture,r.name,id);document.body.append(block)
      await picture.decode()
    },{img,r})
  }
  await page.screenshot({path:path.join(out,label+'.png'),fullPage:true})
  await page.close()
  assert.equal(errors.length,0,JSON.stringify(errors))
  assert.equal(new Set(results.map(r=>r.signature)).size,rows.length,'duplicate motion')
}finally{await browser.close()}
