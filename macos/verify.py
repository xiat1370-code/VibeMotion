"""Verify distribution bytes on any OS and exercise the installed window on macOS."""
import argparse
import errno
import hashlib
import io
import json
import os
import sys
import plistlib
import posixpath
import re
import stat
import struct
import subprocess
import tempfile
import time
from pathlib import Path
from zipfile import ZipFile
from build import (APP, DATA, CACHE, OUT, BUNDLE, ELECTRON, MINIMUM, checked_key, current_arch, installer_name,
                   require, sha)

def executable(z,name):
    i=z.getinfo(name)
    return i.create_system==3 and stat.S_ISREG(i.external_attr>>16) and bool(i.external_attr>>16 & 0o111)

def check_macho(z,name,arch):
    with z.open(name) as stream:
        header=stream.read(32)
        magic,cpu=struct.unpack_from('<II',header)
        require(magic==0xfeedfacf and cpu=={'arm64':0x0100000c,'x64':0x01000007}[arch],'架构不符 '+name)
        commands=stream.read(struct.unpack_from('<I',header,20)[0])
        i=0
        while i<len(commands):
            command,size=struct.unpack_from('<II',commands,i)
            require(8<=size<=len(commands)-i,name)
            if command in (0x32,0x24):
                offset=12 if command==0x32 else 8
                minimum=struct.unpack_from('<I',commands,i+offset)[0]
                require(minimum<=MINIMUM<<16,f'{name} requires macOS {minimum>>16}.{(minimum>>8)&255}')
            i+=size

def inspect_app(z,arch):
    paths=set(z.namelist())
    require(len(z.infolist())==len({p.casefold() for p in paths}),'路径重复或大小写冲突')
    links={}
    executables=[]
    for i in z.infolist():
        key=checked_key(i.filename)
        require(key.startswith(APP) and i.create_system==3, key)
        require(not key.lower().endswith(('.exe','.dll','.cmd','.bat','.ps1','.p12','.pem','.env','.sqlite','.key')),key)
        mode=i.external_attr>>16
        if stat.S_ISLNK(mode):
            dest=z.read(i).decode()
            target=posixpath.normpath(posixpath.join(posixpath.dirname(key),dest))
            require(key.startswith(APP+'Frameworks/') and target.startswith(APP+'Frameworks/'),key)
            links[key]=target
        else:
            require(stat.S_ISREG(mode),key)
            if (mode&0o111 or key.endswith(('.node','.dylib'))) and key!=DATA+'macos/vibemotion':
                executables.append(key)
                check_macho(z,key,arch)
    for entry,target in links.items():
        for _ in range(10):
            link=next((p for p in links if target==p or target.startswith(p+'/')),None)
            if not link:
                break
            target=links[link]+target[len(link):]
        else:
            raise ValueError('循环链接 '+entry)
        require(target in paths or any(p.startswith(target+'/') for p in paths),entry)
    require(len(links)>=14,'缺少框架符号链接')
    for k in [p for p in paths if p.endswith('.app/Contents/Info.plist')]:
        info=plistlib.loads(z.read(k))
        exe=info['CFBundleExecutable']
        require(exe.startswith('VibeMotion') and executable(z,posixpath.dirname(k)+'/MacOS/'+exe),k)
        require(info['CFBundleIdentifier'].startswith(BUNDLE),k)
    info=plistlib.loads(z.read(APP+'Info.plist'))
    require(info['CFBundleIdentifier']==BUNDLE and info['LSMinimumSystemVersion']==str(MINIMUM)+'.0','Info.plist')
    require('ElectronAsarIntegrity' not in info and APP+'Resources/default_app.asar' not in paths,'默认应用尚未移除')
    require(z.read(APP+'Resources/'+info['CFBundleIconFile'])[:4]==b'icns','缺少图标')
    require(executable(z,DATA+'macos/vibemotion'),'CLI 权限')
    for k in ['node_modules/@esbuild/darwin-'+arch+'/bin/esbuild',
              f'node_modules/@rolldown/binding-darwin-{arch}/rolldown-binding.darwin-{arch}.node']:
        require(DATA+k in executables,k)
    for k in ['macos/main.cjs','macos/preload.cjs','macos/check.mjs','macos/service.mjs','macos/tools.mjs',
              'macos/downloads.mjs','scripts/doctor.mjs','packages/mcp-server/index.mjs','packages/cli/index.mjs',
              'packages/server/index.mjs','node_modules/playwright-core/index.mjs','node_modules/esbuild/lib/main.js',
              'node_modules/three/build/three.module.js','node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js',
              'node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2',
              'licenses/electron/LICENSE','licenses/electron/LICENSES.chromium.html','licenses/dependencies.json']:
        require(z.getinfo(DATA+k).file_size>0,k)
    require(z.read(DATA+'licenses/electron/version').decode().strip().lstrip('v')==ELECTRON,'运行时版本')
    html=z.read(DATA+'dist/index.html').decode()
    for asset in re.findall(r'["\']/(assets/[^"\']+)["\']',html):
        require(DATA+'dist/'+asset in paths,asset)
    license_text=z.read(DATA+'LICENSE')
    require(license_text.startswith('VibeMotion 个人及商业项目免费使用许可'.encode()) and license_text==z.read(DATA+'packages/exporter/LICENSE.txt'),'应用或源码导出许可缺失')
    chosen=json.loads(z.read(DATA+'packages/registry/builtin.json'))
    for entry in chosen:
        folder=DATA+entry['dir']+'/'
        files={n[len(folder):]:z.read(n).decode() for n in sorted(paths) if n.startswith(folder)}
        require(len(files)==6,entry['key'])
        if json.loads(files['manifest.json'])['license']=='LicenseRef-VibeMotion-Free-Use-1.0':
            require(files['LICENSE.txt'].encode()==license_text,'内置 项目许可不符 '+entry['key'])
        payload=json.dumps(files,separators=(',',':'),ensure_ascii=False).encode()
        require(hashlib.sha256(payload).hexdigest()==entry['sha256'],'组件指纹不一致 '+entry['key'])
        require(DATA+'packages/thumbnails/'+entry['sha256']+'.png' in paths,entry['key'])
    current=len({a['key'].split('@')[0] for a in chosen})
    require(current>=42 and len(chosen)>=96,'缺少组件')
    return dict(arch=arch,components=current,versions=len(chosen),symlinks=len(links),machO=len(executables),files=len(paths))

