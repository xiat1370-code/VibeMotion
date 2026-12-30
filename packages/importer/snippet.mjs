import {readAnimations} from './javascript.mjs'
import {check} from '../core/paths.mjs'

export function splitSources(files){
  const html=[],css=[],js=[]
  for(const [name,data] of files){
    if(/\.css$/i.test(name))css.push(data)
    if(/\.(m?js)$/i.test(name))js.push(data)
    if(/\.(html?|svg)$/i.test(name)){
      html.push(data)
      for(const script of data.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi))if(script[1]?.trim())js.push(script[1])
    }
  }
  check(html.length+css.length+js.length,'请选择 HTML、SVG、CSS 或 JS 文件')
  const {effects,notes}=readAnimations(js.join('\n;\n'))
  if(!html.length&&(!css.length||!css.some(s=>s.trim()))&&!effects.length)return {reference:true,notes}
  return {html:html.join('\n'),css:css.join('\n'),effects,notes}
}

// Runs inside an isolated world on an offline, CSP-restricted document.
export function mountSnippet({html,css,effects}){
  const note=[]
  const style=s=>{
    const e=document.createElement('style')
    e.textContent=s;document.head.append(e)
  }
  style('body{margin:0;background:#17171f;color:#f0efff;font:20px "Segoe UI","Microsoft YaHei",sans-serif;min-height:100vh}body.vm-empty{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:36px;box-sizing:border-box;padding:35px} .vm-piece{display:grid;place-items:center;min-width:160px;min-height:66px;background:#bca9ff;color:#16112a;font:600 20px "Segoe UI";padding:8px 24px;border-radius:22px;border:0;box-sizing:border-box;}')
  const ghost=(selector,label)=>{
    const tag=selector?.match(/^(button|span|a|p|h[1-6]|strong|div)\b/i)?.[1]||'div'
    const e=document.createElement(tag)
    e.className='vm-piece'
    e.textContent=label.slice(0,32)
    for(const s of (selector||'').matchAll(/([#.])([\w-]+)/g)){
      if(s[1]==='#')e.id=s[2];else e.classList.add(s[2])
    }
    document.body.append(e)
    return e
  }
  const parsed=new DOMParser().parseFromString(html,'text/html')
  for(const n of parsed.querySelectorAll('script,applet,iframe,frame,frameset,object,embed,link,base,meta,noscript,template,foreignObject,audio,video,source,form,input,textarea,select,option'))n.remove()
  for(const n of parsed.querySelectorAll('*')){
    for(const attr of [...n.attributes])if(/^on/i.test(attr.name)||/^(src|srcdoc|href|action|formaction|srcset|poster|xlink:href|target|ping|is|nonce)$/i.test(attr.name))n.removeAttribute(attr.name)
  }
  for(const s of parsed.head.querySelectorAll('style'))style(s.textContent)
  for(const el of [...parsed.body.childNodes])document.body.append(document.importNode(el,true))
  if(css.trim())style(css)
  const empty=!document.body.querySelector(':not(style)')
  if(empty||(!css.trim()&&document.body.children.length===1))document.body.classList.add('vm-empty')
  const rules=[]
  function walk(s){
    if(rules.length>1500)return
    for(const r of s.cssRules){
      if(rules.length>1500)break
      if(r.type===CSSRule.KEYFRAMES_RULE||r.type===CSSRule.STYLE_RULE)rules.push(r)
      else if(r.cssRules)walk(r)
    }
  }
  for(const sheet of document.styleSheets)try{walk(sheet)}catch{}
  if(empty){
    const names=new Set()
    for(const r of rules){
      if(r.type!==CSSRule.KEYFRAMES_RULE||names.has(r.name)||names.size>=18)continue
      const rule=rules.find(x=>x.selectorText&&x.style.animationName.split(/,\s*/).includes(r.name))
      const node=ghost(rule?.selectorText?.split(',')[0]||'',r.name)
      const cs=getComputedStyle(node)
      if(!cs.animationName.split(/,\s*/).includes(r.name))node.style.animationName=r.name
      if(!parseFloat(cs.animationDuration))node.style.animationDuration='1.8s'
      node.style.animationIterationCount='infinite'
      names.add(r.name)
    }
    for(const r of rules){
      if(!r.selectorText||!/:hover|:active/.test(r.selectorText)||document.body.childElementCount>=18)continue
      const selector=r.selectorText.split(':')[0]
      try{if(selector&&!document.querySelector(selector))ghost(selector,'Hover')}catch{}
    }
    if(document.body.children.length)note.push('独立 CSS 使用示例元素承载原始关键帧，样式和文字可再调整。')
  }
  for(const e of effects){
    let nodes=[]
    if(e.selector)try{nodes=[...document.querySelectorAll(e.selector)].slice(0,12)}catch{}
    if(!nodes.length){
      if(!empty&&document.body.firstElementChild&&!e.selector)nodes=[document.body.firstElementChild]
      else {nodes=[ghost(e.selector,e.name)];note.push('未提供匹配的 DOM，已为 JS 动画创建示例元素。')}
    }
    for(const node of nodes)try{
      const a=node.animate(e.keyframes,{duration:Math.min(60000,Math.max(100,e.duration)),delay:Math.min(60000,Math.max(0,e.delay)),easing:e.easing,direction:e.direction,iterations:Infinity,fill:'both'})
      a.id=e.name
    }catch{note.push('部分 JS 关键帧无法在浏览器中重放。')}
  }
  return [...new Set(note)]
}
