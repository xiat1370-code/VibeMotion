"""Build a clean local Windows release and verify all copies before distributing."""
import sys, os, io, hashlib, struct, json, tempfile, subprocess, shutil
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from pathlib import Path
from stage import root, content, materialize, version, sha
from compile import compile_cs

stamp='VibeMotion-'+version+'-Windows-x64'
portable=stamp+'-Portable.zip'
setup=stamp+'-Setup.exe'
source='VibeMotion-'+version+'-Source.zip'
release=root/'release'/version

def archive(items, prefix='VibeMotion'):
    out=io.BytesIO()
    with ZipFile(out,'w') as z:
        for name,data in sorted(items.items()):
            rel=(prefix+'/' if prefix else '')+name
            if rel.startswith('/') or '\\' in rel or any(n in ('..','.') for n in rel.split('/')):raise ValueError(rel)
            info=ZipInfo(rel,(2026,12,28,12,0,0))
            info.create_system=0
            info.external_attr=32
            info.extra=struct.pack('<HHBIII',0x5455,13,7,1798430400,1798430400,1798430400)
            z.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=6)
    return out.getvalue()

def checkFiles(items):
    assert all('/local/' not in k and '/.cache/' not in k and '/.git/' not in k and '.env' not in k for k in items)
    index=json.loads(items['app/integrity.json'])['files']
    assert len(index)==len(items)-1
    assert all(sha(items[r['file']])==r['sha256'] and len(items[r['file']])==r['size'] for r in index)
    assert all(n in items for n in ['VibeMotion.exe','app/runtime/node.exe','app/.tools/ffmpeg.exe','app/.tools/ffprobe.exe',
      'app/packages/core/live.mjs','app/packages/renderer/contrast.mjs','app/runtime/WebView2Loader.dll','app/runtime/Microsoft.Web.WebView2.Core.dll'])
    for name,b in items.items():
        if 'node_modules/' in name or 'app/licenses/' in name:continue
        if name.endswith(('.txt','.js','.mjs','.json','.html','.md','.css','.cmd')):
            text=b.decode('utf-8-sig',errors='ignore')
            if any(s.lower() in text.lower() for s in [str(root),str(root.parent),str(Path.home()),Path.home().as_posix(),root.parent.as_posix()]):
                raise ValueError('Private path in '+name)
    print('Content audited',len(index),'entries,',sum(map(len,items.values())),'bytes',flush=True)

def build_exe(dest,items):
    tmp=Path(tempfile.mkdtemp(dir=root/'.cache',prefix='package-'))
    assert dest.is_relative_to(root) and not (dest/setup).exists() and not (dest/portable).exists()
    payload=dest/portable
    payload.write_bytes(archive(items))
    check=sha(payload.read_bytes())
    print('Portable SHA-256',check,flush=True)
    with ZipFile(payload) as z:
        assert z.testzip() is None and all(z.read('VibeMotion/'+n)==b for n,b in items.items())
    (tmp/'package.sha256').write_text(check,encoding='ascii')
    inv=tmp/'installed.txt'
    inv.write_text(''.join(sha(b)+' '+n+'\n' for n,b in sorted(items.items())),encoding='utf8',newline='\n')
    def resource(p,k):return '/resource:'+str(p)+','+k
    compile_cs(tmp/'remove.exe',['Remove.cs','PackageIO.cs'],['Microsoft.CSharp.dll'],[resource(inv,'installed.txt')])
    compile_cs(dest/setup,['Install.cs','PackageIO.cs'],['Microsoft.CSharp.dll','System.IO.Compression.dll'],[
      resource(tmp/'remove.exe','remove.exe'),resource(tmp/'package.sha256','package.sha256'),resource(payload,'payload.zip')])
    print('Setup SHA-256',sha((dest/setup).read_bytes()),flush=True)
def build_release(preview):
    target=Path(tempfile.mkdtemp(dir=root/'.cache',prefix='installer-qa-')) if preview else release
    if not preview:target.mkdir(parents=True,exist_ok=False)
    print('Destination',target,flush=True)
    subprocess.run(['npm.cmd','run','build'],cwd=root,check=True)
    items=content()
    checkFiles(items)
    build_exe(target,items)
    if not preview:
        materialize(items,root/'VibeMotion')
    return target

if __name__=='__main__':
    if not __debug__:raise RuntimeError('Run checks with Python assertions enabled')
    if '--final' in sys.argv:raise ValueError('Use windows/publish.py after package acceptance')
    (root/'.cache').mkdir(exist_ok=True)
    path=build_release('--final' not in sys.argv)
    print('Release',path,flush=True)
