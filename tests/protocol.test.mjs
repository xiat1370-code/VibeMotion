import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {at,uid,safe,ensure,newFile,outputDir,segment,exportsRoot} from '../packages/core/paths.mjs'
import {registry,validateDirectory,register} from '../packages/registry/index.mjs'
import {validateProject,validateParams,validateManifest,settingsSchema} from '../packages/registry/schema.mjs'
import {versionCompare,latest,search} from '../packages/registry/search.mjs'
import {projectOf,makeLayer,estimate,stretch,keyOf,migrate} from '../packages/renderer/project.mjs'
import {seeded,sampleCurve,chars,ease,mod,blend} from '../packages/renderer/math.mjs'
import {readGLB} from '../packages/renderer/glb.mjs'
import {backdropInfo} from '../packages/renderer/backdrop-info.mjs'
import {projectInput} from '../packages/core/projects.mjs'
import {composite,diffAlpha,edgeError} from '../packages/exporter/verify.mjs'
import {alphaStats,makeArgs} from '../packages/exporter/encoder.mjs'
import {freezeJob} from '../packages/exporter/render.mjs'
import {modelUri,plate,uri} from './fixtures.mjs'

const lib=registry(),glyph=lib.manifest('text.glyph-reveal@1.0.0'),particle=lib.manifest('text.particle-deconstruct@1.0.0')
const lens=lib.manifest('ui.liquid-glass-card@1.0.0')
const clone=structuredClone
const P=()=>projectOf(glyph)
const verify=p=>validateProject(p,lib.manifest)
test('all pinned versions are well formed and examples restore their defaults',()=>{
  assert.ok(lib.rows.size>=12)
  for(const [k,r] of lib.rows){
    assert.equal(keyOf(r.manifest),k)
    assert.equal(r.hash.length,64)
    assert.deepEqual(verify(projectOf(r.manifest)),projectOf(r.manifest))
    assert.deepEqual(validateParams(r.manifest,{}),makeLayer(r.manifest).params)
  }
})
test('English, Chinese, compound query, NFKC, limit and all filters',()=>{
  for(const q of ['粒子标题','粒子 解构 标题','Particle Deconstruct','ＰＡＲＴＩＣＬＥ　ＴＩＴＬＥ','消散，粒子']){
    assert.equal(search([particle,glyph],q)[0]?.id,particle.id)
  }
  assert.equal(lib.search('glass',{trigger:'hover',category:'ui'})[0].id,lens.id)
  assert.equal(lib.search('粒子',{usage:'标题',style:'粒子',stack:'Canvas2D',category:'text',trigger:'time'},1).length,1)
  assert.deepEqual(lib.search('不存在的标签'),[])
  assert.throws(()=>lib.search('',{trigger:'other'}))
})
test('numeric SemVer ordering and stable historical lookups',()=>{
  assert.ok(versionCompare('1.10.0','1.9.19')>0)
  assert.ok(versionCompare('2.0.0','1.10.0')>0)
  assert.equal(latest([glyph,{...glyph,version:'2.0.0'},glyph]).length,1)
  assert.equal(lib.manifest(keyOf(glyph)).version,'1.0.0')
  for(const id of ['bad','text.test-no-such-id','text.particle-deconstruct@999.0.0'])assert.throws(()=>lib.resolve(id),{code:'UNKNOWN_VERSION'})
})
test('strict manifests, allowlisted dependencies and licenses',()=>{
  for(const change of [{id:'text.X'},{version:'1.02.0'},{version:'v1.0.0'},{category:'scene'},{license:'unknown'},{entry:'other.js'},{extra:'shell'},{dependencies:{three:'*'}},{supportsAlpha:1},{parameterSchema:{}},{renderer:'three'},{requiresBackdrop:true},{sourceExportFiles:Array(6).fill('test.json')}]){
    assert.throws(()=>validateManifest({...glyph,...change}))
  }
  for(const update of [{step:0},{min:900,max:100},{default:999999}]){
    const m=clone(glyph);Object.assign(m.parameterSchema.size,update)
    assert.throws(()=>validateManifest(m))
  }
})
test('validate only parses, wrong SHA and duplicate registration never replace an approved version',async()=>{
  const dir='packages/presets/'+glyph.id
  const validated=validateDirectory(dir)
  assert.equal(validated.executed,false)
  await assert.rejects(register(dir,'0'.repeat(64)),{code:'NEEDS_APPROVAL'})
  await assert.rejects(register(dir,validated.sha256),{code:'DUPLICATE'})
  assert.equal(registry(true).hash,lib.hash)
})
test('typed parameters reject unknown fields, prototype names, invalid colors, empty text and invalid step',()=>{
  for(const args of [{text:'  '},{text:'a\nb'},{text:'长'.repeat(33)},{color:'green'},{color:'#aaa'},{count:'13'},{font:'broken'},{size:-1},{speed:1.001},{speed:Infinity},{regroup:1},{fake:true},{constructor:1},JSON.parse('{"__proto__":"x"}')])assert.throws(()=>validateParams(particle,args))
  assert.equal(validateParams(glyph,{text:'全新测试'}).text,'全新测试')
  assert.equal(validateParams(lib.manifest('text.numeric-counter@1.0.0'),{prefix:'',suffix:''}).prefix,'')
})
test('project migration preserves the initial raw object; only v0 and v1 are accepted',()=>{
  const p=P()
  const old={schemaVersion:0,name:p.name,...p.canvasSize,...p.timeline,layers:clone(p.layers)}
  delete old.layers[0].visible;delete old.layers[0].triggerCurve
  assert.deepEqual(verify(old),p)
  assert.ok(!('visible' in old.layers[0]))
  assert.throws(()=>migrate({...p,schemaVersion:2}))
  const q=verify(p);q.layers[0].params.text='changed'
  assert.notEqual(p.layers[0].params.text,q.layers[0].params.text)
})
test('project strictness, unique IDs, layer limits, timeline bounds and custom curve keys',()=>{
  for(const edit of [
    p=>p.layers.push(clone(p.layers[0])),p=>p.layers=[],p=>p.layers[0].start=4,p=>p.layers[0].end=800,
    p=>p.layers[0].position.x=200,p=>p.layers[0].opacity=1.5,p=>p.layers[0].scale=0,p=>p.layers[0].seed=-1,
    p=>p.layers[0].version='0.0.0',p=>p.layers[0].triggerCurve='invalid',p=>p.timeline.fps=29.97,
    p=>p.canvasSize={width:4096,height:4096},p=>p.backgroundMode='image',p=>p.hidden=true,
    p=>p.layers=Array.from({length:17},(_,i)=>makeLayer(glyph,'id'+i)),
    p=>p.layers[0].triggerCurve=[0,.8,.7,1].map(t=>({t,x:0,y:0,press:0,scroll:0}))
  ]){const p=P();edit(p);assert.throws(()=>verify(p))}
  const p=P();p.layers[0].triggerCurve=[0,.5,1].map(t=>({t,x:t,y:-t,press:t,scroll:t}))
  assert.deepEqual(verify(p),p)
  assert.throws(()=>projectInput(p,{text:'ignored'}))
})
test('seed, easing, graphemes, blend and scripted pointer interpolation',()=>{
  const sequence=s=>Array.from({length:48},seeded(s))
  assert.deepEqual(sequence(2026),sequence(2026));assert.notDeepEqual(sequence(2027),sequence(2026))
  assert.equal(chars('字✊🏻e\u0301').length,3)
  for(const e of ['linear','smooth','out','in','sine','spring','expo']){assert.equal(ease(e,0),0);assert.equal(ease(e,1),1)}
  assert.equal(mod(-.25),.75);assert.equal(blend('#000000','#ffffff',.5),'#808080')
  const a=sampleCurve([{t:0,x:-1,y:1,press:0,scroll:0},{t:1,x:1,y:-1,press:1,scroll:1}],.25)
  assert.deepEqual(a,{x:-.5,y:.5,press:.25,scroll:.25})
  assert.equal(sampleCurve('click',.43).press,1)
  assert.equal(sampleCurve('scroll',.5).scroll,.5)
})
test('budget uses one rounding decision per loop, retiming keeps normalized in/out points',()=>{
  const p=P()
  p.layers[0].start=p.timeline.duration*.25
  assert.equal(stretch(p,8).layers[0].start,2)
  assert.equal(stretch(p,8).layers[0].end,8)
  assert.notEqual(p.timeline.duration,8)
  const e=estimate({format:'png',...p.canvasSize,fps:25,duration:.5,loops:4})
  assert.equal(e.framesPerLoop,13);assert.equal(e.totalFrames,52)
  assert.equal(e.bytesPerFrame,8294400)
  assert.equal(estimate({...p.canvasSize,fps:60,duration:1,loops:2}).totalFrames,120)
})
test('invalid resolution, format, loop and unsupported fps fail before render',()=>{
  for(const change of [{format:'h264'},{width:1},{height:6000},{duration:0},{fps:23.98},{loops:0},{loops:101},{cpu:'yes'},{backgroundColor:'red'},{output_path:'../no'}]){
    assert.equal(settingsSchema.safeParse({format:'png',...P().timeline,...P().canvasSize,...change}).success,false)
  }
  assert.throws(()=>freezeJob(P(),{format:'mp4',width:999}),/偶数/)
  assert.throws(()=>freezeJob(P(),{duration:300,loops:100}),/36000/)
  const hidden=P();hidden.layers[0].visible=false
  assert.throws(()=>freezeJob(hidden),/可见图层/)
})
test('frozen job ignores subsequent edits; glass can only refract available backdrops',()=>{
  const p=projectOf(lens)
  p.backgroundMode='image';p.assets.backdrop={name:'test.png',license:'generated',uri:uri('image/png',plate())}
  const transparent=freezeJob(p,{format:'prores4444',duration:1})
  const flat=freezeJob(p,{format:'mp4',duration:3})
  p.layers[0].params.text='changed'
  assert.equal(transparent.scene.backgroundMode,'transparent')
  assert.equal(flat.scene.backgroundMode,'image')
  assert.notEqual(transparent.scene.layers[0].params.text,'changed')
  assert.match(transparent.warnings[0],/未来/)
  assert.throws(()=>freezeJob(p,{cpu:true}),/WebGL/)
  p.layers[0].visible=false;p.layers.push(makeLayer(glyph,'layer2',p.timeline.duration))
  assert.equal(freezeJob(p,{cpu:true}).settings.cpu,true)
})
test('GLB scene parser accepts the octahedron, rejects external, cyclic, corrupt and non-finite geometry',()=>{
  assert.equal(readGLB(modelUri()).triangles,8)
  for(const edit of [
    d=>d.buffers[0].uri='file:///other.bin',d=>d.images=[{uri:'network'}],d=>d.nodes[0].children=[0],
    d=>d.extensionsRequired=['EXT_meshopt_compression'],d=>d.bufferViews[0].byteOffset=1000,
    d=>d.buffers[0].byteLength=1,d=>d.meshes[0].primitives[0].mode=2,d=>d.accessors[0].count=100000000,
    (d,pos)=>pos[0]=NaN,(d,v,idx)=>idx[5]=65535,d=>d.nodes[0].mesh='0',d=>d.nodes[0].translation=[1,2]
  ])assert.throws(()=>readGLB(modelUri(edit)))
  assert.throws(()=>readGLB('data:model/gltf-binary;base64,QQ=='))
})
test('damaged PNG with unchanged dimensions and chunk lengths cannot enter a project or job',()=>{
  const data=plate(64,36)
  const i=data.indexOf('IDAT')+4
  assert.ok(i>4)
  data[i]^=1
  const value=uri('image/png',data)
  const p=P();p.assets.backdrop={name:'corrupt.png',license:'generated',uri:value};p.backgroundMode='image'
  for(const action of [()=>backdropInfo(value),()=>verify(p),()=>freezeJob(p,{format:'mp4'})])
    assert.throws(action,/PNG 数据校验失败/)
})
test('backdrop header rejects external URL, spoofed MIME, oversized dimensions and animated formats',()=>{
  const valid=plate(16,9)
  assert.equal(backdropInfo(uri('image/png',valid)).width,16)
  const big=Buffer.from(valid);big.writeUInt32BE(64000,16)
  const apng=Buffer.from(valid);apng.write('acTL',37)
  const webp=Buffer.alloc(30);webp.write('RIFF');webp.writeUInt32LE(22,4);webp.write('WEBPVP8X',8);webp.writeUInt32LE(10,16);webp[20]=2
  for(const input of ['https://invalid.test/img.png', uri('image/jpeg',valid),uri('image/png',big),uri('image/png',apng),uri('image/png',valid.subarray(0,60)),uri('image/webp',webp)])assert.throws(()=>backdropInfo(input))
  const p=P();p.assets.backdrop={name:'spoofed.png',license:'user-supplied',uri:uri('image/png',apng)}
  assert.throws(()=>verify(p),/动态底图/)
})
test('straight alpha diagnostic counts and edge difference',()=>{
  const rgba=Buffer.from([61,77,96,0,200,0,0,128,1,2,3,255])
  assert.deepEqual(alphaStats(rgba),{min:0,max:255,clear:1,partial:1,solid:1})
  assert.deepEqual([...composite(rgba,[0,0,0])],[0,0,0,255,100,0,0,255,1,2,3,255])
  assert.deepEqual([...composite(rgba,[255,255,255])].slice(4,8),[227,127,127,255])
  const changed=Buffer.from(rgba);changed[7]=129
  assert.equal(diffAlpha(rgba,changed).max,1)
  assert.equal(edgeError(rgba,rgba,[0,0,0]).max,0)
  assert.throws(()=>diffAlpha(rgba,Buffer.alloc(0)))
})
test('encoder choices require straight alpha ProRes or ordinary H.264, never overwrite',()=>{
  const args=format=>makeArgs({width:320,height:180,fps:25,totalFrames:10,format,input:'png'},'movie')
  const a=args('prores4444'),b=args('mp4')
  for(const t of ['-n','prores_ks','ap4h','yuva444p10le','-alpha_bits','16','image2pipe'])assert.ok(a.includes(t))
  for(const t of ['-n','libx264','yuv420p'])assert.ok(b.includes(t))
  assert.ok(!b.includes('-alpha_bits'))
})
test('directory allowlist rejects traversal, device names, ADS, separators and existing output',()=>{
  for(const name of ['','..','.','NUL','LPT1.txt','COM8','aux','t.','x ','X:payload','sub/path','a|b','<x>'])assert.throws(()=>segment(name))
  for(const name of ['../exports/abc','local/exports/../projects/name','local/exports/..\\projects\\name','local/projects/item','local/exports','D:\\other\\foo','local/exports/NUL.json','local/exports/colon:data'])assert.throws(()=>outputDir(name))
  assert.ok(outputDir('中文测试-'+uid()).startsWith(exportsRoot))
  assert.throws(()=>projectInput('packages/registry/builtin.json'))
})
test('exclusive writes preserve existing files; simulated link metadata is rejected',t=>{
  const sample=at('package.json'),stat=fs.lstatSync
  for(const mode of ['junction','hardlink']){
    const mock=t.mock.method(fs,'lstatSync',(file,...args)=>file===sample?{
      isSymbolicLink:()=>mode==='junction',isFile:()=>true,nlink:mode==='hardlink'?2:1
    }:stat(file,...args))
    try{assert.throws(()=>safe(at(''),sample),{code:'UNSAFE_PATH'})}finally{mock.mock.restore()}
  }
  assert.throws(()=>newFile(sample,'never replace'),{code:'EEXIST'})
})
for(const key of ['hardlink','junction'])test('physical link refusal on supporting volumes: '+key,t=>{
  const dir=ensure(at('.cache','paths-'+uid())),src=path.join(dir,'own.txt'),link=path.join(dir,'hard.txt')
  const junction=path.join(dir,'junction'),target=ensure(path.join(dir,'target'))
  try{
    newFile(src,'keep me')
    assert.throws(()=>newFile(src,'replacement'),{code:'EEXIST'})
    assert.equal(fs.readFileSync(src,'utf8'),'keep me')
    try{
      if(key==='hardlink')fs.linkSync(src,link)
      else fs.symlinkSync(target,junction,process.platform==='win32'?'junction':'dir')
    }catch(e){
      if(['ENOSYS','ENOTSUP','EISDIR','EPERM','EINVAL','EACCES','UNKNOWN'].includes(e.code)){
        t.skip('This volume did not support creating '+key+': '+e.code);return
      }
      throw e
    }
    assert.throws(()=>safe(dir,key==='hardlink'?link:path.join(junction,'file')),{code:'UNSAFE_PATH'})
  }finally{
    if(fs.lstatSync(junction,{throwIfNoEntry:false})?.isSymbolicLink())fs.unlinkSync(junction)
    for(const file of [link,src])if(fs.existsSync(file))fs.unlinkSync(file)
    fs.rmdirSync(target);fs.rmdirSync(dir)
  }
})
