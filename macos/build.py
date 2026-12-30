"""Make the two Mac installers on any build host. No Windows runtime is reused.

Do not unpack Electron on exFAT/NTFS. Keep POSIX symlinks and executable bits
in ZIP records until ditto materialises the application on the recipient Mac.
"""
import argparse
import base64
import hashlib
import io
import json
import os
import platform
import plistlib
import re
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache/mac-build'
VERSION = '3.0.0-preview.5.1'
OUT = ROOT / 'release' / VERSION
ELECTRON = '45.8.3'
ELECTRON_SHA = {
    'arm64': '84f1ec67f762bcdefc201c230cbbf289259e9e095ff7327094f6a3c9776a9cb2',
    'x64': 'f95e531c5e2c6ecc4f867b9b8f3e5d636115e4f4cd55b34acc74ff43e6119a5b'
}
BUNDLE = 'org.vibemotion.studio'
APP = 'VibeMotion.app/Contents/'
DATA = APP + 'Resources/app/'
MINIMUM = 13
STAMP = (2026, 12, 30, 0, 0, 0)

def require(cond, msg):
    if not cond:
        raise ValueError(msg)

def sha(file, algorithm='sha256'):
    with file.open('rb') as stream:
        return hashlib.file_digest(stream, algorithm).hexdigest()

def fetch(url, name, expected, algorithm='sha256'):
    file = CACHE / name
    if not file.exists():
        exe = '/usr/bin/curl' if sys.platform == 'darwin' else ('curl.exe' if os.name == 'nt' else 'curl')
        with tempfile.TemporaryDirectory(dir=CACHE) as folder:
            temp = Path(folder) / name
            subprocess.run([exe, '--fail', '--show-error', '--location', '--silent', '--retry', '3',
                            '--proto', '=https', '--proto-redir', '=https', '--connect-timeout', '30',
                            '--max-time', '900', '-o', str(temp), url], check=True)
            require(sha(temp, algorithm) == expected, '下载校验失败 '+name)
            temp.rename(file)
    require(file.is_file() and not file.is_symlink() and sha(file, algorithm) == expected, '缓存校验失败 '+str(file))
    return file

def electron_zip(arch):
    name = f'electron-v{ELECTRON}-darwin-{arch}.zip'
    return fetch(f'https://github.com/electron/electron/releases/download/v{ELECTRON}/'+name, name, ELECTRON_SHA[arch])

def checked_key(key):
    require(key and '\\' not in key and ':' not in key and '\0' not in key, key)
    require(not {'','..','.','.tools','.cache','.git','.env','local','reports','__pycache__'}.intersection(key.split('/')), key)
    return key

def write(z, key, data, mode=0o100644, packed=False):
    checked_key(key)
    info = ZipInfo(key, STAMP)
    info.create_system = 3
    info.external_attr = mode << 16
    z.writestr(info, data, compress_type=ZIP_STORED if packed else ZIP_DEFLATED, compresslevel=None if packed else 6)

def get_text(file):
    return (ROOT/file).read_text(encoding='utf-8-sig')

def read_source(file):
    p = ROOT/file
    require(p.resolve() == p and p.is_relative_to(ROOT) and p.is_file() and p.stat().st_nlink == 1, file)
    return p.read_bytes()

def native_modules(arch):
    # Only the two native production dependencies differ from the build host.
    # The lockfile binds each tarball, including when reusing npm's local cache.
    lock = json.loads(get_text('package-lock.json'))['packages']
    for pkg in ['@esbuild/darwin-'+arch, '@rolldown/binding-darwin-'+arch]:
        key = 'node_modules/'+pkg
        item = lock[key]
        url = item['resolved']
        require(url.startswith('https://registry.npmjs.org/'+pkg+'/-/') and item['os']==['darwin'] and item['cpu']==[arch], key)
        alg, digest = item['integrity'].split('-', 1)
        require(alg=='sha512', key)
        h = base64.b64decode(digest,validate=True).hex()
        cached = ROOT/'.cache/npm/_cacache/content-v2/sha512'/h[:2]/h[2:4]/h[4:]
        tar = cached if cached.is_file() and sha(cached,alg)==h else fetch(url,url.split('/')[-1],h,alg)
        with tarfile.open(tar,'r:gz') as tg:
            for m in tg:
                if m.isdir():
                    continue
                require(m.isfile() and m.name.startswith('package/') and m.size < 64*1024**2, m.name)
                relative = checked_key(m.name[len('package/'):])
                require(relative in ('bin/esbuild','LICENSE','THIRD-PARTY-LICENSE','README.md','package.json',
                                    f'rolldown-binding.darwin-{arch}.node'), relative)
                yield key+'/'+relative, tg.extractfile(m).read()

