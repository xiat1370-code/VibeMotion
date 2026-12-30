import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {zipSync,strToU8} from 'fflate'
import {at} from '../packages/core/paths.mjs'
import {target,originLabel,publicAddress,destination,localPermission} from '../packages/importer/net.mjs'
import {readAnimations} from '../packages/importer/javascript.mjs'
import {parseRepository,sources,zipFiles,packageData,localLicense} from '../packages/importer/files.mjs'
import {translatePackage} from '../packages/importer/canvas.mjs'

test('本地授权只识别完整、覆盖全部所选文件的 MIT 许可',()=>{
  const sample=zipFiles(readFileSync(at('samples','Try-Import','Three-Dots.zip')).toString('base64'),true)
  assert.equal(localLicense(sample),'MIT')
  const text=sample.get('LICENSE.txt')
  const tree=value=>new Map([['art/LICENSE',value],['art/a.svg','<svg/>'],['art/b.svg','<svg/>']])
  const standard=text.split('Source:')[0].replace(/\r\n/g,'\n')
  assert.equal(localLicense(tree(standard)),'MIT')
  for(const s of ['MIT',standard.replace('free of charge','for a fee'),standard+'Additional restrictions apply.']){
    assert.equal(localLicense(tree(s)),'未知')
  }
  assert.equal(localLicense(tree(standard).set('other/a.svg','<svg/>')),'未知')
  assert.equal(localLicense(tree(standard).set('art/b/LICENSE',standard)),'未知')
})

test('网页来源只接受公共 HTTP(S)，限制回环授权的来源和端口',async()=>{
  for(const value of ['file:///test','data:text/html,hello','javascript:void(0)','https://me:pass@example.org','https://example.org/?access_token=not-used','https://example.org/#token=test'])assert.throws(()=>target(value))
  assert.equal(originLabel('https://example.org/a?q=abc#123'),'https://example.org/a')
  const origin=localPermission('http://127.0.0.1:5123/demo',true,4176)
  assert.deepEqual(await destination(target(origin),origin),{address:'127.0.0.1',family:4})
  await assert.rejects(()=>destination(target('http://127.0.0.1:5124/'),origin))
  assert.throws(()=>localPermission('http://localhost:4176/',true,4176))
  assert.throws(()=>localPermission('http://10.0.0.1:4000/',true,4176))
  assert.ok(!localPermission(origin,false,4176))
})
test('保留、私有、映射、链路本地和混合 DNS 地址均被拦截',async()=>{
  for(const value of ['127.0.0.1','::','::1','::ffff:127.0.0.1','fe80::1','fd00::1','192.168.0.15','172.31.4.1',
    '10.0.0.1','0.0.0.0','100.64.0.1','169.254.169.254','192.0.2.1','198.18.0.1','203.0.113.1','2001:db8::1','2002:c0a8:1::1','224.0.0.5','255.255.255.255'])assert.equal(publicAddress(value),false,value)
  assert.equal(publicAddress('8.8.8.8'),true)
  assert.equal(publicAddress('2606:4700:4700::1111'),true)
  const ans=[{address:'8.8.4.4',family:4},{address:'127.0.0.1',family:4}]
  const url=target('https://example.org')
  await assert.rejects(()=>destination(url,null,async()=>ans))
  assert.deepEqual(await destination(url,null,async()=>ans.slice(0,1)),ans[0])
})
test('仓库来源与路径规范，拒绝任意命令、隐藏文件及重复条目',()=>{
  assert.equal(parseRepository('https://github.com/owner/repo/blob/main/a/b.css').path,'a/b.css')
  assert.throws(()=>parseRepository('https://example.org/name/name'))
  const row={name:'entry.html',content:'<div>Hello</div>'}
  assert.throws(()=>sources([row,row]))
  for(const name of ['../a.js','C:/private.js','.secrets/test.js','node_modules/a.js','bin.exe','a/b/../x.css'])assert.throws(()=>sources([{...row,name}]))
  const packed=zipSync({'folder/main.css':strToU8('a{opacity:.5}'),'sample.bin':strToU8('ignored')})
  const files=zipFiles(Buffer.from(packed).toString('base64'))
  assert.equal(files.size,1)
  assert.equal(packageData(files),null)
})
test('只转换静态 WAAPI 和 GSAP 字面量，不执行脚本或表达式',()=>{
  const {effects}=readAnimations("const el=document.querySelector('.target');el.animate([{opacity:0},{opacity:1}],{duration:750});gsap.fromTo('#bubble',{x:0},{x:40,rotation:50,duration:2});")
  assert.equal(effects[0].selector,'.target')
  assert.equal(effects[0].duration,750)
  assert.equal(effects[1].duration,2000)
  assert.match(effects[1].keyframes[1].transform,/40px/)
  assert.equal(readAnimations('globalThis.__untrusted=1;foo()').effects.length,0)
  assert.equal(globalThis.__untrusted,undefined)
})
test('仅接受可验证的协议指令，无法访问任意对象或运行未知模块',()=>{
  const manifest=JSON.parse(readFileSync(at('examples/fx.orbit-dot/manifest.json'),'utf8'))
  const attempt=code=>translatePackage({manifest,files:{'index.mjs':code}})
  for(const command of ['window.action()','ctx.canvas.focus()','for(;;){}','draw()','ctx.globalAlpha = document.x','ctx.fillStyle=p.unknown']){
    assert.throws(()=>attempt('export default function fn(){return {draw({ctx,p}){'+command+'}}}'))
  }
  const accepted=attempt(readFileSync(at('examples/fx.orbit-dot/index.mjs'),'utf8'))
  assert.equal(accepted.mode,'instructions')
  assert.equal(attempt(accepted.files['index.mjs']).mode,'instructions')
  assert.throws(()=>attempt(accepted.files['index.mjs']+';window.action()'))
})
