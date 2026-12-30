import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {at,ensure,pretty} from '../packages/core/paths.mjs'
import {start} from '../packages/server/index.mjs'
import {isolated} from './isolated.mjs'

isolated()
const service=await start(0)
const url='http://127.0.0.1:'+service.address().port+'/api/import'
const results=[]
const imp=async(op,data={})=>{
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','X-VibeMotion':'studio'},body:JSON.stringify({op,...data})})
  const value=await response.json()
  if(!response.ok)throw Error(value.error)
  return value
}
const approx=(n,v,epsilon=.01)=>assert.ok(Math.abs(n-v)<epsilon,'got '+n+' expected '+v)
async function check(name,code,fn,match){
  const {id,view}=await imp('open',{source:'paste',language:'html',code})
  try{
    const hit=view.list.find(x=>!match||x.label===match)
    assert.ok(hit,name+' '+JSON.stringify(view.list.map(x=>x.label)))
    const pick=await imp('view',{id,action:{kind:'pick',id:hit.id}})
    const selected=pick.effects.flatMap((v,i)=>v.channels.length?[i]:[])
    console.log(name,JSON.stringify(pick.effects.map(e=>[e.name,e.channels,e.reason])))
    assert.ok(selected.length,'No usable animations in '+name)
    const {model,fields}=await imp('draft',{id,selected})
    const {nodes,effects}=model
    await fn({id,selected,nodes,effects,fields})
    results.push({name,checks:effects.map(e=>({name:e.name,channels:Object.keys(e.values),trigger:e.trigger})),notes:pick.warnings})
  }finally{await imp('close',{id})}
}
try{
 await check('悬停与按下反馈可分别提取',`<style>
  button{width:200px;height:60px;border:0;border-radius:10px;font:36px sans-serif;color:white;background:#6c48ae;transition:.38s linear}
  button:hover{transform:translateY(-25px) scale(1.2);background-color:#ffef00}
  button:active{border-radius:28px;opacity:.72}
  </style><button>Glow</button>`,({fields,effects})=>{
  assert.equal(fields.text.default,'Glow')
  assert.deepEqual(effects.map(e=>e.trigger),['hover','click'])
  approx(effects[0].values.ty[30],-12.5)
  approx(effects[0].values.sx[60],1.2)
  assert.equal(effects[0].values.fill[60].toLowerCase(),'#ffef00')
  approx(effects[1].values.radius[60],28)
  approx(effects[1].values.alpha[60],.72)
 })
 await check('常量 GSAP fromTo 与 WAAPI',`<div id="letter" style="font-size:54px;width:220px">TEST</div><script>
  gsap.fromTo('#letter',{x:-40,scale:.4,rotation:-30},{x:100,scale:2,rotation:45,duration:2,ease:'linear'})
  document.querySelector('#letter').animate([{opacity:1},{opacity:.5}],{duration:1500})
 </script>`,({effects})=>{
  const gsap=effects.find(x=>x.name==='GSAP fromTo')
  assert.ok(gsap)
  approx(gsap.ms,2000)
  approx(gsap.values.tx[0],-40)
  approx(gsap.values.tx[30],30)
  approx(gsap.values.sx[30],1.2)
  approx(gsap.values.angle[60],45)
  const waapi=effects.find(x=>x.name==='Web Animations')
  approx(waapi.values.alpha[60],.5)
 })
 await check('SVG 多图形与整圈旋转',`<svg width="200" height="200" viewBox="0 0 100 100">
  <circle cx="25" cy="50" r="8" fill="#cff">
    <animate attributeName="cx" values="25;75;25" dur="2s" repeatCount="indefinite"/>
    <animate attributeName="r" from="8" to="14" dur="2s" repeatCount="indefinite"/>
  </circle>
  <path d="M50 30L70 50L50 70Z" fill="#684fff">
    <animateTransform attributeName="transform" type="rotate" from="0 50 50" to="360 50 50" dur="2s" repeatCount="indefinite"/>
  </path></svg>`,({effects,nodes})=>{
  const move=effects.find(x=>x.values.cx),grow=effects.find(x=>x.values.r),spin=effects.find(x=>x.values.angle)
  assert.ok(move&&grow&&spin)
  approx(move.values.cx[30],75)
  approx(grow.values.r[30],11)
  approx(spin.values.angle[60],360)
  approx(spin.values.tx[30],-40)
  approx(nodes[move.node].x,-50)
  approx(nodes[move.node].w,32)
  approx(nodes[move.node].base.cx,25)
  assert.equal(grow.repeats,0)
  assert.equal(nodes[move.node].kind,'ellipse')
  assert.equal(nodes[move.node].factor,2)
  assert.equal(nodes[spin.node].kind,'path')
 })
 await check('CSS 往返、位移与透明度',`<style>
  .ray{background:#ea636c; width:40px;height:20px;animation:sway 1.25s linear .1s alternate infinite}
  @keyframes sway {from{opacity:.3;transform:translateX(-120px)}to{opacity:1;transform:translateX(120px)}}
  </style><div class="ray"></div>`,({effects})=>{
  const e=effects[0]
  assert.equal(e.repeats,0)
  assert.equal(e.direction,'alternate')
  approx(e.ms,1250)
  approx(e.delay,100)
  approx(e.values.tx[15],-60)
  approx(e.values.alpha[30],.65)
 })
 fs.writeFileSync(path.join(ensure(at('reports')),'formats.json'),pretty({passed:true,results}))
}finally{service.closeAllConnections();service.close()}
