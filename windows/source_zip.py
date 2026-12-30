"""Create an optional source archive from an explicit allowlist, never from an app installation."""
import os, sys, json, re, io
from pathlib import Path
from zipfile import ZipFile
root=Path(__file__).resolve().parents[1]
def files(public=False):
    if not public:
        from stage import previous, pin, sha
        if sha(previous.read_bytes())!=pin:raise ValueError('Unexpected runtime base')
    paths=['LICENSE','package.json','package-lock.json','tsconfig.json','vite.config.ts','.gitignore','.npmrc','vibemotion.cmd',
       'README.md','PROJECT_STATE.md','TEST_REPORT.md','docs/ALPHA.md','docs/PROTOCOL.md','docs/AGENT.md','docs/CATALOG.md','windows/先读我.txt',
       'delivery/windows/boot.mjs','delivery/windows/check.mjs','delivery/windows/bundle.mjs',
       'samples/V2/Prism/Prism.json','samples/V2/Prism/VibeMotion-Prism-library.json']
    paths+=['.gitattributes','docs/LICENSES.md','docs/MAC-TEST.md','docs/PUBLISH.md',
        'scripts/public_source.py','macos/AppIcon.icns','macos/Install.command','macos/vibemotion',
        'macos/First-run.txt','macos/README.md','.github/workflows/macos.yml']
    for script in ('arrivals-preview','catalog','doctor','pin','start','check-packages','units','platform','notices'):
        paths.append('scripts/'+script+'.mjs')
    used=['agents','boundaries','catalog-review','faults','fixtures','interactions','isolated','lifecycle','media','parameters','performance','queue','restart','studio',
      'v2-browser','v2-editor','v2-formats','v2-import-ui','v2-migrate','v2-network','v2-new','v2-picker','v2-text']
    for test in used:paths.append('tests/'+test+'.mjs')
    for folder in ('packages','apps/studio','docs/third-party','samples/Try-Import','examples/fx.orbit-dot'):
        for p in (root/folder).rglob('*'):
            if p.is_file() and p.name!='.DS_Store' and not p.name.startswith('._'):
                if p.suffix not in ['.png','.ico','.svg','.woff2','.css','.html','.js','.mjs','.ts','.tsx','.md','.txt','.json','.zip']:raise ValueError(p)
                paths.append(p.relative_to(root).as_posix())
    for pattern in ['windows/*.py','windows/*.cs','windows/*.mjs','windows/guide.html','windows/README.md',
                    'windows/app.ico','windows/app.manifest','windows/VibeMotion.exe.config',
                    'macos/*.cjs','macos/*.mjs','macos/*.py',
                    'tests/*.test.mjs','tests/v3-*.mjs','tests/v3-*.py']:
        for p in root.glob(pattern):
            if not p.name.startswith('._'):paths.append(p.relative_to(root).as_posix())
    if not public:paths.append('windows/runtime-pack.zip')
    if len(paths)!=len(set(p.lower() for p in paths)):raise ValueError('Duplicate names')
    items={}
    for k in paths:
        p=root/k
        if not p.is_file() or p.resolve()!=p or not p.is_relative_to(root) or p.stat().st_nlink!=1:raise ValueError(k)
        if {'.cache','local','.tools','reports','.git','.env','node_modules','__pycache__'}.intersection(Path(k).parts):raise ValueError(k)
        b=p.read_bytes()
        if p.suffix not in ('.png','.ico','.icns','.woff2','.zip'):
            text=b.decode('utf-8-sig').lower().replace('\\','/')
            if any(str(s.as_posix()).lower() in text for s in (root,root.parent,Path.home()) if s!=Path(s.anchor) and len(str(s))>4):raise ValueError('Private path in '+k)
            if re.search(r'(?im)github_pat_[a-z0-9_]{24,}|^\s*-----BEGIN [a-z ]*PRIVATE KEY-----',text):raise ValueError('Review '+k)
        items[k]=b
    return items
def make_source():
    from release import version, archive, sha
    items=files()
    prefix='VibeMotion-'+version+'-Source'
    b=archive(items,prefix)
    with ZipFile(io.BytesIO(b)) as z:
        assert z.testzip() is None and len(z.namelist())==len(items)
        assert all(z.read(prefix+'/'+k)==v for k,v in items.items())
    print('Source files',len(items),'bytes',len(b),'SHA-256',sha(b),flush=True)
    return b
if __name__=='__main__':
    assert __debug__
    print('Source list:',len(files()))
