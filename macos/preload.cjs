// One fixed command and one native dialog. No filesystem or arbitrary IPC API.
const {contextBridge,ipcRenderer}=require('electron')
const arg=process.argv.find(v=>v.startsWith('--vm-cli='))
contextBridge.exposeInMainWorld('vmDesktop', {
  cli:arg ? decodeURIComponent(arg.slice('--vm-cli='.length)) : 'vibemotion',
  tools:()=>ipcRenderer.send('vm-tools')
})
