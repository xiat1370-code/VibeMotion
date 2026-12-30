// Rasterize the project's own vector mark at native Windows icon sizes.
import fs from 'node:fs'
import {chromium} from 'playwright-core'
const svg = fs.readFileSync('apps/studio/public/icon.svg')
const browser = await chromium.launch({channel:process.env.VM_ICON_BROWSER||'msedge',headless:true})
try{
  const page=await browser.newPage()
  const uri='data:image/svg+xml;base64,'+svg.toString('base64')
  const sizes=[16,20,24,32,40,48,64,128,256]
  const header=Buffer.alloc(6+16*sizes.length)
  header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4)
  const images=[]
  let offset=header.length
  for(const [i,size] of sizes.entries()){
    const data=await page.evaluate(async({size,uri})=>{
      const img=new Image(size,size);img.src=uri;await img.decode()
      const cv=document.createElement('canvas');cv.width=cv.height=size
      cv.getContext('2d').drawImage(img,0,0,size,size)
      return cv.toDataURL().split(',')[1]
    },{size,uri})
    const png=Buffer.from(data,'base64')
    const b=6+16*i
    header[b]=header[b+1]=size%256
    header.writeUInt16LE(1,b+4);header.writeUInt16LE(32,b+6)
    header.writeUInt32LE(png.length,b+8);header.writeUInt32LE(offset,b+12)
    images.push(png);offset+=png.length
  }
  fs.writeFileSync('windows/app.ico',Buffer.concat([header,...images]))
}finally{await browser.close()}
