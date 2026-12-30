// Convert a deliberately small subset of the six-file Canvas protocol into
// a closed list of math and drawing instructions. Never import a JS module.
import {parseAst} from 'rolldown/parseAst'
import {check} from '../core/paths.mjs'
import {recoverModel} from './recipe.mjs'
const error=()=>{throw Error('这个组件包含未适配的脚本、依赖或绘图指令。请存为参考并在本地审查适配。')}
const calls=new Set('beginPath closePath moveTo lineTo rect roundRect arc arcTo ellipse fill stroke translate scale rotate quadraticCurveTo bezierCurveTo fillRect strokeRect fillText strokeText'.split(' '))
const fields=new Set('fillStyle strokeStyle lineWidth lineCap lineJoin globalAlpha globalCompositeOperation textAlign textBaseline font shadowBlur shadowColor shadowOffsetX shadowOffsetY'.split(' '))
const math=new Set('sin cos tan abs pow min max sqrt exp floor round ceil atan2 hypot sign'.split(' '))
const services=new Set(['tau','color','mix','clamp','ease','blend','face'])
const inputs=new Set(['ctx','p','u','t','duration','pointer','seed','width','height','unit'])
const vars=new Set([...services,...inputs,'Math'])
const bin=new Set(['+','-','*','/','%','**','>','<','>=','<=','===','!=='])
const unpack=(p,keys)=>p?.type==='ObjectPattern'&&p.properties.every(d=>d.type==='Property'&&d.shorthand&&!d.computed&&d.value?.type==='Identifier'&&keys.has(d.value.name))
const name=n=>n?.type==='Identifier'?n.name:undefined
function compile(source,m){
  if(m.renderer!=='canvas2d'||Object.keys(m.dependencies).length||m.inputs.length)error()
  const ast=parseAst(source)
  const f=ast.body[0]?.declaration
  if(ast.body.length!==1||ast.body[0].type!=='ExportDefaultDeclaration'||!['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(f?.type)||
    f.async||f.generator||f.params.length>1||f.params.length&&!unpack(f.params[0],services))error()
  const ret=f.body.type==='BlockStatement'?f.body.body.length===1&&f.body.body[0].type==='ReturnStatement'&&f.body.body[0].argument:f.body
  const method=ret?.properties?.[0],draw=method?.value
  if(ret?.type!=='ObjectExpression'||ret.properties.length!==1||name(method?.key)!=='draw'||method.computed||method.kind!=='init'||
     !['FunctionExpression','ArrowFunctionExpression'].includes(draw?.type)||draw.async||draw.generator||draw.params.length!==1||!unpack(draw.params[0],inputs)||draw.body.type!=='BlockStatement')error()
  let budget=0
  const local=new Set()
  function literal(n){
    if(n?.type==='Literal'&&(typeof n.value==='number'&&Number.isFinite(n.value)&&Math.abs(n.value)<=1e7||typeof n.value==='string'&&n.value.length<=180||typeof n.value==='boolean'))return n.value
    error()
  }
  function expr(n,depth=0){
    if(!n||depth>25||++budget>1000)error()
    const child=v=>expr(v,depth+1)
    if(n.type==='Literal')return ['v',literal(n)]
    if(n.type==='Identifier'&&(local.has(n.name)||['tau','u','t','duration','unit','seed','width','height'].includes(n.name)))return ['r',n.name]
    if(n.type==='UnaryExpression'&&['-','+','!'].includes(n.operator))return ['u',n.operator,child(n.argument)]
    if(n.type==='BinaryExpression'&&bin.has(n.operator))return ['b',n.operator,child(n.left),child(n.right)]
    if(n.type==='ConditionalExpression')return ['?',child(n.test),child(n.consequent),child(n.alternate)]
    if(n.type==='MemberExpression'&&!n.computed){
      const prop=name(n.property),obj=name(n.object)
      if(obj==='p'&&Object.hasOwn(m.parameterSchema,prop)||obj==='pointer'&&['x','y','press','scroll'].includes(prop))return ['get',obj,prop]
      if(obj==='Math'&&prop==='PI')return ['v',Math.PI]
    }
    if(n.type==='CallExpression'&&n.arguments.length<=8){
      const fn=n.callee
      if(!fn.computed&&math.has(name(fn.property))&&name(fn.object)==='Math')return ['calc',name(fn.property),n.arguments.map(child)]
      if(services.has(name(fn))&&fn.name!=='tau')return ['fn',fn.name,n.arguments.map(child)]
    }
    return error()
  }
  function variable(v){
    const k=name(v)
    if(!k||!/^[a-zA-Z][a-zA-Z0-9_]{0,30}$/.test(k)||k in Object.prototype||vars.has(k)||local.has(k))error()
    return k
  }
  function statement(n,depth=0){
    if(n.type==='ForStatement'&&!depth){
      const init=n.init?.declarations?.[0]
      if(n.init?.type!=='VariableDeclaration'||n.init.declarations.length!==1||n.init.kind!=='let'||n.test?.type!=='BinaryExpression'||
         !['<','<=','>','>='].includes(n.test.operator)||n.update?.type!=='UpdateExpression'||n.body.type!=='BlockStatement')error()
      const k=variable(init.id),from=literal(init.init),end=literal(n.test.right),step=n.update.operator==='++'?1:-1
      if(name(n.test.left)!==k||name(n.update.argument)!==k||!Number.isInteger(from)||!Number.isInteger(end)||Math.abs(from-end)>360||
        (step===1)!==n.test.operator.startsWith('<'))error()
      local.add(k)
      const count=Math.max(0,(end-from)*step+Number(n.test.operator.endsWith('=')))
      return ['loop',k,from,step,count,n.body.body.map(v=>statement(v,1))]
    }
    if(n.type==='VariableDeclaration'&&n.declarations.length===1){
      const decl=n.declarations[0],k=variable(decl.id),value=expr(decl.init)
      local.add(k)
      return ['let',k,value]
    }
    if(n.type==='ExpressionStatement'){
      const e=n.expression
      if(e.type==='AssignmentExpression'&&e.operator==='='&&!e.left.computed&&name(e.left.object)==='ctx'&&fields.has(name(e.left.property)))return ['set',e.left.property.name,expr(e.right)]
      if(e.type==='CallExpression'&&!e.callee.computed&&name(e.callee.object)==='ctx'&&calls.has(name(e.callee.property))&&e.arguments.length<=8){
        if(++budget>1000)error()
        return ['paint',e.callee.property.name,e.arguments.map(a=>expr(a))]
      }
    }
    return error()
  }
  return draw.body.body.map(n=>statement(n))
}
// The only code installed for accepted protocol subsets is this interpreter.
// The original file stays in quarantine for independent human review.
function canvasPreset(program){
  return function create(helpers){
    return {draw(frame){
      const ctx=frame.ctx,env=Object.assign(Object.create(null),frame,{tau:helpers.tau})
      let remaining=60000
      function value(v){
        if(--remaining<0)throw Error('绘图预算超限')
        const [op,k,a,b]=v
        if(op==='v')return k
        if(op==='r')return env[k]
        if(op==='get')return env[k][a]
        if(op==='fn')return helpers[k](...a.map(value))
        if(op==='calc')return Math[k](...a.map(value))
        if(op==='u')return k==='-'?-value(a):k==='!'?!value(a):+value(a)
        if(op==='?')return value(k)?value(a):value(b)
        const l=value(a),r=value(b)
        switch(k){
          case '+':{const result=l+r;if(typeof result==='string'&&result.length>512)throw Error('文字计算超限');return result}
          case '-':return l-r
          case '*':return l*r
          case '/':return l/r
          case '%':return l%r
          case '**':return l**r
          case '<':return l<r
          case '>':return l>r
          case '<=':return l<=r
          case '>=':return l>=r
          case '===':return l===r
          case '!==':return l!==r
        }
      }
      function draw(list){
        for(const [op,k,a,b,n,body] of list){
          if(--remaining<0)throw Error('绘图预算超限')
          if(op==='let')env[k]=value(a)
          if(op==='loop')for(let i=0;i<n;i++){env[k]=a+b*i;draw(body)}
          if(op==='set'){
            const p=value(a)
            ctx[k]=k==='shadowBlur'?Math.max(0,Math.min(160,p)):p
          }
          if(op==='paint')ctx[k](...a.map(value))
        }
      }
      draw(program)
    }}
  }
}
const prefix='// VibeMotion restricted Canvas v1\n'
function safeCode(source,m){
  const data=JSON.stringify(compile(source,m)).replace(/[<>&()\u2028\u2029]/g,v=>'\\u'+v.charCodeAt(0).toString(16).padStart(4,'0'))
  // A text copy allows repeat verification during backup and migration.
  return prefix+'// Original (base64) '+Buffer.from(source).toString('base64')+'\n'+canvasPreset.toString()+'\nexport default canvasPreset('+data+')\n'
}
export function translatePackage(row){
  const code=row.files['index.mjs']
  if(recoverModel(code))return {files:row.files,mode:'vector'}
  let generated
  if(code.startsWith(prefix)){
    const source=Buffer.from(code.split('\n')[1].slice('// Original (base64) '.length),'base64').toString('utf8')
    generated=safeCode(source,row.manifest)
    check(generated===code,'未通过绘制模板复核')
  }else generated=safeCode(code,row.manifest)
  return {files:{...row.files,'index.mjs':generated},mode:'instructions'}
}
