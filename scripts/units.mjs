import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
import {root,at,ensure,pretty,check} from '../packages/core/paths.mjs'
const files=fs.readdirSync(at('tests')).filter(n=>/\.test\.mjs$/.test(n)).map(n=>'tests/'+n)
const r=spawnSync(process.execPath,['--test','--test-reporter=tap',...files],{cwd:root,encoding:'utf8',maxBuffer:8*1024**2,windowsHide:true,timeout:300000})
if(r.status!==0)console.error(r.error||r.stdout||r.stderr)
check(r.status===0,'单元测试未通过')
const value=k=>Number(r.stdout.match(new RegExp('^# '+k+' (\\d+)','m'))?.[1])
const tests=value('tests'),passed=value('pass'),failed=value('fail'),skipped=value('skipped')
const skippedCases=r.stdout.split(/\r?\n/).filter(l=>l.includes('# SKIP'))
check(tests>=31&&passed+skipped===tests&&failed===0&&skippedCases.length===skipped&&skippedCases.every(l=>l.includes('physical link refusal on supporting volumes:')),'单元测试计数异常')
ensure(at('reports','v2'))
const facts={time:new Date().toISOString(),node:process.version,files,tests,passed,failed,skipped,skippedCases,labels:[...r.stdout.matchAll(/^ok \d+ - (.*)$/gm)].map(m=>m[1].trim())}
fs.writeFileSync(at('reports/v2/units.json'),pretty(facts))
console.log('单元测试',tests,'通过',passed,'跳过',skipped,'失败',failed,...skippedCases)
