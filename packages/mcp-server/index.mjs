#!/usr/bin/env node
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {actions,invoke} from '../core/api.mjs'
import {messageFor} from '../registry/schema.mjs'

const server=new McpServer({name:'vibemotion',version:'3.0.0'})
for(const [name,op] of Object.entries(actions)) {
  const readOnlyHint=['list_presets','search_presets','get_preset','get_render_status','validate_preset','list_renders','get_studio_state'].includes(name)
  server.registerTool(name,{
    description:op.description,inputSchema:op.schema,
    annotations:{readOnlyHint,destructiveHint:name==='cancel_render',openWorldHint:false}
  },async args=>{
    try{
      const data=await invoke(name,args)
      return {content:[{type:'text',text:JSON.stringify(data)}],structuredContent:{result:data}}
    }catch(e){
      return {isError:true,content:[{type:'text',text:JSON.stringify({error:messageFor(e),code:e.code||'INVALID_INPUT'})}]}
    }
  })
}
await server.connect(new StdioServerTransport())

