import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {at,exportsRoot,uid,json} from '../packages/core/paths.mjs'
import {registry,stockIndex} from '../packages/registry/index.mjs'
import {latest} from '../packages/registry/search.mjs'
import {projectOf} from '../packages/renderer/project.mjs'
import {makeSource,exportPreset,projectLicense} from '../packages/exporter/source.mjs'

const read=file=>fs.readFileSync(file,'utf8')
const lib=registry()
const pins=json(stockIndex)
const builtins=pins.map(({key})=>lib.resolve(key))
test('current built-ins include the project free-use notice and historical references keep their pins',()=>{
  assert.match(projectLicense,/^VibeMotion 个人及商业项目免费使用许可 1\.0\n/)
  assert.match(projectLicense,/个人、内部或商业项目/)
  assert.match(projectLicense,/不得单独转售或再分发/)
  assert.equal(projectLicense,read(at('LICENSE')))
  assert.equal(json(at('package.json')).license,'SEE LICENSE IN LICENSE')
  assert.equal(json(at('package-lock.json')).packages[''].license,'SEE LICENSE IN LICENSE')
  assert.equal(read(at('examples/fx.orbit-dot/LICENSE.txt')),projectLicense)
  assert.equal(json(at('examples/fx.orbit-dot/manifest.json')).license,'LicenseRef-VibeMotion-Free-Use-1.0')
  const current=latest(builtins.map(r=>r.manifest))
  assert.ok(current.length>=42)
  for(const m of current){
    assert.equal(m.license,'LicenseRef-VibeMotion-Free-Use-1.0',m.id)
    assert.equal(lib.resolve(m.id+'@'+m.version).files['LICENSE.txt'],projectLicense)
  }
  const previous=builtins.filter(r=>r.manifest.license==='LicenseRef-Project')
  assert.ok(previous.length>=54)
  for(const {key,sha256} of pins)assert.equal(lib.resolve(key).hash,sha256,key)
  // Preview 5 makes an additive license-only release of all 42 current packages.
  const patches=builtins.filter(r=>/^1\.[01]\.2$/.test(r.manifest.version))
  assert.ok(patches.length>=42)
  for(const r of patches){
    const old=lib.resolve(r.key.slice(0,-1)+'0')
    for(const name of ['index.mjs','example.json','test.json'])assert.equal(r.files[name],old.files[name],r.key)
    assert.deepEqual(r.manifest,{...old.manifest,version:r.manifest.version,license:'LicenseRef-VibeMotion-Free-Use-1.0'})
  }
})
test('copying built-in source and standalone HTML keeps the notice without relicensing imports',async()=>{
  const row=lib.resolve('text.marker-swipe@1.0.2')
  const project=projectOf(row.manifest)
  const own=await makeSource(project)
  assert.ok(own.source[row.key].includes(projectLicense))
  assert.ok(own.html.includes(projectLicense))
  assert.ok(own.html.includes(read(at('node_modules/@fontsource-variable/space-grotesk/LICENSE'))))
  const external={...row,folder:at('local/registry/test-entry'),manifest:{...row.manifest,license:'ISC'},
    files:{...row.files,'LICENSE.txt':'ISC License\n','index.mjs':'// independent example\n'+row.files['index.mjs']}}
  const other=await makeSource(project,{manifest:()=>external.manifest,resolve:()=>external})
  assert.equal(other.source[row.key],external.files['index.mjs'])
  assert.equal(other.rows[0].files['LICENSE.txt'],'ISC License\n')
})
test('export and rebuild preserve VibeMotion, font and Three.js notices',async t=>{
  const ref='scene.chrome-knot@1.0.2'
  const dir='license-qa-'+uid()
  const {directory}=await exportPreset(ref,dir)
  assert.equal(directory,path.join(exportsRoot,dir))
  assert.equal(fs.realpathSync(directory),directory)
  t.after(()=>fs.rmSync(directory,{recursive:true}))
  const get=name=>read(path.join(directory,name))
  assert.equal(get('presets/'+ref+'/LICENSE.txt'),projectLicense)
  assert.equal(get('licenses/VibeMotion.txt'),projectLicense)
  assert.equal(get('licenses/three.txt'),read(at('node_modules/three/LICENSE')))
  assert.equal(get('licenses/Space-Grotesk.txt'),read(at('node_modules/@fontsource-variable/space-grotesk/LICENSE')))
  for(const rebuild of [false,true]){
    if(rebuild)execFileSync(process.execPath,['rebuild.mjs'],{cwd:directory,windowsHide:true,timeout:60000})
    const bundle=get('vibemotion.js')
    for(const name of ['VibeMotion','Space-Grotesk','three'])assert.ok(bundle.includes(get('licenses/'+name+'.txt')),name)
  }
})
test('the shared desktop guide sends users to official downloads',()=>{
  const guide=read(at('windows/guide.html'))
  assert.ok(guide.includes('请把官方下载链接发给朋友'))
  assert.ok(guide.includes('https://github.com/xiat1370-code/VibeMotion/releases'))
  assert.ok(guide.includes('请勿单独转发安装包'))
  assert.doesNotMatch(guide,/把原始安装包.*发给朋友/)
})