def inspect_archive(file,arch):
    prefix=installer_name(arch)+'/'
    with ZipFile(file) as z:
        require(sorted(z.namelist())==[prefix+n for n in ('Install.command','README.txt','payload.zip')],'安装 ZIP 内容不符')
        require(executable(z,prefix+'Install.command'),'安装脚本缺少执行位')
        script=z.read(prefix+'Install.command').decode()
        require(script.startswith('#!/bin/bash\n') and '\r' not in script and f'arch="{arch}"' in script,'脚本格式或架构')
        if sys.platform=='darwin':
            subprocess.run(['/bin/bash','-n'],input=script,text=True,check=True)
        payload=z.read(prefix+'payload.zip')
        require('sha="'+hashlib.sha256(payload).hexdigest()+'"' in script,'内包摘要不符')
    with ZipFile(io.BytesIO(payload)) as z:
        require(z.testzip() is None,'ZIP 损坏')
        result=inspect_app(z,arch)
        print(json.dumps(result,ensure_ascii=False),flush=True)
        return result

def smoke(app,store,arch):
    subprocess.run(['/usr/bin/codesign','--verify','--deep','--strict',str(app)],check=True)
    exe=app/'Contents/MacOS/VibeMotion'
    env={**os.environ,'VM_SMOKE_ROOT':str(store)}
    for k in ['NODE_OPTIONS','NODE_PATH','ELECTRON_RUN_AS_NODE','VM_DATA_ROOT']:
        env.pop(k,None)
    subprocess.run([str(exe),'--vm-smoke'],check=True,timeout=180,env=env)
    result=json.loads((store/'desktop-smoke.json').read_text(encoding='utf-8'))
    require(result['platform']=='darwin' and result['arch']==arch and result['canvas'] and result['bridge'] and
            result['mounted'] and not result['node'] and result['count']>=42,result)
    require(not any((app/'Contents/Resources/app'/k).exists() for k in ['local','.tools','.cache']),'程序目录写入了用户数据')
    print('Mac window',result,flush=True)

def detach_volume(volume):
    # The last renderer or Spotlight may briefly hold the read-only disk.
    # Never force-eject it, and propagate both unexpected and persistent errors.
    command=['/usr/bin/hdiutil','detach',str(volume)]
    for delay in (1,2,4,8,15):
        try:
            subprocess.run(command,check=True,timeout=60)
            return
        except subprocess.CalledProcessError as exc:
            if exc.returncode!=errno.EBUSY:
                raise
            print(f'DMG is still busy. Retrying detach in {delay}s.',flush=True)
            time.sleep(delay)
    subprocess.run(command,check=True,timeout=60)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--arch',choices=['arm64','x64','all'],default=current_arch() if sys.platform=='darwin' else 'all')
    parser.add_argument('--out',type=Path,default=OUT)
    target=parser.add_mutually_exclusive_group()
    target.add_argument('--app',type=Path)
    target.add_argument('--dmg',type=Path)
    parser.add_argument('--media',action='store_true',help='Also run the CLI, MCP, picker and three media formats')
    args=parser.parse_args()
    if args.app or args.dmg:
        require(sys.platform=='darwin','需要 macOS 实机')
        CACHE.mkdir(exist_ok=True,parents=True)
        # Never recursively clean a directory containing a mounted disk.
        with tempfile.TemporaryDirectory(dir=CACHE) as temp:
            volume=None
            if args.dmg:
                volume=Path(tempfile.mkdtemp(prefix='VM verify ',dir=CACHE))
                subprocess.run(['/usr/bin/hdiutil','attach','-nobrowse','-readonly','-mountpoint',
                                str(volume),str(args.dmg.resolve())],check=True)
            try:
                app=volume/'VibeMotion.app' if volume else args.app.resolve()
                smoke(app,Path(temp)/'mac smoke',current_arch())
                if args.media:
                    subprocess.run(['node',str(Path(__file__).with_name('test-client.mjs')),str(app)],check=True,timeout=900)
            finally:
                if volume:
                    detach_volume(volume)
                    if volume.exists():
                        volume.rmdir()
        return
    require(not args.media,'--media 请和 --app 或 --dmg 一起使用')
    for arch in (['arm64','x64'] if args.arch=='all' else [args.arch]):
        file=args.out/(installer_name(arch)+'.zip')
        require(file.with_name(file.name+'.sha256').read_text().strip()==sha(file)+'  '+file.name,'外包校验失败')
        inspect_archive(file,arch)

if __name__=='__main__':
    main()
