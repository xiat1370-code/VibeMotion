// Rebuild the built-in catalogue from pinned files only. Do not read user collections.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {at,json} from '../packages/core/paths.mjs'
import {inspect,stockIndex} from '../packages/registry/index.mjs'
import {categories,triggerLabels,latest} from '../packages/registry/search.mjs'
import {arrivals,isArrival} from '../packages/registry/arrivals.mjs'

const rows=json(stockIndex).map(pin=>{
  const row=inspect(pin.dir)
  assert.equal(pin.key,row.key)
  assert.equal(pin.sha256,row.hash)
  assert(fs.existsSync(at('packages','thumbnails',row.hash+'.png')))
  return {...row.manifest,folder:pin.dir,sha:row.hash}
})
const all=latest(rows)
const added=all.filter(isArrival)
assert.equal(added.length,arrivals.size)
const sum=ms=>ms.reduce((n,m)=>n+Object.keys(m.parameterSchema).length,0)
const code=s=>String.fromCharCode(96)+s+String.fromCharCode(96)
const clean=s=>String(s).replaceAll('|','&#124;').replace(/\s+/g,' ')
const lines=[
  '# VibeMotion 内置组件图鉴',
  '',
  '工作台显示 **'+all.length+' 个组件**。当前版本共有 '+sum(all)+' 个公开参数。为兼容旧方案，另保留 '+(rows.length-all.length)+' 个历史版本。个人库和导入测试样本不计入这些数字。',
  '',
  '左上角点 **上新**，可浏览本期的 '+added.length+' 个新组件和 '+sum(added)+' 个公开参数。可以继续选分类、输入关键词。点「全部组件」恢复全库。下表点名称打开各组件说明及最小示例。',
  '',
  '## 建议先试',
  '',
  '- 在「手绘划重点」里输入自己的文案，打开反向落笔，改笔触颜色或粗糙度。按住对比可以查看同一帧的变化。',
  '- 预览「浮动图标栏」时横向移动指针，或把「通知叠卡」放到画布上滚动。离线渲染使用图层的交互路径。',
  '- 把「极光帷幕」放在底层，再用加号叠加「环形字带」。拖动图层设置起点，保存为自己的方案。',
  '- 「镜面扭结」和「液态珠光」需要 WebGL 2。没有硬件加速时可先试「黑胶唱片」或「落日山隘」。',
  '',
  '从源码工程运行下列命令。指定版本号可保证之后提取相同版本。导出时选择尚未存在的目录。',
  '',
  '~~~powershell',
  'node packages/cli/index.mjs search 上新 --limit 100',
  'node packages/cli/index.mjs info text.marker-swipe@1.0.2',
  'node packages/cli/index.mjs export text.marker-swipe@1.0.2 --out local/exports/marker-demo',
  '~~~',
  '',
  '有「悬停」「点击」「滚动」标志的组件也可以按预设曲线自动播放。缩略图底色仅供浏览。透明导出请参考 [Alpha 输出](ALPHA.md)。'
]
for (const [key,category] of Object.entries(categories)){
  const list=all.filter(m=>m.category===key).sort((a,b)=>Number(isArrival(b))-Number(isArrival(a)))
  lines.push('', '## '+category+' · '+list.length+' 个', '',
    '| 效果 | 名称和版本 | 动作与用途 | 调整与触发 |',
    '| --- | --- | --- | --- |')
  for(const m of list){
    const thumb='<img alt="'+clean(m.name)+'" src="../packages/thumbnails/'+m.sha+'.png" width="148">'
    const title='['+clean(m.name)+'](../'+m.folder+'/README.md)'+(isArrival(m)?' · 新':'')+'<br>'+code(m.id+'@'+m.version)
    const stats=m.defaultDuration+' 秒 · '+Object.keys(m.parameterSchema).length+' 项<br>'+
      m.supportedTriggers.map(t=>triggerLabels[t]).join(' / ')+'<br>'+(m.renderer==='canvas2d'?'Canvas 2D':'WebGL 2')
    lines.push('| '+[thumb,title,clean(m.description),stats].join(' | ')+' |')
  }
}
lines.push('', '图鉴由 '+code('node scripts/catalog.mjs')+' 按内置索引生成。新组件的制作、测试与登记见 [组件协议](PROTOCOL.md)。内置原创组件的使用范围见[项目许可](../LICENSE)。','')
const out=at('docs','CATALOG.md'),content=lines.join('\n')
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(out,'utf8').replaceAll('\r\n','\n'),content,'Run node scripts/catalog.mjs to refresh the catalogue')
else fs.writeFileSync(out,content)
console.log(all.length+' components, '+added.length+' arrivals, '+sum(all)+' fields')
