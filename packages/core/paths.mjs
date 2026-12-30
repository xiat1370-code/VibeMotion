import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'

export const root = fs.realpathSync(fileURLToPath(new URL('../../', import.meta.url)))
// The installed macOS app is read-only. Only these trees belong to the user.
// CLI, MCP, the service and detached render workers inherit the same store.
function storeRoot(directory) {
  if (!directory) return root
  check(path.isAbsolute(directory), 'VM_DATA_ROOT 需要绝对路径')
  check(!inside(root,directory) && !inside(directory,root), '独立数据目录与应用目录不能互相包含', 'UNSAFE_PATH')
  fs.mkdirSync(directory, {recursive:true, mode:0o700})
  check(fs.lstatSync(directory).isDirectory(), '数据目录不能是符号链接', 'UNSAFE_PATH')
  const real = fs.realpathSync(directory)
  check(!inside(real,root) && !inside(root,real), '独立数据目录与应用目录不能互相包含', 'UNSAFE_PATH')
  return real
}
export const dataRoot = storeRoot(process.env.VM_DATA_ROOT)
const userTree = name => /^(?:local|\.cache|\.tools|reports)(?:[\\/]|$)/.test(name)
export const at = (...parts) => path.join(userTree(parts[0]) ? dataRoot : root, ...parts)
export const resolveInput = input => path.isAbsolute(input) ? path.normalize(input) : at(path.normalize(input))
export const json = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
export const pretty = data => JSON.stringify(data, null, 2) + '\n'
export const digest = data => createHash('sha256').update(data).digest('hex')
export const uid = () => randomUUID()
export function check(condition, message, code = 'INVALID_INPUT') {
  if (!condition) throw Object.assign(new Error(message), { code })
}
export function inside(base, file) {
  const rel = path.relative(base, file)
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)
}
export function segment(name) {
  check(typeof name === 'string' && /^[\p{L}\p{N}_][\p{L}\p{N}._ @+-]{0,114}$/u.test(name)
    && !/[. ]$/.test(name) && !/^(?:aux|prn|con|nul|lpt[1-9]|com[1-9])(?:\.|$)/i.test(name),
    '文件名无效。仅接受文字、数字、空格和 ._-@+')
  return name
}
// Reject symlinks, junctions, ADS and traversal at every existing boundary.
export function safe(base, input) {
  check(typeof input === 'string' && !input.includes('\0') && !input.split(/[\\/]/).includes('..'), '拒绝越界路径', 'UNSAFE_PATH')
  const target = resolveInput(input)
  const boundary = inside(dataRoot, base) ? dataRoot : root
  check(inside(boundary, base) && inside(base, target), '路径必须在 ' + base + ' 下', 'UNSAFE_PATH')
  let cursor = boundary
  for (const piece of path.relative(boundary, target).split(path.sep).filter(Boolean)) {
    if (piece !== '.cache' && piece !== '.tools') segment(piece)
    cursor = path.join(cursor, piece)
    const stat = fs.lstatSync(cursor, { throwIfNoEntry: false })
    if (stat) {
      // The native call resolves this exact boundary in one operation on Win32.
      // Check every segment even for deeply nested folders on removable media.
      check(!stat.isSymbolicLink() && inside(boundary, fs.realpathSync.native(cursor)), '不允许符号链接或目录联接', 'UNSAFE_PATH')
      check(!stat.isFile() || stat.nlink===1,'不允许硬链接文件','UNSAFE_PATH')
    }
  }
  return target
}
export function ensure(dir) {
  safe(dataRoot, dir)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}
export const exportsRoot = at('local', 'exports')
export function outputDir(name) {
  ensure(exportsRoot)
  const candidate = name && !name.includes('/') && !name.includes('\\') ? path.join(exportsRoot, segment(name)) : name
  const output = safe(exportsRoot, candidate)
  check(output !== exportsRoot && !fs.existsSync(output), '目标目录已存在，请用新的目录名', 'NO_OVERWRITE')
  return output
}
export function newFile(file, data) {
  safe(dataRoot, file)
  fs.writeFileSync(file, data, { flag:'wx' })
}
export function initPaths() {
  for (const folder of ['.cache/temp','.cache/jobs','.cache/preview','local/projects','local/registry','local/inbox','local/exports','local/jobs']) ensure(at(folder))
  process.env.TMP = process.env.TEMP = process.env.TMPDIR = at('.cache', 'temp')
}
initPaths()

