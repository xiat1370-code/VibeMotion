// Studio-only metadata. Readable project files remain the common CLI/MCP format.
// A revision is committed before replacing a file, even if the disk later fills.
import {DatabaseSync} from 'node:sqlite'
import {z} from 'zod'
import {at,safe,check,uid,pretty,ensure,digest} from './paths.mjs'
import {cleanProject,projectInput,saveProject} from './projects.mjs'
import {registry} from '../registry/index.mjs'
import {keyOf,projectOf} from '../renderer/project.mjs'
import fs from 'node:fs'

const idSchema=z.string().regex(/^(project|variant)-[0-9]{10,16}-[a-f0-9]{8}\.json$/)
const target=z.object({id:idSchema,token:z.string().regex(/^[a-f0-9]{64}$/),kind:z.enum(['project','variant'])})
const image=z.string().max(160000).regex(/^data:image\/(webp|png|jpeg);base64,[a-zA-Z0-9+/]+=*$/).nullish()
const dated=()=>new Date().toISOString()
const fields=p=>({name:p.name,layers:p.layers.map(keyOf)})
const fileFor=id=>safe(at('local','projects'),at('local','projects',idSchema.parse(id)))
const tokenOf=p=>digest(pretty(p))

export function openWorkspace(){
  ensure(at('local','workspace'))
  const store=safe(at('local','workspace'),at('local','workspace','sessions.sqlite'))
  const db=new DatabaseSync(store)
  db.exec('PRAGMA busy_timeout=8000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;'+
    'CREATE TABLE IF NOT EXISTS snapshots (id TEXT PRIMARY KEY, version TEXT, created TEXT, name TEXT, value TEXT);'+
    'CREATE TABLE IF NOT EXISTS versions (id TEXT, token TEXT, created TEXT, value TEXT, thumb TEXT, PRIMARY KEY(id,token));'+
    'CREATE TABLE IF NOT EXISTS covers (id TEXT PRIMARY KEY, token TEXT, thumb TEXT, kind TEXT);'+
    'CREATE TABLE IF NOT EXISTS drafts (id TEXT PRIMARY KEY, updated TEXT, name TEXT, target TEXT, scene TEXT, selection TEXT, time REAL);')
  function read(sql,...args){return db.prepare(sql).get(...args)}
  function all(sql,...args){return db.prepare(sql).all(...args)}
  function run(sql,...args){return db.prepare(sql).run(...args)}
  function transaction(fn){
    db.exec('BEGIN IMMEDIATE')
    try{const result=fn();db.exec('COMMIT');return result}
    catch(e){db.exec('ROLLBACK');throw e}
  }
  function load(id,token){
    const p=projectInput(idSchema.parse(id))
    const info=read('SELECT kind FROM covers WHERE id=?',id)
    const kind=info?.kind||(id.startsWith('variant-')&&p.layers.length===1?'variant':'project')
    if(token && token!==tokenOf(p)){
      const old=read('SELECT value FROM versions WHERE id=? AND token=?',id,z.string().parse(token))
      check(old,'此版本无法读取，请重新打开我的项目')
      return {project:cleanProject(JSON.parse(old.value)),target:null}
    }
    return {project:p,target:{id,kind,token:tokenOf(p)}}
  }
  function save(input){
    const p=cleanProject(input.project)
    const kind=target.shape.kind.parse(input.kind||'project')
    const thumb=image.parse(input.thumb)||null
    check(kind==='project'||p.layers.length===1,'变体应只含一层')
    const ref=input.target?target.parse(input.target):null
    const token=tokenOf(p)
    if(ref){
      // Persist the exact previous revision first. A stale editor can only save as a copy.
      const current=load(ref.id)
      check(current.target.kind===kind&&ref.kind===kind,'变体与组合请分别保存为新项目')
      check(current.target.token===ref.token,'这份项目已在别处更新。请用“另存为”保留当前修改。','CONFLICT')
      if(ref.token!==token)run('INSERT OR IGNORE INTO versions VALUES (?,?,?,?,(SELECT thumb FROM covers WHERE id=? AND token=?))',
        ref.id,ref.token,dated(),JSON.stringify(current.project),ref.id,ref.token)
    }
    return transaction(()=>{
      let id=ref?.id
      if(!id)id=saveProject(p,kind).id
      else{
        check(load(id).target.token===ref.token,'项目版本冲突，请另存为新项目','CONFLICT')
        if(ref.token!==token){
          const file=fileFor(id),tmp=safe(at('local','projects'),at('local','projects','pending-'+uid()+'.tmp'))
          fs.writeFileSync(tmp,pretty(p),{flag:'wx',flush:true})
          try{fs.renameSync(tmp,file)}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
        }
      }
      run('INSERT OR REPLACE INTO covers VALUES(?,?,?,?)',id,token,thumb,kind)
      return {id,kind,token,...fields(p)}
    })
  }
  function action(input){
    switch(input.op){
      case 'open':return load(input.id,input.token)
      case 'store':return save(input)
      case 'history':return all('SELECT token,created,json_extract(value,\'$.name\') AS name FROM versions WHERE id=? ORDER BY rowid DESC',idSchema.parse(input.id))
      case 'snapshotList':
        return all('SELECT * FROM snapshots WHERE version=? ORDER BY rowid DESC',z.string().max(100).parse(input.version)).map(({value,...info})=>({...info,...JSON.parse(value)}))
      case 'snapshotSave':{
        const version=z.string().max(100).parse(input.version)
        const m=registry().manifest(version),pr=projectOf(m),l=pr.layers[0]
        check(keyOf(m)===version,'快照需要固定的组件版本')
        const tracks=Object.fromEntries(Object.entries(input.tracks||{}).filter(([k])=>k.startsWith('params.')))
        const layer={...l,tracks,params:input.params,seed:input.seed}
        const [checked]=cleanProject({...pr,layers:[layer]}).layers
        const name=z.string().trim().min(1).max(48).parse(input.name)
        return transaction(()=>{
          check(read('SELECT COUNT(*) AS n FROM snapshots WHERE version=?',version).n<40,'此组件已保存 40 个快照，请先移除不再使用的快照')
          const id=uid()
          run('INSERT INTO snapshots VALUES (?,?,?,?,?)',id,version,dated(),name,JSON.stringify({params:checked.params,seed:checked.seed,tracks:checked.tracks||{}}))
          return {id}
        })
      }
      case 'snapshotDelete':
        run('DELETE FROM snapshots WHERE id=? AND version=?',z.uuid().parse(input.id),z.string().parse(input.version))
        return {ok:true}
      case 'drafts':return all('SELECT id,name,updated,time FROM drafts ORDER BY updated DESC LIMIT 50')
      case 'recover':{
        const row=read('SELECT * FROM drafts WHERE id=?',z.uuid().parse(input.id))
        check(row,'未找到草稿。请在我的项目中选择其他记录。')
        return {project:cleanProject(JSON.parse(row.scene)),target:JSON.parse(row.target),selection:row.selection,time:row.time}
      }
      case 'forget':run('DELETE FROM drafts WHERE id=?',z.uuid().parse(input.id));return {ok:true}
      case 'draft':{
        const p=cleanProject(input.project)
        const ref=input.target?target.parse(input.target):null
        const selection=p.layers.find(l=>l.uid===input.selection)?.uid||p.layers[0].uid
        const time=Math.min(p.timeline.duration,Math.max(0,z.number().parse(input.time??0)))
        const updated=dated()
        run('INSERT OR REPLACE INTO drafts VALUES(?,?,?,?,?,?,?)',z.uuid().parse(input.id),updated,p.name,JSON.stringify(ref),JSON.stringify(p),selection,time)
        return {updated}
      }
      default:throw Error('未知工作台操作')
    }
  }
  function annotate(list){
    const h=new Map(all('SELECT id,kind,thumb IS NOT NULL AS thumb,(SELECT count(*) FROM versions v WHERE c.id=v.id) AS versions FROM covers c').map(row=>[row.id,row]))
    return list.map(r=>({...r,...h.get(r.id),editable:idSchema.safeParse(r.id).success}))
  }
  const thumbnail=id=>read('SELECT thumb FROM covers WHERE id=?',idSchema.parse(id))?.thumb
  return {action,annotate,thumbnail,close:()=>db.close()}
}
