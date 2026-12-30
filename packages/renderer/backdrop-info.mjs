// Header and size gate shared by the file picker and the local API.
// Pixel decoding is still delegated to the browser and checked before playback.
// Browsers can resolve Image.decode() for a PNG with a damaged IDAT block.
// Validate the standard chunk checksums before a partial image can be saved.
const pngCRC=Uint32Array.from({length:256},(_,n)=>{
  let code=n
  for(let i=0;i<8;i++)code=code&1?0xedb88320^(code>>>1):code>>>1
  return code
})
export function backdropInfo(uri) {
  const need=(ok,message='背景图片格式或长度无效')=>{if(!ok)throw Error(message)}
  const head=/^data:image\/(png|jpeg|webp);base64,/.exec(uri)
  need(head,'背景仅接受内嵌 PNG/JPG/WebP 静态图')
  const data=uri.slice(head[0].length)
  need(data.length<=Math.ceil(8*1024*1024/3)*4&&data.length%4===0&&/^[\da-zA-Z+/]+={0,2}$/.test(data),'底图限 8 MiB，需为有效的 Base64')
  const binary=atob(data)
  need(binary.length<=8*1024*1024&&binary.length>=12)
  const at=i=>binary.charCodeAt(i)
  const short=i=>at(i)*256+at(i+1)
  const big=i=>short(i)*65536+short(i+2)
  const little=i=>at(i)+256*at(i+1)+65536*at(i+2)
  const le32=i=>little(i)+16777216*at(i+3)
  const animation='不支持动态底图。请先选取单帧 PNG、JPEG 或静态 WebP'
  let width=0,height=0
  if(head[1]==='png') {
    need(binary.startsWith('\x89PNG\r\n\x1a\n')&&big(8)===13&&binary.slice(12,16)==='IHDR')
    width=big(16);height=big(20)
    let ended=false,idat=false
    for(let i=8;i+12<=binary.length;){
      const name=binary.slice(i+4,i+8),size=big(i)
      need(!['acTL','fcTL','fdAT'].includes(name),animation)
      need(i+12+size<=binary.length)
      let crc=0xffffffff
      for(let j=i+4;j<i+8+size;j++)crc=pngCRC[(crc^at(j))&255]^(crc>>>8)
      need(((crc^0xffffffff)>>>0)===big(i+8+size),'PNG 数据校验失败，图片可能已损坏，请重新导出原图')
      i+=12+size
      if(name==='IDAT'&&size)idat=true
      if(name==='IEND'){ended=size===0&&i===binary.length;break}
    }
    need(idat&&ended)
  } else if(head[1]==='webp') {
    need(binary.startsWith('RIFF')&&le32(4)+8===binary.length&&binary.slice(8,12)==='WEBP')
    let frame=false
    for(let i=12;i+8<=binary.length;){
      const type=binary.slice(i,i+4),len=le32(i+4),p=i+8
      need(p+len<=binary.length)
      need(!['ANIM','ANMF'].includes(type)&&!(type==='VP8X'&&(at(p)&2)),animation)
      if(type==='VP8X'){
        need(len===10)
        width=1+little(p+4);height=1+little(p+7)
      }
      if(type==='VP8 '||type==='VP8L'){
        need(!frame,animation);frame=true
        const lossless=type==='VP8L'
        need(lossless?len>=5&&at(p)===47:len>=10&&little(p+3)===0x2a019d)
        const w=lossless?1+(le32(p+1)&16383):(little(p+6)&16383)
        const h=lossless?1+((le32(p+1)>>>14)&16383):((at(p+8)+256*at(p+9))&16383)
        need(!width||(width===w&&height===h))
        width=w;height=h
      }
      i=p+len+(len%2)
    }
    need(frame)
  } else {
    need(short(0)===0xffd8&&binary.includes('\xff\xd9'))
    for(let i=2;i+4<binary.length;) {
      need(at(i++)===255)
      while(at(i)===255)i++
      const marker=at(i++),len=short(i)
      if(marker===0xda||marker===0xd9)break
      need(len>=2&&i+len<=binary.length)
      if([0xc0,0xc1,0xc2].includes(marker)){
        need(len>=8)
        height=short(i+3);width=short(i+5);break
      }
      i+=len
    }
  }
  need(width>0&&height>0&&width<=16384&&height<=16384&&width*height<=25000000,'静态底图限 2500 万像素，单边不超过 16384 像素')
  return {width,height,format:head[1],bytes:binary.length}
}
