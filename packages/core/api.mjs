import {command,studioRequest} from './live.mjs'
import {search} from '../registry/search.mjs'
import {registry,validateDirectory,register,summary} from '../registry/index.mjs'
import {exportPreset} from '../exporter/source.mjs'
import {projectInput} from './projects.mjs'
import {enqueue,cancelJob,getStatus,retryJob,listJobs} from '../exporter/queue.mjs'
import {z} from 'zod'
import {id,version,filterSchema,settingsSchema,paramMap,plainKeys} from '../registry/schema.mjs'

const ref=({id,version})=>version?id+'@'+version:id
const searchArgs={filters:filterSchema.optional(),limit:z.int().min(1).max(200).optional()}
const refArgs={id,version:version.optional()}
const jobArgs={job_id:z.uuid()}
const dir=z.string().min(1).max(420)
export const actions={
  get_studio_state:{description:'在工作台已授权的会话内读取当前画布和选中层的公开参数。不包括文件、图片、模型或历史。使用 revision 进行下一次编辑。',schema:z.strictObject({}),run:()=>studioRequest()},
  update_studio:{description:'仅对已授权的实时工作台操作，必须提供最新 revision。set 传 params 改选中层。add 用 id、version 和可选 params 叠加。select 用 layer_uid。seek 用 time 秒。另有 play、pause、undo、redo。每次使用响应中的新 revision，不自动重试改动。',schema:command,run:c=>studioRequest(c)},
  list_presets:{description:'列出最新本地组件。all_versions 返回完整版本历史。',schema:z.strictObject({...searchArgs,all_versions:z.boolean().optional()}),
    run:({all_versions,filters,limit})=>{
      const lib=registry()
      if(!all_versions)return lib.search('',filters,limit).map(summary)
      return search(lib.all,'',filters,limit??200).map(summary)
    }},
  search_presets:{description:'按中英文关键词、用途、风格、技术栈和触发方式搜索。',schema:z.strictObject({...searchArgs,query:z.string().max(250)}),
    run:({query,filters,limit})=>registry().search(query,filters,limit).map(summary)},
  get_preset:{description:'获取指定版本的参数、限制、依赖、示例和清单。',schema:z.strictObject(refArgs),
    run:o=>registry().manifest(ref(o))},
  export_preset:{description:'在本工程 local/exports 新建独立源码目录。可以用子目录名，禁止覆盖。',schema:z.strictObject({...refArgs,params:paramMap.optional(),output_dir:dir}),
    run:o=>exportPreset(ref(o),o.output_dir,o.params)},
  validate_preset:{description:'只静态检查 local/inbox 或 packages/presets 下的组件目录，不执行组件。',schema:z.strictObject({path:dir}),run:o=>validateDirectory(o.path)},
  register_preset:{description:'仅注册已人工审核的本地包。必须显式确认校验得到的 SHA-256，旧版本保留。',schema:z.strictObject({path:dir,approved_sha256:z.string().regex(/^[0-9a-f]{64}$/)}),
    run:o=>register(o.path,o.approved_sha256)},
  render_preset:{description:'提交离线渲染。project 是本工程已保存的 JSON 文件名、组件 id@version 或方案对象。output_path 是 local/exports 内新目录。',schema:z.strictObject({
    project:z.union([dir,z.record(z.string(),z.unknown())]),params:paramMap.optional(),settings:settingsSchema.partial().optional(),output_path:dir.optional()}),
    run:o=>enqueue(projectInput(o.project,o.params),o.settings,o.output_path)},
  get_render_status:{description:'查询导出进度、验证结果和本地文件。',schema:z.strictObject(jobArgs),run:o=>getStatus(o.job_id)},
  cancel_render:{description:'取消等待中或运行中的导出。只清理任务自己的临时文件。',schema:z.strictObject(jobArgs),run:o=>cancelJob(o.job_id)},
  retry_render:{description:'从失败或已取消的快照重新导出到新目录。',schema:z.strictObject(jobArgs),run:o=>retryJob(o.job_id)},
  list_renders:{description:'查看本机最近 60 项渲染。',schema:z.strictObject({}),run:()=>listJobs()}
}
export async function invoke(name,args) {
  if(!Object.hasOwn(actions,name))throw Error('未知操作')
  plainKeys(args)
  const op=actions[name]
  return op.run(op.schema.parse(args))
}

