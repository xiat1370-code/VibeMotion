// Assemble the SDK in one file. Keep the application registry, actions and Zod shared.
import fs from 'node:fs'
import path from 'node:path'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../../',import.meta.url))
process.chdir(root)
const mac=process.argv.includes('--mac')
const dir=path.join(root,'.cache',mac?'mac-build':'beta-toolkit')
fs.mkdirSync(dir,{recursive:true})
const r=await build({
  entryPoints:['packages/mcp-server/index.mjs'],bundle:true,platform:'node',format:'esm',
  external:['../core/api.mjs','../registry/schema.mjs','zod','zod/*'],
  target:mac?'node24':'node26',write:false,metafile:true,legalComments:'inline',
  banner:{js:'import { createRequire as vmRequire } from "node:module"; const require=vmRequire(import.meta.url);'}
})
const deps=new Set()
const lock=JSON.parse(fs.readFileSync('package-lock.json','utf8')).packages
for(const name of Object.keys(r.metafile.inputs)){
  if(name==='packages/mcp-server/index.mjs')continue
  const mod=name.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//)
  assert(mod&&!name.slice(mod[0].length).includes('node_modules/'),name)
  deps.add(mod[1])
}
for(const item of ['zod','pngjs','rolldown','@rolldown/pluginutils','@oxc-project/types',
  'playwright-core','esbuild','three','ipaddr.js','@fontsource-variable/space-grotesk',
  ...mac?['react','react-dom','scheduler','lucide-react','fflate']:['@rolldown/binding-win32-x64-msvc','@esbuild/win32-x64']])deps.add(item)
const components=[...deps].sort().map(name=>{
  const key='node_modules/'+name
  const pkg=JSON.parse(fs.readFileSync(key+'/package.json','utf8'))
  assert.equal(pkg.version,lock[key].version)
  assert(['MIT','ISC','BSD-2-Clause','BSD-3-Clause','Apache-2.0','OFL-1.1'].includes(pkg.license),name+' '+pkg.license)
  const notices=fs.readdirSync(key).filter(n=>/^(license|copying|notice|third[- ]?party)/i.test(n))
  assert(notices.length>0||['@esbuild/win32-x64','@oxc-project/types'].includes(name),name)
  return {name,version:pkg.version,license:pkg.license,notices}
})
fs.writeFileSync(path.join(dir,'mcp.mjs'),r.outputFiles[0].contents)
fs.writeFileSync(path.join(dir,'licenses.json'),JSON.stringify(components,null,2))
console.log('Bundled MCP SDK, verified '+components.length+' components.')