def common_files():
    subprocess.run(['node','delivery/windows/bundle.mjs','--mac'], cwd=ROOT, check=True)
    files = {}
    def add(name, content=None):
        checked_key(name)
        require(name not in files, '重复文件 '+name)
        files[name] = content if content is not None else read_source(name)
    for folder in ['packages','dist','docs/third-party']:
        for p in sorted((ROOT/folder).rglob('*')):
            if not p.is_file() or p.name=='.DS_Store' or p.name.startswith('._'):
                continue
            key = p.relative_to(ROOT).as_posix()
            require(p.suffix in {'.mjs','.js','.css','.woff2','.md','.txt','.json','.html','.png','.svg'}, key)
            add(key, (CACHE/'mcp.mjs').read_bytes() if key=='packages/mcp-server/index.mjs' else None)
    for name in ('LICENSE','package-lock.json','macos/vibemotion','macos/main.cjs','macos/preload.cjs','macos/service.mjs',
                 'macos/check.mjs','macos/tools.mjs','macos/downloads.mjs','scripts/doctor.mjs','docs/AGENT.md'):
        add(name)
    require('dist/index.html' in files, '请先运行 npm run build')
    add('package.json',json.dumps(dict(name='vibemotion',productName='VibeMotion',version=VERSION,license='SEE LICENSE IN LICENSE',
                                      main='macos/main.cjs', type='module', private=True)).encode())
    add('licenses/dependencies.json',(CACHE/'licenses.json').read_bytes())
    standalone = {'ipaddr.js','pngjs','rolldown','@rolldown/pluginutils','@oxc-project/types','esbuild',
                  'three','playwright-core','zod','@fontsource-variable/space-grotesk'}
    for dep in json.loads(files['licenses/dependencies.json']):
        pkg = dep['name']
        base = ROOT/'node_modules'/pkg
        # Both the SDK bundled into MCP and the prebuilt React interface need notices.
        for n in dep['notices']:
            item = base/n
            if item.is_file():
                add('licenses/'+pkg+'/'+n, read_source(item))
        if pkg not in standalone:
            continue
        standalone.remove(pkg)
        for p in sorted(base.rglob('*')) if pkg!='three' else [
            base/'LICENSE',base/'package.json',base/'build/three.module.js',base/'build/three.core.js',
            base/'build/three.cjs',base/'examples/jsm/geometries/RoundedBoxGeometry.js']:
            if not p.is_file() or p.name=='.DS_Store' or p.name.startswith('._'):
                continue
            rel = p.relative_to(base).as_posix()
            if rel.startswith(('bin/','src/','types/','scss/')) or rel.endswith(('.ts','.map','.tsbuildinfo','.cts','.mts')):
                continue
            if pkg=='esbuild' and rel=='install.js':
                continue
            require(p.suffix.lower() not in {'.exe','.dll','.node','.dylib','.so','.cmd','.ps1','.bat'}, p)
            add(p.relative_to(ROOT).as_posix())
    require(not standalone, '缺少依赖 '+str(standalone))
    return files

def app_plist(data, name):
    plist = plistlib.loads(data)
    helper = name!='VibeMotion'
    suffix = name.removeprefix('VibeMotion Helper').strip(' ()')
    ident = BUNDLE+'.helper'+('.'+suffix if suffix else '') if helper else BUNDLE
    plist.update(CFBundleName=name,CFBundleDisplayName=name,CFBundleExecutable=name,CFBundleIdentifier=ident,
                 CFBundleShortVersionString=VERSION.split('-')[0],CFBundleVersion='3.0.0.6')
    if not helper:
        require(plist['LSMinimumSystemVersion'].split('.')[0]==str(MINIMUM),'请核对最低系统版本')
        plist.update(CFBundleIconFile='AppIcon.icns', LSApplicationCategoryType='public.app-category.graphics-design')
        plist.pop('ElectronAsarIntegrity',None)
        # VM uses the loopback service only. No camera, microphone or Bluetooth APIs.
        for k in list(plist):
            if k.endswith('UsageDescription'):
                del plist[k]
        plist['NSAppTransportSecurity']={'NSAllowsLocalNetworking':True}
    return plistlib.dumps(plist)

def copy_shell(archive, out):
    with ZipFile(archive) as shell:
        require(shell.read('version').decode().strip().lstrip('v')==ELECTRON,'Electron 版本不符')
        for member in shell.infolist():
            if member.is_dir():
                continue
            name=member.filename
            if name in ('LICENSE','LICENSES.chromium.html','version'):
                write(out,DATA+'licenses/electron/'+name,shell.read(member))
                continue
            require(name.startswith('Electron.app/Contents/'), name)
            relative=name.removeprefix('Electron.app/Contents/')
            if relative in ('Resources/default_app.asar','Resources/electron.icns'):
                continue
            data=shell.read(member)
            mode=member.external_attr>>16
            require(stat.S_ISLNK(mode) or stat.S_ISREG(mode),name)
            if relative=='Info.plist':
                data=app_plist(data,'VibeMotion')
            elif relative=='MacOS/Electron':
                relative='MacOS/VibeMotion'
            elif relative.startswith('Frameworks/Electron Helper'):
                relative=relative.replace('Electron Helper','VibeMotion Helper')
                if relative.endswith('/Contents/Info.plist'):
                    data=app_plist(data,relative.split('/')[1].removesuffix('.app'))
            write(out,APP+relative,data,mode)
    write(out,APP+'Resources/AppIcon.icns',read_source('macos/AppIcon.icns'))

