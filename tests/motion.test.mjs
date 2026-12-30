import test from 'node:test'
import assert from 'node:assert/strict'
import {keyOf,projectOf,stretch} from '../packages/renderer/project.mjs'
import {registry} from '../packages/registry/index.mjs'
import {cleanProject} from '../packages/core/projects.mjs'
import {evaluate,curved,localPoint,writeKey,deleteKey,editAt,timeOfKey,sourceTime,interpolate,property} from '../packages/renderer/motion.mjs'

const m=registry().manifest('ui.liquid-glass-card@1.0.0')
const base=()=>projectOf(m)
const end=base().timeline.duration
const approx=(n,v)=>assert.ok(Math.abs(n-v)<.0001,n+' ≠ '+v)
function ramp(key,a,b,easing='linear'){
  return writeKey(writeKey(base().layers[0],key,0,a,easing),key,1,b)
}
test('absolute and normalized times, bezier, holds, color, exact endpoints',()=>{
  const l=ramp('params.refract',0,128)
  assert.equal(evaluate(l,end/2,m.parameterSchema).layer.params.refract,64)
  assert.equal(evaluate(l,end/2,m.parameterSchema).layer.params.refract,64)
  assert.equal(evaluate(l,0,m.parameterSchema).layer.params.refract,0)
  assert.equal(evaluate(l,end,m.parameterSchema).layer.params.refract,128)
  assert.equal(interpolate(ramp('opacity',0,1,'hold').tracks.opacity,.9),0)
  assert.equal(interpolate(ramp('params.color','#000000','#ffffff').tracks['params.color'],.5),'#808080')
  approx(curved([.42,0,.58,1],.5),.5)
  for(const kind of ['linear','in','out','smooth',[.12,.25,.58,.83]]) {
    assert.equal(curved(kind,0),0);assert.equal(curved(kind,1),1)
  }
})
test('number and color keys persist, direct edit inserts one key and source trim preserves its time',()=>{
  const p=base()
  const l=editAt(ramp('x',-20,20),'x',7,end*.5)
  assert.deepEqual(l.tracks.x.map(v=>v.at),[0,.5,1])
  p.layers=[{...l,start:.4,end:3.2,sourceIn:.1,sourceOut:.8,locked:true,name:'标题',blend:'screen'}]
  assert.deepEqual(cleanProject(p),p)
  approx(timeOfKey(p.layers[0],.5),2)
  approx(sourceTime(p.layers[0],2),.5)
  const q=stretch(p,8);approx(timeOfKey(q.layers[0],.5),4)
  assert.equal(evaluate(q.layers[0],4).layer.position.x,7)
  assert.equal(deleteKey(l,'x',.5).tracks.x.length,2)
  assert.equal(property(editAt(l,'rotation',43,1),'rotation'),43)
})
test('changing speed integrates the rate and never resets on reverse scrubs',()=>{
  const l=ramp('params.speed',.5,1.5)
  for(const t of [0,.84,.5,.25,.37,.5,1]){
    approx(evaluate(l,end*t,m.parameterSchema).phase,.5*t+.5*t*t)
  }
  l.motion={delay:1,direction:'alternate',cycles:2}
  assert.equal(evaluate(l,.5),null)
  assert.equal(evaluate(l,1).phase,0)
  assert.equal(evaluate({...l,tracks:{}},2.5).phase,1)
  assert.equal(evaluate({...l,tracks:{}},4).phase,0)
})
test('bad ranges, unknown properties, unsafe values and hidden uneditable fields are rejected',()=>{
  for(const [k,v] of [['scale',5.1],['opacity',-1],['params.width','red'],['params.refract',-2],['params.font','#012345'],['params.notAField',1],['__bad',1]]){
    const p=base();p.layers=[ramp(k,v,v)];assert.throws(()=>cleanProject(p))
  }
  const p=base()
  p.layers=[ramp('x',0,50)]
  p.layers[0].tracks.x[1].at=0
  assert.throws(()=>cleanProject(p))
  const q=base();q.timeline.workArea=[1,1];assert.throws(()=>cleanProject(q))
  assert.equal(keyOf(m),'ui.liquid-glass-card@1.0.0')
})
test('inverse viewport transforms preserve hit positions including rotation and anchor',()=>{
  const l={...base().layers[0],rotation:90,anchorX:20,scale:2,scaleX:.5}
  const local=localPoint(l,{left:0,top:0,width:1280,height:720},660,400)
  approx(local.x,60);approx(local.y,0)
})
