"""Export a reviewable GitHub source tree. Never recurse over an installation."""
import argparse
import hashlib
import io
import re
import stat
import sys
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'windows'))
sys.path.insert(0,str(ROOT/'macos'))
from source_zip import files
from build import STAMP, OUT, VERSION, require

EXE={'macos/Install.command','macos/vibemotion','packages/cli/index.mjs','packages/mcp-server/index.mjs'}
name='VibeMotion-'+VERSION+'-GitHub-Source'

def audit(items):
    banned={'.cache','.tools','.git','.env','node_modules','local','promo','release','reports','VibeMotion','dist','__pycache__'}
    secrets=re.compile(rb'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|github_pat_[a-zA-Z0-9_]{24,}|gh[pousr]_[a-zA-Z0-9]{32,}|_authToken\s*=\s*\S+|sk-[A-Za-z0-9_-]{32,}')
    for path,blob in items.items():
        file=Path(path)
        require(not banned.intersection(file.parts),path)
        require(len(blob)<10*1024**2 and file.suffix.lower() not in {'.exe','.dmg','.p12','.p8','.pem','.env','.key','.sqlite','.mov','.mp4'},path)
        if file.suffix=='.zip':
            require(path=='samples/Try-Import/Three-Dots.zip',path)
            with ZipFile(io.BytesIO(blob)) as example:
                require({Path(k).name for k in example.namelist()}=={'LICENSE.txt','Three-Dots.svg'},path)
                for entry in example.namelist():
                    require(Path(entry).name==entry and example.read(entry)==items['samples/Try-Import/Three-Dots/'+entry],entry)
        if file.suffix not in {'.zip','.ico','.icns','.png','.woff2'}:
            require(not secrets.search(blob),'疑似凭据，请人工检查 '+path)
    require(items['LICENSE'].startswith('VibeMotion 个人及商业项目免费使用许可'.encode()) and items['packages/exporter/LICENSE.txt']==items['LICENSE'],'缺少自有源码及导出许可')
    for key in ('package-lock.json','.npmrc','.gitattributes','.gitignore','.github/workflows/macos.yml',
                'windows/guide.html','macos/AppIcon.icns','macos/build.py','packages/registry/builtin.json',*EXE):
        require(key in items,key)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=OUT)
    parser.add_argument('--audit',action='store_true')
    args=parser.parse_args()
    items=files(public=True)
    audit(items)
    if args.audit:
        print('Source allowlist passed',len(items),'files')
        return
    dest=args.out.resolve()
    require(dest.is_relative_to(ROOT) and dest!=ROOT,'请在项目内选择单独的输出位置')
    dest.mkdir(exist_ok=True,parents=True)
    zipdata=io.BytesIO()
    with ZipFile(zipdata,'w') as z:
        for key,content in sorted(items.items()):
            info=ZipInfo(name+'/'+key,STAMP)
            info.create_system=3
            info.external_attr=(stat.S_IFREG|(0o755 if key in EXE else 0o644))<<16
            z.writestr(info,content,compress_type=ZIP_DEFLATED,compresslevel=6)
    with ZipFile(zipdata) as z:
        require(z.testzip() is None and len(z.namelist())==len(items),'压缩校验失败')
        for key,content in items.items():
            require(z.read(name+'/'+key)==content,key)
    result=dest/(name+'.zip')
    raw=zipdata.getvalue()
    digest=hashlib.sha256(raw).hexdigest()
    for p,content in [(result,raw),(result.with_name(result.name+'.sha256'),(digest+'  '+result.name+'\n').encode())]:
        if p.exists():
            require(p.read_bytes()==content,'同名文件已存在，请使用其他 --out 目录或更新版本号')
        else:
            with p.open('xb') as out:
                out.write(content)
    print(result,len(items),'files',len(raw),'bytes',digest)
if __name__=='__main__':
    main()
