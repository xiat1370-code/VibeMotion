import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {Readable} from 'node:stream'
import {at,root,digest} from '../packages/core/paths.mjs'
import {toolCandidates,toolDir,chromeVersion} from '../packages/core/environment.mjs'
import {assets,download} from '../macos/downloads.mjs'
import {validateDirectory} from '../packages/registry/index.mjs'
import {randomUUID} from 'node:crypto'

const mac=(arch,env={})=>({platform:'darwin',arch,env,home:'/Users/工作 测试',tools:'/Users/工作 测试/Library/Application Support/VibeMotion/.tools'})
test('Mac computers launched from Finder discover native applications and Homebrew even without a PATH',()=>{
  for(const arch of ['arm64','x64']){
    const paths=toolCandidates('browser',mac(arch))
    assert.ok(paths.includes('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'))
    assert.ok(paths.includes('/Users/工作 测试/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'))
    assert.ok(paths.includes(mac(arch).tools+'/'+toolDir('browser',arch)+'/chrome-headless-shell-mac-'+arch+'/chrome-headless-shell'))
    assert.ok(paths.every(k=>k.startsWith('/')&&!k.includes('.exe')))
    for(const type of ['ffmpeg','ffprobe']){
      const arr=toolCandidates(type,mac(arch,{PATH:'relative:/tools:/opt/homebrew/bin'}))
      assert.ok(arr.includes('/tools/'+type))
      assert.ok(!arr.includes('relative/'+type))
      assert.equal(arr.indexOf('/opt/homebrew/bin/'+type)<arr.indexOf('/usr/local/bin/'+type),arch==='arm64')
      assert.equal(new Set(arr).size,arr.length)
    }
    assert.deepEqual(toolCandidates('ffprobe',mac(arch,{VM_FFPROBE:'/mine/probe'})),['/mine/probe'])
  }
})
test('Mac tool downloads pin both architectures and the Playwright browser revision',()=>{
  const browsers=JSON.parse(fs.readFileSync(at('node_modules/playwright-core/browsers.json'),'utf8')).browsers
  assert.equal(chromeVersion,browsers.find(x=>x.name==='chromium-headless-shell').browserVersion)
  const all=['arm64','x64'].flatMap(a=>Object.values(assets(a)))
  assert.equal(new Set(all.map(k=>k.sha256)).size,8)
  for(const item of all){
    assert.match(item.sha256,/^[a-f0-9]{64}$/)
    assert.match(item.url,/^https:\/\/(storage\.googleapis\.com\/chrome-for-testing-public|github\.com\/eugeneware\/ffmpeg-static\/releases\/download)\//)
  }
  assert.throws(()=>assets('ia32'))
})
test('downloads reject bad hashes, unexpected responses, and existing files',async t=>{
  const tmp=fs.mkdtempSync(at('.cache','tooltest-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const file=path.join(tmp,'part')
  const expected={url:'https://example.invalid/fixture',sha256:digest('abc')}
  const response=async url=>({url,ok:true,body:Readable.from([Buffer.from('abc')])})
  await assert.rejects(download(expected,file,async()=>({ok:false,status:403})),/403/)
  await assert.rejects(download({...expected,url:'http://example.invalid'},file,response),/下载失败/)
  await assert.rejects(download({...expected,sha256:digest('def')},file,response),/校验失败/)
  await assert.rejects(download(expected,file,response),{code:'EEXIST'})
  const valid=path.join(tmp,'valid')
  await download(expected,valid,response)
  assert.equal(fs.readFileSync(valid,'utf8'),'abc')
})
test('a read-only app and a separate user profile retain distinct path boundaries across restarts',t=>{
  const tmp=fs.mkdtempSync(at('.cache','storetest-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const client=path.join(tmp,'工作 台.app','Contents','Resources','app')
  const store=path.join(tmp,'Application Support','VibeMotion')
  const dir=path.join(client,'packages','core')
  fs.mkdirSync(dir,{recursive:true})
  fs.copyFileSync(at('packages/core/paths.mjs'),path.join(dir,'paths.mjs'))
  const proc=(expr,home=store)=>spawnSync(process.execPath,['--input-type=module','-e',
    "import {at,safe,ensure,root,newFile,dataRoot,outputDir} from './packages/core/paths.mjs';"+
    "import fs from 'node:fs';import assert from 'node:assert/strict';import path from 'node:path';"+expr],{
      cwd:client,env:{...process.env,VM_DATA_ROOT:home},encoding:'utf8',timeout:15000,windowsHide:true})
  const first=proc("assert.notEqual(dataRoot,root);assert.equal(at('packages'),path.join(root,'packages'));"+
    "newFile(at('local','projects','样例.json'),'1');assert.equal(outputDir('示例'),at('local/exports/示例'));"+
    "assert.equal(safe(at('local'), 'local/projects/样例.json'),at('local/projects/样例.json'));"+
    "assert.throws(()=>safe(at('local'),at('packages')));assert.throws(()=>safe(at('packages'),at('local')));"+
    "assert.throws(()=>newFile(at('packages','no.txt'),'blocked'));assert.throws(()=>ensure(at('dist')));"+
    "assert.equal(process.env.TMPDIR,at('.cache/temp'));assert.throws(()=>outputDir('local/exports/../bad'));")
  assert.equal(first.status,0,first.stderr)
  const next=proc("assert.equal(fs.readFileSync(at('local/projects/样例.json'),'utf8'),'1');"+
    "assert.throws(()=>newFile(at('local/projects/样例.json'),'2'),{code:'EEXIST'});")
  assert.equal(next.status,0,next.stderr)
  for(const bad of [client,path.join(client,'writes'),'not-absolute'])assert.notEqual(proc('',bad).status,0)
  assert.deepEqual(fs.readdirSync(client),['packages'])
  assert.equal(fs.existsSync(path.join(store,'local','projects','样例.json')),true)
  assert.notEqual(tmp,root)
})
test('both npm package trees for macOS include native build and runtime dependencies',()=>{
  const lock=JSON.parse(fs.readFileSync(at('package-lock.json'),'utf8'))
  for(const arch of ['arm64','x64']){
    for(const pkg of ['@esbuild/darwin-','@rolldown/binding-darwin-','@typescript/typescript-darwin-','lightningcss-darwin-']){
      const obj=lock.packages['node_modules/'+pkg+arch]
      assert.deepEqual(obj.os,['darwin'])
      assert.deepEqual(obj.cpu,[arch])
      assert.match(obj.integrity,/^sha512-/)
    }
  }
})
test('Finder metadata cannot enter a preset fingerprint or hide extra source files',t=>{
  const source=at('packages/presets/text.glyph-reveal')
  const dir=at('local','inbox','finder-'+randomUUID())
  fs.cpSync(source,dir,{recursive:true,errorOnExist:true,force:false})
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const before=validateDirectory(dir)
  for(const name of ['.DS_Store','._index.mjs'])fs.writeFileSync(path.join(dir,name),'metadata')
  assert.equal(validateDirectory(dir).sha256,before.sha256)
  fs.writeFileSync(path.join(dir,'._extra.mjs'),'arbitrary')
  assert.throws(()=>validateDirectory(dir),/六个文件/)
})
