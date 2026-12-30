// Copy the license texts for the distributed UI and direct runtime dependencies.
import fs from 'node:fs'
import path from 'node:path'
import {at,json,ensure,newFile,check} from '../packages/core/paths.mjs'
const lock=json(at('package-lock.json')).packages
const dest=ensure(at('docs','third-party'))
for(const name of [...Object.keys(lock[''].dependencies),'scheduler']){
  const folder=at('node_modules',name),pkg=json(path.join(folder,'package.json'))
  check(pkg.version===lock['node_modules/'+name].version,'请先安装锁文件指定的 '+name)
  const entries=fs.readdirSync(folder).filter(f=>/^(LICENSE|NOTICE)(\.txt|\.md)?$/i.test(f))
  check(entries.length>0,'没有找到许可文件 '+name)
  for(const entry of entries){
    const target=path.join(dest,name.replace('@','').replace('/','-')+'-'+entry.split('.')[0]+'.txt')
    const content=fs.readFileSync(path.join(folder,entry))
    if(!fs.existsSync(target))newFile(target,content)
    check(fs.readFileSync(target).equals(content),'第三方许可原文已变化 '+name)
  }
}
console.log('Direct runtime and scheduler license files verified')
