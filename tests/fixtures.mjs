import {PNG} from 'pngjs'

// Original octahedron. No external URLs or artist files.
export function octahedron(edit=()=>{}) {
  const vertices=new Float32Array([0,1.25,0, 0,-1.25,0, 1,0,0, 0,0,1, -1,0,0, 0,0,-1])
  const indices=new Uint16Array([0,3,2, 0,4,3, 0,5,4, 0,2,5, 1,2,3, 1,3,4, 1,4,5, 1,5,2])
  const len=vertices.byteLength+indices.byteLength
  const doc={asset:{version:'2.0',generator:'VibeMotion geometry check'},scene:0,scenes:[{nodes:[0]}],
    nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],
    buffers:[{byteLength:len}],bufferViews:[{buffer:0,byteLength:vertices.byteLength},{buffer:0,byteOffset:vertices.byteLength,byteLength:indices.byteLength}],
    accessors:[{bufferView:0,componentType:5126,count:6,type:'VEC3',min:[-1,-1.25,-1],max:[1,1.25,1]},
      {bufferView:1,componentType:5123,count:24,type:'SCALAR'}]}
  edit(doc,vertices,indices)
  let text=JSON.stringify(doc)
  while(Buffer.byteLength(text)%4)text+=' '
  const json=Buffer.from(text)
  const header=Buffer.alloc(20),bin=Buffer.alloc(8)
  const final=Buffer.concat([header,json,bin,Buffer.from(vertices.buffer),Buffer.from(indices.buffer)])
  final.writeUInt32LE(0x46546c67,0);final.writeUInt32LE(2,4);final.writeUInt32LE(final.length,8)
  final.writeUInt32LE(json.length,12);final.writeUInt32LE(0x4e4f534a,16)
  final.writeUInt32LE(len,20+json.length);final.writeUInt32LE(0x004e4942,24+json.length)
  return final
}
export function plate(width=384,height=216){
  const data=Buffer.alloc(width*height*4)
  for(let i=0;i<data.length;i+=4){
    const x=i/4%width,y=Math.floor(i/4/width)
    data[i]=Math.floor(255*x/width);data[i+1]=(Math.floor((x+2*y)/18)%2)*155+52;data[i+2]=Math.floor(255*y/height)
    data[i+3]=255
  }
  return PNG.sync.write({width,height,data})
}
export const uri=(type,data)=>'data:'+type+';base64,'+data.toString('base64')
export const modelUri=edit=>uri('model/gltf-binary',octahedron(edit))
