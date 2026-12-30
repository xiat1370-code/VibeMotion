"""Assemble the desktop edition strictly from published runtimes and source allowlists."""
import json, os, subprocess, re, sys, tempfile
from zipfile import ZipFile
from hashlib import sha256
from pathlib import Path
from compile import build, root, prepare, libraries, loader

previous=root/'windows/runtime-pack.zip'
pin='6c06714def17a741dd21573cb15cdde4b19960986e700fd30a1ff9a56d44a66a'
delivery=root/'delivery/windows'
version='3.0.0-preview.3'
def sha(b):return sha256(b).hexdigest()
def content():
    if sha(previous.read_bytes())!=pin:raise ValueError('Unexpected runtime archive')
    native=build()
    sdk=prepare()
    tool=root/'.cache/beta-toolkit'
    tool.mkdir(exist_ok=True)
    subprocess.run(['node',str(delivery/'bundle.mjs')],cwd=root,check=True)
    items={}
    def add(key, input):
        if key in items or key.startswith('/') or any(s in key.split('/') for s in ('..','.','.cache','local','.env')):raise ValueError(key)
        items[key]=input.read_bytes() if isinstance(input,Path) else input
    with ZipFile(previous) as old:
        for k in old.namelist():
            n=k.split('/',1)[1]
            if n.startswith(('app/runtime/','app/.tools/','app/node_modules/','app/licenses/','app/docs/third-party/','练习素材/')) or n in ('app/vibemotion.cmd','工具/内测自检.cmd','工具/生成 Agent 配置.cmd'):
                data=old.read(k)
                if n=='app/licenses/README.txt':
                    # Keep the component notices, update only the application header.
                    text=data.decode('utf-8-sig')
                    note=text.index('第三方程序、库与字体各自保留原许可')
                    data=('VibeMotion '+version+'  |  Windows x64\r\n\r\n'+text[note:]).encode('utf-8-sig')
                    data+=('\r\n所有人均可免费使用 VibeMotion 和内置原创组件制作自己的网页、视频等作品。旧版组件保留原始版本指纹，其中 LicenseRef-Project 的适用范围以项目的公开使用说明为准。第三方依赖、字体和自行导入的素材遵循各自许可。\r\nhttps://github.com/xiat1370-code/VibeMotion/blob/main/LICENSE\r\n').encode('utf-8')
                add(n,data)
    for n in ['VibeMotion.exe','VibeMotion.exe.config']:add(n,native/n)
    for n in [*libraries,loader]:add('app/runtime/'+Path(n).name,sdk/n)
    for n in ['LICENSE.txt','NOTICE.txt']:add('app/licenses/webview2/'+n,sdk/n)
    for n in ['boot.mjs','check.mjs']:add('app/'+n,delivery/n)
    for folder in ('dist','packages'):
        for p in (root/folder).rglob('*'):
            if not p.is_file():continue
            key=p.relative_to(root).as_posix()
            if p.suffix not in ['.woff2','.css','.svg','.js','.mjs','.json','.png','.html','.md','.txt']: raise ValueError(key)
            add('app/'+key,tool/'mcp.mjs' if key=='packages/mcp-server/index.mjs' else p)
    add('app/package-lock.json',root/'package-lock.json')
    add('使用说明.html',root/'windows/guide.html')
    add('工具/Agent 使用说明.md',root/'docs/AGENT.md')
    assert len({k.lower() for k in items})==len(items)
    index={'product':'VibeMotion','version':version,'platform':'win32-x64',
           'files':[{'file':k,'sha256':sha(v),'size':len(v)} for k,v in sorted(items.items())]}
    add('app/integrity.json',(json.dumps(index,ensure_ascii=False,indent=1)+'\n').encode('utf8'))
    return items

def materialize(items,dest):
    dest=dest.resolve()
    if not dest.is_relative_to(root) or dest==root or dest.exists():raise FileExistsError(dest)
    dest.mkdir(parents=True)
    for k,v in items.items():
        file=dest/k
        file.parent.mkdir(parents=True,exist_ok=True)
        with file.open('xb') as f:f.write(v)
    print(dest, len(items), 'files',flush=True)
if __name__=='__main__':
    items=content()
    materialize(items,Path(tempfile.mkdtemp(dir=root/'.cache',prefix='desktop-'))/'桌面预览')
