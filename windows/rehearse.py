"""Packaged release rehearsal. All changes stay in a marked QA folder."""
import hashlib, json, os, re, subprocess, sys, time
from pathlib import Path
from zipfile import ZipFile
from release import root, setup, portable, checkFiles, materialize, sha

def payload(folder):
    with ZipFile(folder/portable) as z:
        assert z.testzip() is None
        files={}
        for n in z.namelist():
            assert n.startswith('VibeMotion/') and '\\' not in n and '..' not in n and ':' not in n
            p=n.split('/',1)[1]
            assert p and not p.startswith('/') and p not in files
            files[p]=z.read(n)
    checkFiles(files)
    return files

def location(name):
    assert re.fullmatch('installer-qa-[a-z0-9_-]+',name)
    dir=root/'.cache'/name
    assert dir.is_dir() and dir.resolve()==dir and (dir/setup).is_file() and (dir/portable).is_file()
    return dir

def run(exe,arg,expected=0,timeout=900):
    assert exe.is_file() and exe.resolve()==exe
    option=subprocess.STARTUPINFO()
    option.dwFlags|=subprocess.STARTF_USESHOWWINDOW
    option.wShowWindow=subprocess.SW_HIDE
    start=time.monotonic()
    r=subprocess.run([str(exe),arg],cwd=exe.parent,startupinfo=option,timeout=timeout)
    elapsed=round(time.monotonic()-start,2)
    print(exe.name, arg, r.returncode, elapsed,'s',flush=True)
    assert expected==r.returncode,(r.returncode,arg)
    return elapsed

def yes(dir):return (dir/'VibeMotion.exe').is_file() and dir.is_dir() and dir.resolve()==dir
def main(folder,action):
    home=folder/'模拟用户 安装'
    plain=folder/'VibeMotion'
    report=folder/'install-check.json'
    data=json.loads(report.read_bytes()) if report.is_file() else {}
    stamp=home/'VibeMotion.install'
    shortcuts=[folder/p/'VibeMotion.lnk' for p in ['模拟桌面','模拟开始菜单']]
    def recorded():
        assert yes(home) and stamp.read_text(encoding='utf8').splitlines()[:3]==['VibeMotion.3',str(home),'test']
        assert all(p.is_file() and p.stat().st_size>300 for p in shortcuts)
    def verified(directory):
        assert yes(directory)
        items=payload(folder)
        for k,b in items.items():
            p=directory/k
            assert p.is_file() and p.resolve()==p and p.read_bytes()==b,'Mismatch: '+k
        return len(items)
    if action=='install':
        assert not home.exists()
        data['setupHash']=sha((folder/setup).read_bytes())
        data['portableHash']=sha((folder/portable).read_bytes())
        data['installSeconds']=run(folder/setup,'--test-install')
        recorded()
        data['installedFiles']=verified(home)
        data['shortcuts']=True
        data['refusalSeconds']=run(folder/setup,'--test-install',1)
        msg=(folder/('qa-'+Path(setup).stem+'.txt')).read_text(encoding='utf-8-sig')
        assert '这个位置已存在' in msg
        recorded()
        assert data['installedFiles']==verified(home)
        data['refusedExisting']=True
    elif action=='portable':
        assert not plain.exists()
        files=payload(folder)
        materialize(files,plain)
        data['portableFiles']=verified(plain)
    elif action in ('installed-native','portable-native','warm-native'):
        p=plain if action=='portable-native' else home
        assert yes(p)
        directory=p/'app/.cache'
        prior=set(directory.glob('check-*'))
        run(p/'VibeMotion.exe','--self-test',timeout=300)
        dirs=list(set(directory.glob('check-*'))-prior)
        assert len(dirs)==1
        d=dirs[0]
        result=dict(k.split('=',1) for k in (d/'result.txt').read_text(encoding='utf-8-sig').splitlines())
        assert result['suspended']=='True' and result['resume']=='true'
        assert 'thumbnailsReadyMs' in result and result['surface']!='[]'
        assert (d/'studio.png').stat().st_size>10000
        data[action]=result
        print(d)
        print(result)
        (root/'reports').mkdir(exist_ok=True)
        (root/'reports'/('v3-'+action+'.png')).write_bytes((d/'studio.png').read_bytes())
    elif action=='single-instance':
        recorded()
        folderCheck=home/'app/.cache'
        prior=set(folderCheck.glob('check-*'))
        option=subprocess.STARTUPINFO()
        option.dwFlags|=subprocess.STARTF_USESHOWWINDOW
        option.wShowWindow=subprocess.SW_HIDE
        p=subprocess.Popen([str(home/'VibeMotion.exe'),'--self-test'],cwd=home,startupinfo=option)
        try:
            for n in range(180):
                if set(folderCheck.glob('check-*'))!=prior:break
                time.sleep(.1)
            time.sleep(.9)
            assert p.poll() is None
            run(home/'VibeMotion.exe','--self-test',expected=1,timeout=75)
        finally:p.wait(timeout=270)
        assert p.returncode==0
        dirs=set(folderCheck.glob('check-*'))-prior
        assert len(dirs)==2
        assert sum((p/'result.txt').exists() for p in dirs)==1
        assert '工作台已在运行' in next((p/'error.txt').read_text(encoding='utf-8-sig') for p in dirs if (p/'error.txt').exists())
        data['singleInstance']=True
    elif action=='remove':
        recorded()
        tests=json.loads((folder/('qa-'+home.name)/'test.json').read_text(encoding='utf8'))
        assert tests['pass'] is True and len(tests['calls'])==13
        local=home/'app'/'local'
        projects=list((local/'projects').glob('*.json'))
        assert projects
        keep=local/'qa-keep.txt'
        assert keep.resolve()==keep
        with keep.open('x',encoding='utf8') as f:f.write('验收专用用户文件')
        modified=home/'工具/Agent 使用说明.md'
        assert modified.resolve()==modified
        with modified.open('a',encoding='utf8') as f:f.write('\n安装测试编辑\n')
        def originals():
            return {str(f.relative_to(home)):sha(f.read_bytes()) for f in [keep,modified,*projects,*local.glob('exports/*/report.json')]}
        before=originals()
        data['removeSeconds']=run(home/'卸载 VibeMotion.exe','--test-remove')
        assert not stamp.exists() and not (home/'VibeMotion.exe').exists() and all(not p.exists() for p in shortcuts)
        assert not (home/'app/runtime/node.exe').exists() and not (home/'app/.tools/ffmpeg.exe').exists()
        assert before==originals()
        data['retainedFiles']=len(before)
        data['retainedProjects']=len(projects)
        data['retainedEdited']=data['linksRemoved']=True
    else:raise ValueError(action)
    report.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
    print('Passed:',action,flush=True)
if __name__=='__main__':
    assert __debug__ and len(sys.argv)>=3
    folder=location(sys.argv[1])
    for action in sys.argv[2:]:main(folder,action)
