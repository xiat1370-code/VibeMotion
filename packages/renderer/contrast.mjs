// Workbench mats are CSS only. Project alpha and original colors stay intact.
export function previewMat(fields,values={}){
  const colors=Object.entries(fields).filter(([,f])=>f.type==='color').map(([k,f])=>values[k]||f.default)
  if(!colors.length)return '#171621'
  const luma=colors.map(s=>{
    const rgb=parseInt(s.slice(1),16)
    return (rgb>>16)*.213+((rgb>>8)&255)*.715+(rgb&255)*.072
  })
  return Math.max(...luma)<110?'#DFE3EE':'#171621'
}