def installer_name(arch):
    return f'VibeMotion-{VERSION}-macOS-{arch}'

def payload_for(arch,files,target):
    with ZipFile(target,'w') as out:
        copy_shell(electron_zip(arch),out)
        for key,content in sorted(files.items()):
            write(out,DATA+key,content,0o100755 if key=='macos/vibemotion' else 0o100644)
        for key,content in native_modules(arch):
            write(out,DATA+key,content,0o100755 if key.endswith(('/esbuild','.node')) else 0o100644)

def deliver(src, output):
    dst=output/src.name
    if dst.exists():
        require(sha(src)==sha(dst), '同名成品已存在且内容不同，请换版本号或选择 --out '+str(output))
    else:
        src.rename(dst)
    digest=sha(dst)
    side=dst.with_name(dst.name+'.sha256')
    data=(digest+'  '+dst.name+'\n').encode('ascii')
    if side.exists():
        require(side.read_bytes()==data, '已存在不同的校验文件 '+str(side))
    else:
        side.write_bytes(data)
    print(dst, dst.stat().st_size, digest,flush=True)
    return dst

def make_package(arch,files,output,app=False,dmg=False):
    from verify import inspect_archive, smoke
    name=installer_name(arch)
    with tempfile.TemporaryDirectory(dir=CACHE,prefix='build-'+arch+'-') as temp:
        tmp=Path(temp)
        stage=tmp/name
        stage.mkdir()
        payload=stage/'payload.zip'
        payload_for(arch,files,payload)
        script=get_text('macos/Install.command').replace('@ARCH@',arch).replace('@VERSION@',VERSION)
        script=script.replace('@MIN_MACOS@',str(MINIMUM)).replace('@PAYLOAD_SHA256@',sha(payload))
        installer=stage/'Install.command'
        installer.write_bytes(script.encode())
        installer.chmod(0o755)
        readme=get_text('macos/First-run.txt').replace('@ARCH@',arch).replace('@VERSION@',VERSION)
        (stage/'README.txt').write_bytes(readme.encode()+b'\n'+read_source('LICENSE'))
        result=tmp/(name+'.zip')
        with ZipFile(result,'w') as out:
            for p in sorted(stage.iterdir()):
                write(out,name+'/'+p.name,p.read_bytes(),0o100755 if p==installer else 0o100644,p==payload)
        print('Checking archive…',arch,flush=True)
        inspect_archive(result,arch)
        deliver(result,output)
        if app or dmg:
            destination=tmp/'image'
            www=destination/'VibeMotion.app'
            subprocess.run(['/bin/bash',str(installer),'--stage',str(destination)],check=True)
            smoke(www,tmp/'mac smoke',arch)
            if app:
                target=output/name
                require(not target.exists(),str(target)+' 已存在')
                destination.rename(target)
                print(target/'VibeMotion.app',flush=True)
            else:
                (destination/'Applications').symlink_to('/Applications',target_is_directory=True)
                image=tmp/(name+'.dmg')
                subprocess.run(['/usr/bin/hdiutil','create','-volname','VibeMotion','-fs','HFS+',
                                '-srcfolder',str(destination),'-format','UDZO',str(image)],check=True)
                subprocess.run(['/usr/bin/hdiutil','verify',str(image)],check=True)
                deliver(image,output)

def current_arch():
    return 'arm64' if platform.machine().lower() in ('arm64','aarch64') else 'x64'

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--arch', choices=['arm64','x64','all'],default=current_arch() if sys.platform=='darwin' else 'all')
    parser.add_argument('--out',type=Path,default=OUT)
    flags=parser.add_mutually_exclusive_group()
    flags.add_argument('--app',action='store_true')
    flags.add_argument('--dmg',action='store_true')
    args=parser.parse_args()
    if args.app or args.dmg:
        require(sys.platform=='darwin' and args.arch==current_arch(),'需要同架构的 Mac 来组装和运行 .app 或 DMG')
    dest=args.out.resolve()
    require(dest.is_relative_to(ROOT) and dest!=ROOT and CACHE.resolve()==CACHE,'请在工程的独立目录输出')
    dest.mkdir(exist_ok=True,parents=True)
    CACHE.mkdir(exist_ok=True,parents=True)
    files=common_files()
    for arch in (ELECTRON_SHA.keys() if args.arch=='all' else [args.arch]):
        make_package(arch,files,dest,args.app,args.dmg)

if __name__=='__main__':
    main()
