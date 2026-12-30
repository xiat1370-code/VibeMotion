// A deliberately narrow GLB 2.0 geometry slot. No URI resolver, plugins,
// textures, scripts, animation decoders or filesystem access.
export function readGLB(uri) {
  const require=(ok,why)=>{if(!ok)throw Error('GLB 模型不兼容 · '+why)}
  const prefix='data:model/gltf-binary;base64,'
  require(uri.startsWith(prefix)&&uri.length<=11200000,'请选择 8 MB 内的 GLB 文件')
  const raw=atob(uri.slice(prefix.length))
  const data=new Uint8Array(raw.length)
  for(let i=0;i<data.length;i++)data[i]=raw.charCodeAt(i)
  require(data.length>=32&&data.length<=8*1024*1024,'文件长度无效')
  const view=new DataView(data.buffer)
  const uint=offset=>view.getUint32(offset,true)
  require(uint(0)===0x46546c67&&uint(4)===2&&uint(8)===data.length,'需要 GLB 2.0 文件')
  const size=uint(12),bin=28+size
  require(size<2**20&&size%4===0&&bin<=data.length&&uint(16)===0x4e4f534a,'JSON 区块无效')
  const doc=JSON.parse(new TextDecoder().decode(data.subarray(20,20+size)))
  require(doc.asset?.version==='2.0'&&uint(bin-4)===0x004e4942&&uint(bin-8)===data.length-bin,'缺少内嵌二进制数据')
  require(doc.buffers?.length===1&&doc.buffers[0].uri===undefined&&Number.isSafeInteger(doc.buffers[0].byteLength)&&doc.buffers[0].byteLength>0&&doc.buffers[0].byteLength<=data.length-bin&&data.length-bin-doc.buffers[0].byteLength<=3,'不支持外部资源')
  for(const key of ['images','textures','animations','skins','extensionsRequired'])require(!doc[key]?.length,'请移除 '+key)
  require(Array.isArray(doc.nodes)&&doc.nodes.length<=512&&Array.isArray(doc.meshes)&&doc.meshes.length<=256,'节点或网格过多')
  const bufferCache=new Map()
  function attribute(index,type) {
    const key=type+'-'+index
    if(bufferCache.has(key))return bufferCache.get(key)
    const a=doc.accessors?.[index],v=doc.bufferViews?.[a?.bufferView]
    const components=type==='SCALAR'?1:3
    require(Number.isInteger(index)&&a?.type===type&&!a.sparse&&!a.normalized&&v?.buffer===0&&!v.extensions,'访问器或缓冲区不支持')
    const bytes=({5121:1,5123:2,5125:4,5126:4})[a.componentType]
    require(Number.isInteger(a.componentType)&&Number.isInteger(bytes)&&(type==='SCALAR'?(a.componentType!==5126):a.componentType===5126),'仅支持浮点坐标和无符号索引')
    const offset=v.byteOffset??0,start=a.byteOffset??0,stride=v.byteStride??(bytes*components)
    require([offset,start,stride,v.byteLength,a.count].every(n=>Number.isSafeInteger(n)&&n>=0)&&
      a.count>0&&a.count<=600000&&stride>=bytes*components&&stride<=252&&
      start+(a.count-1)*stride+bytes*components<=v.byteLength&&offset+v.byteLength<=doc.buffers[0].byteLength,'缓冲区越界')
    const result=type==='SCALAR'?new Uint32Array(a.count):new Float32Array(a.count*components)
    const read=({5121:'getUint8',5123:'getUint16',5125:'getUint32',5126:'getFloat32'})[a.componentType]
    for(let i=0;i<a.count;i++)for(let k=0;k<components;k++) {
      const n=view[read](bin+offset+start+i*stride+k*bytes,true)
      require(Number.isFinite(n)&&Math.abs(n)<1e8,'几何数据超出范围')
      result[i*components+k]=n
    }
    bufferCache.set(key,result)
    return result
  }
  let triangles=0,vertices=0,draws=0
  const visited=new Set()
  function node(id,level=0) {
    const n=doc.nodes[id]
    require(Number.isInteger(id)&&!!n&&!visited.has(id)&&level<=24,'节点树无效')
    visited.add(id)
    const value={parts:[],children:[]}
    for(const [key,len] of [['matrix',16],['scale',3],['translation',3],['rotation',4]]) {
      if(n[key]!==undefined) {
        require(Array.isArray(n[key])&&n[key].length===len&&n[key].every(x=>Number.isFinite(x)&&Math.abs(x)<1e6),'变换数据无效')
        value[key]=n[key]
      }
    }
    if(n.mesh!==undefined) {
      require(Number.isInteger(n.mesh),'网格索引无效')
      const mesh=doc.meshes[n.mesh]
      require(Array.isArray(mesh?.primitives),'未找到节点网格')
      for(const p of mesh.primitives) {
        require((p.mode??4)===4&&!p.targets&&!p.extensions,'只支持未压缩的静态三角网格')
        const pos=attribute(p.attributes?.POSITION,'VEC3')
        const normal=p.attributes.NORMAL!==undefined?attribute(p.attributes.NORMAL,'VEC3'):null
        const indices=p.indices!==undefined?attribute(p.indices,'SCALAR'):null
        const count=indices?indices.length:pos.length/3
        triangles+=count/3;vertices+=pos.length/3;draws++
        require(count%3===0&&triangles<=200000&&vertices<=600000&&draws<=256,'限 20 万三角形和 256 个绘制组')
        require(!normal||normal.length===pos.length,'法线数量不匹配')
        require(!indices||indices.every(v=>v<pos.length/3),'索引越界')
        value.parts.push({pos,normal,indices})
      }
    }
    for(const child of n.children||[])value.children.push(node(child,level+1))
    return value
  }
  const roots=doc.scenes?.[doc.scene??0]?.nodes
  require(Array.isArray(roots)&&roots.length>0,'缺少默认场景')
  const nodes=roots.map(id=>node(id))
  require(triangles>0,'请提供有面的模型')
  return {nodes,triangles}
}

