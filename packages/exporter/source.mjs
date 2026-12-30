import fs from 'node:fs'
import path from 'node:path'
import {build} from 'esbuild'
import {PNG} from 'pngjs'
import {at,root,check,pretty,digest,outputDir,ensure,newFile,uid,json} from '../core/paths.mjs'
import {registry,checkImport,stock} from '../registry/index.mjs'
import {validateParams, validateProject} from '../registry/schema.mjs'
import {projectOf,keyOf,outputSelection} from '../renderer/project.mjs'
import {openSurface} from './browser.mjs'
import {alphaStats} from './encoder.mjs'

const fontRoot=at('node_modules/@fontsource-variable/space-grotesk')
const fontURI='data:font/woff2;base64,'+fs.readFileSync(path.join(fontRoot,'files/space-grotesk-latin-wght-normal.woff2')).toString('base64')
export const projectLicense=fs.readFileSync(at('packages/exporter/LICENSE.txt'),'utf8')
const presetBanner='/*!\n'+projectLicense+'*/\n'
const fontLicense=fs.readFileSync(path.join(fontRoot,'LICENSE'),'utf8')
const threeLicense=()=>fs.readFileSync(at('node_modules/three/LICENSE'),'utf8')
// Use only trusted, bundled notices in inline scripts. Personal preset files stay verbatim.
function runtimeNotice(rows){
  const notices=['VibeMotion runtime & original built-in presets\n'+projectLicense,'Space Grotesk\n'+fontLicense]
  if(rows.some(r=>r.manifest.dependencies.three))notices.push('Three.js\n'+threeLicense())
  return '/*!\n'+notices.join('\n').replaceAll('*/','* /')+'\n*/'
}
const engineFiles=['player.mjs','math.mjs','type.mjs','motion.mjs','project.mjs','gpu.mjs','glb.mjs']
const runtime=()=>Object.fromEntries(engineFiles.map(name=>['renderer/'+name,fs.readFileSync(at('packages','renderer',name),'utf8')]))
function entry(rows) {
  return [
    "import { buildRuntime, bindInteractions } from './renderer/player.mjs'",
    ...rows.map((r,i)=>'import effect'+i+' from "./presets/'+r.key+'/index.mjs"'),
    'const app=buildRuntime({'+rows.map((r,i)=>JSON.stringify(r.key)+':effect'+i).join(',')+'},'+JSON.stringify(fontURI)+','+
      JSON.stringify(Object.fromEntries(rows.map(r=>[r.key,Object.fromEntries(Object.entries(r.manifest.parameterSchema)
        .filter(([,v])=>v.animatable&&v.type==='number').map(([k,{min,max,step}])=>[k,{min,max,step}]))])))+')',
    'export const {mount,fontsReady,keys}=app',
    'export {bindInteractions}',
    'export const triggers='+JSON.stringify(Object.fromEntries(rows.map(r=>[r.key,r.manifest.supportedTriggers])))
  ].join('\n')+'\n'
}
let studioCache
export async function studioBundle(index=registry()) {
  if(!studioCache||studioCache.hash!==index.hash)studioCache={hash:index.hash,promise:bundle([...index.rows.values()])}
  return studioCache.promise
}
export async function bundle(rows) {
  const virtual={'main.mjs':entry(rows),...runtime()}
  for(const r of rows)virtual['presets/'+r.key+'/index.mjs']=r.files['index.mjs']
  const result=await build({
    absWorkingDir:root,bundle:true,logLevel:'silent',entryPoints:['main.mjs'],target:'es2022',minify:true,
    banner:{js:runtimeNotice(rows)},write:false,format:'iife',globalName:'VibeMotion',platform:'browser',charset:'utf8',legalComments:'inline',
    plugins:[{name:'reviewed-only',setup(api) {
      api.onResolve({filter:/.*/},args=>{
        if(args.kind==='entry-point')return {path:'main.mjs',namespace:'approved'}
        if(args.namespace!=='approved')return
        if(args.importer.startsWith('presets/')) {
          const preset=rows.find(r=>args.importer==='presets/'+r.key+'/index.mjs')
          checkImport(preset?.manifest,args.path,args.kind)
          return api.resolve(args.path,{resolveDir:root,kind:'import-statement'})
        }
        const filename=path.posix.normalize(path.posix.join(path.posix.dirname(args.importer),args.path))
        check(Object.hasOwn(virtual,filename),'模块未声明 '+filename)
        return {path:filename,namespace:'approved'}
      })
      api.onLoad({filter:/.*/,namespace:'approved'},args=>({contents:virtual[args.path],loader:'js',resolveDir:root}))
    }}]
  })
  return result.outputFiles[0].text
}
export async function auditPackage(row,browser,onPreview) {
  const source=await bundle([row])
  const surface=await openSurface(source,{browser})
  const smoke=(async()=>{
    const project=projectOf(row.manifest)
    await surface.load(project,640,360)
    const frames=[]
    for(const t of row.test.times)frames.push(await surface.capture(t))
    const hashes=frames.map(f=>digest(f))
    const alpha=frames.map(f=>alphaStats(PNG.sync.read(f).data))
    check(new Set(hashes).size>=2&&alpha.some(s=>s.max>0),'测试片段没有可见运动')
    if(row.manifest.supportsAlpha)check(alpha.some(s=>s.clear&&s.partial),'未通过透明像素测试')
    const repeated=await surface.capture(row.test.times[0])
    check(frames[0].equals(repeated),'回到相同时间后像素不一致')
    await surface.load(projectOf(row.manifest,row.test.change),640,360)
    let changed=false
    for(let i=0;i<frames.length&&!changed;i++)changed=!frames[i].equals(await surface.capture(row.test.times[i]))
    check(changed,'示例参数没有改变画面')
    if(onPreview){
      project.backgroundMode='color'
      project.backgroundColor=row.manifest.preview.background
      project.layers[0].scale=row.manifest.preview.zoom
      await surface.load(project,400,250)
      onPreview(await surface.capture(row.manifest.preview.time))
    }
    return {key:row.key,bytes:Buffer.byteLength(source),times:row.test.times,hashes,alpha,changed,repeatable:true}
  })()
  let timer
  try {return await Promise.race([smoke,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('隔离测试超时')),30000)})])}
  finally {clearTimeout(timer);await surface.close()}
}

