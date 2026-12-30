// Run only in a fresh private store, before the installer commits the app.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parseAst} from 'rolldown/parseAst'
import {registry} from '../packages/registry/index.mjs'
import {at,root,dataRoot} from '../packages/core/paths.mjs'
import {start} from '../packages/server/index.mjs'
import {makeSource} from '../packages/exporter/source.mjs'
import {projectOf} from '../packages/renderer/project.mjs'

assert.notEqual(dataRoot,root)
assert.equal(fs.readdirSync(at('local','projects')).length,0,'请使用新的自检目录')
assert.equal(parseAst('const value = 12').body[0].type,'VariableDeclaration')
const lib=registry()
assert.ok(lib.current.length>=42)
for(const row of lib.rows.values())assert.ok(fs.existsSync(at('packages','thumbnails',row.hash+'.png')),row.key)
const scene=projectOf(lib.manifest('scene.product-orbit'))
const standalone=await makeSource(scene)
assert.ok(standalone.html.includes('VibeMotionProject'))
const server=await start(0)
try{
  const base='http://127.0.0.1:'+server.address().port
  for(const route of ['/','/api/runtime.js','/api/registry','/api/projects','/api/collection']){
    const res=await fetch(base+route)
    assert.equal(res.status,200,route)
    assert.ok((await res.text()).length>0)
  }
  const saved=await fetch(base+'/api/save',{method:'POST',headers:{'content-type':'application/json','x-vibemotion':'studio'},
    body:JSON.stringify({project:scene,kind:'project'})})
  assert.equal(saved.status,200)
  const row=await saved.json()
  assert.ok(fs.existsSync(at(row.path)))
  assert.equal((await (await fetch(base+'/api/project?id='+row.id)).json()).name,scene.name)
  console.log('VibeMotion · '+process.platform+' '+process.arch+' · '+lib.current.length+' 个组件，'+lib.all.length+' 个版本 · 本机服务、临时项目和源码自检通过')
}finally{
  server.close()
  server.closeAllConnections()
}
