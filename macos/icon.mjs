// Optional maintainer tool for the existing studio SVG. The ICNS is committed.
import fs from 'node:fs'
import {browserSession} from '../packages/core/environment.mjs'
const svg=fs.readFileSync(new URL('../apps/studio/public/icon.svg',import.meta.url))
const uri='data:image/svg+xml;base64,'+svg.toString('base64')
const browser=await browserSession()
function block(type,bytes){
  const head=Buffer.alloc(8)
  head.write(type,0,4,'ascii')
  head.writeUInt32BE(bytes.length+8,4)
  return Buffer.concat([head,bytes])
}
try{
  const page=await browser.newPage()
  const images=[]
  for(const [type,n] of Object.entries({icp4:16,icp5:32,icp6:64,ic07:128,ic08:256,ic09:512,ic10:1024,ic11:32,ic12:64,ic13:256,ic14:512})){
    const data=await page.evaluate(async({uri,n})=>{
      const img=new Image(n,n);img.src=uri;await img.decode()
      const c=document.createElement('canvas');c.width=c.height=n
      c.getContext('2d').drawImage(img,0,0,n,n)
      return c.toDataURL().split(',')[1]
    },{uri,n})
    images.push(block(type,Buffer.from(data,'base64')))
  }
  fs.writeFileSync(new URL('AppIcon.icns',import.meta.url),block('icns',Buffer.concat(images)))
}finally{await browser.close()}