const boot=String.raw`(async()=>{
  const canvas=document.querySelector('canvas')
  const project=globalThis.VibeMotionProject
  const player=await VibeMotion.mount(canvas,project)
  const layer=[...project.layers].reverse().find(l=>VibeMotion.triggers[l.id+'@'+l.version].length>1)||project.layers[0]
  const modes=VibeMotion.triggers[layer.id+'@'+layer.version]
  if(modes.includes('click'))canvas.setAttribute('role','button')
  if(modes.includes('scroll'))canvas.style.touchAction='none'
  const unbind=VibeMotion.bindInteractions(canvas,player,{layer:layer.uid,triggers:VibeMotion.triggers[layer.id+'@'+layer.version]})
  globalThis.motion=player
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)player.setTime(project.timeline.duration*.38)
  else player.play()
  document.addEventListener('keydown',e=>{
    if(e.code==='Space'&&!e.defaultPrevented){e.preventDefault();player.playing?player.pause():player.play()}
  })
  window.addEventListener('pagehide',()=>{unbind();player.dispose()},{once:true})
})().catch(err=>{document.querySelector('output').textContent=err.message;console.error(err)})
`
function documentParts(project) {
  const {width,height}=project.canvasSize
  return '<!doctype html>\n<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>VibeMotion · Standalone</title><style>*{box-sizing:border-box}html,body{margin:0;background:#090a10;color:white}body{min-height:100dvh;display:grid;place-content:center}canvas{width:min(100vw,100dvh * '+width+'/'+height+');height:auto;display:block}output{color:#ff8787}</style>'+
    '<canvas aria-label="动效预览" tabindex="0" width="'+width+'" height="'+height+'"></canvas><output role="alert"></output>\n'
}
function safeJS(code){return code.replace(/<\/script/ig,'<\\/script')}
export async function makeSource(scene,index=registry()) {
  const project=outputSelection(validateProject(scene,index.manifest),undefined,undefined,index.manifest)
  if(!project.layers.length)throw Error('请先显示要导出源码的图层')
  const refs=[...new Set(project.layers.map(keyOf))]
  const rows=refs.map(index.resolve)
  const code=await bundle(rows)
  const config='globalThis.VibeMotionProject='+pretty(project).replaceAll('<','\\u003c')
  const source=Object.fromEntries(rows.map(r=>[r.key,
    (r.folder&&path.dirname(r.folder)===stock?presetBanner:'')+r.files['index.mjs']]))
  const html=documentParts(project)+'<script>'+safeJS(code)+'</script><script>'+config+'</script><script>'+safeJS(boot)+'</script></html>'
  return {source,html,project,code,config,rows}
}
function packageData(dependencies) {
  const lock=json(at('package-lock.json'))
  const name='vibemotion-standalone'
  const pkg={name,version:'1.0.0',type:'module',private:true,scripts:{build:'node rebuild.mjs'},
    dependencies,devDependencies:{esbuild:lock.packages[''].dependencies.esbuild}}
  const packages={'':{name,version:pkg.version,dependencies,devDependencies:pkg.devDependencies}}
  for(const [key,row] of Object.entries(lock.packages))if(key==='node_modules/esbuild'||key.startsWith('node_modules/@esbuild/')||
    (key==='node_modules/three'&&dependencies.three))packages[key]=row
  return {'package.json':pretty(pkg),'package-lock.json':pretty({name,version:pkg.version,lockfileVersion:3,requires:true,packages})}
}
export async function exportSource(scene,out) {
  const target=outputDir(out||('source-'+uid()))
  const {rows,project,code,config}=await makeSource(scene)
  const deps=Object.assign({},...rows.map(r=>r.manifest.dependencies))
  const files={...runtime(),...packageData(deps),'main.mjs':entry(rows),
    'vibemotion.js':code,'scene.json':pretty(project),'config.js':config,'example.js':boot,
    'index.html':documentParts(project)+'<script src="vibemotion.js"></script><script src="config.js"></script><script src="example.js"></script></html>\n',
    'licenses/VibeMotion.txt':projectLicense,
    'licenses/Space-Grotesk.txt':fontLicense,
    'licenses/esbuild.txt':fs.readFileSync(at('node_modules/esbuild/LICENSE.md'),'utf8'),
    'rebuild.mjs':"import { build } from 'esbuild'\nimport fs from 'node:fs'\nconst notices=['VibeMotion','Space-Grotesk','three'].map(name=>'licenses/'+name+'.txt').filter(p=>fs.existsSync(p)).map(p=>p+'\\n'+fs.readFileSync(p,'utf8')).join('\\n').replaceAll('*/','* /')\nawait build({banner:{js:'/*!\\n'+notices+'\\n*/'},entryPoints:['main.mjs'],format:'iife',globalName:'VibeMotion',target:'es2022',bundle:true,minify:true,outfile:'vibemotion.js'})\nfs.writeFileSync('config.js','globalThis.VibeMotionProject='+JSON.stringify(JSON.parse(fs.readFileSync('scene.json','utf8'))))\n",
    'README.md':fs.readFileSync(at('packages/exporter/standalone.md'),'utf8')+'\n'+rows.map(r=>'- ['+r.manifest.name+'](presets/'+r.key+'/README.md) · '+r.key).join('\n')+'\n'}
  if(deps.three)files['licenses/three.txt']=threeLicense()
  for(const r of rows)for(const [name,data] of Object.entries(r.files))files['presets/'+r.key+'/'+name]=data
  ensure(path.dirname(target))
  fs.mkdirSync(target)
  for(const [name,data] of Object.entries(files)) {
    const dest=path.join(target,name)
    ensure(path.dirname(dest));newFile(dest,data)
  }
  return {directory:target,entry:path.join(target,'index.html'),components:rows.map(r=>r.key),files:Object.keys(files),dependencies:deps}
}
export function exportPreset(ref,out,params) {
  const m=registry().manifest(ref)
  return exportSource(projectOf(m,validateParams(m,params)),out)
}

