"""Promote the exact binaries exercised by rehearse.py. No deployment or remote upload."""
import sys, json, os, re, io
from pathlib import Path
from release import root, setup, portable, release, source, version, materialize, sha
from rehearse import payload, location
from source_zip import make_source

def read_json(file):
    return json.loads(file.read_text(encoding='utf-8-sig'))
def audited(folder):
    checks=read_json(folder/'install-check.json')
    for k in ['shortcuts','singleInstance','linksRemoved','retainedFiles','retainedProjects','retainedEdited','refusedExisting']:
        assert checks.get(k),k
    assert checks['installedFiles']==checks['portableFiles']
    for name in ['installed-native','warm-native','portable-native']:
        obs=checks[name]
        assert obs['resume']=='true' and obs['suspended']=='True'
        assert obs['thumbnailsReadyMs'] and obs['surface']!='[]'
    for p in ['qa-模拟用户 安装','qa-VibeMotion']:
        data=read_json(folder/p/'test.json')
        assert data['pass'] and not data['errors'] and not data['offsite']
        assert len(data['calls'])==13 and set(data['calls'])==set(data['tools'])
        assert {row['format'] for row in data['exports']}=={'png','mp4','prores4444'}
    files=payload(folder)
    assert len(files)==checks['installedFiles']
    for k,name in [('setupHash',setup),('portableHash',portable)]:
        assert sha((folder/name).read_bytes())==checks[k]
    for file,b in files.items():
        if file in ('app/packages/mcp-server/index.mjs','app/integrity.json'):continue
        for prefix in ('app/dist/','app/packages/'):
            if file.startswith(prefix):assert b==(root/file[4:]).read_bytes(),'Rebuild: '+file
    assert files['使用说明.html']==(root/'windows/guide.html').read_bytes()
    assert files['工具/Agent 使用说明.md']==(root/'docs/AGENT.md').read_bytes()
    return files,checks
def put(p,b):
    assert p.resolve()==p and p.is_relative_to(root)
    with p.open('xb') as f:f.write(b)
    assert sha(p.read_bytes())==sha(b)
def publish(folder):
    target=root/'VibeMotion'
    # Leave an existing working copy and its local projects untouched.
    if target.exists():target=release/'VibeMotion'
    for path in (target,release):assert path.resolve()==path and not path.exists(),path
    files,checks=audited(folder)
    code=make_source()
    release.mkdir(parents=True,exist_ok=False)
    for file in (setup,portable):put(release/file,(folder/file).read_bytes())
    put(release/source,code)
    put(release/'先读我.txt',(root/'windows/先读我.txt').read_text(encoding='utf8').replace('\n','\r\n').encode('utf-8-sig'))
    put(release/'测试记录.md',(root/'TEST_REPORT.md').read_bytes())
    exported=[setup,portable,source]
    example=root/'reports/Aurora.vibemotion'
    if example.exists():
        receipt=read_json(root/'reports/v3-starter.json')
        starter=read_json(example)
        assert receipt['passed'] and starter['format']=='VibeMotion.Project' and not starter['packages']
        assert list(starter['versions'])==['ui.liquid-glass-card@1.1.2']
        assert starter['project']['assets']['backdrop']['license']=='generated'
        put(release/example.name,example.read_bytes())
        exported.append(example.name)
    catalog=root/'reports/catalog-42'
    sunset=catalog/'Sunset.vibemotion'
    if sunset.is_file():
        example=read_json(sunset)
        assert read_json(catalog/'v3-arrival-project.json')['passed']
        assert example['format']=='VibeMotion.Project' and not example['packages']
        assert not example['project']['assets'] and len(example['project']['layers'])==4
        pins={p['key']:p['sha256'] for p in json.loads(files['app/packages/registry/builtin.json'])}
        wanted=['scene.sunset-pass','fx.lens-flare','text.name-strap','text.marker-swipe']
        assert [l['id'] for l in example['project']['layers']]==wanted
        assert example['versions']=={k+'@1.0.0':pins[k+'@1.0.0'] for k in wanted}
        assert example['project']['timeline']=={'duration':8,'fps':30}
        put(release/sunset.name,sunset.read_bytes())
        exported.append(sunset.name)
    inspected=catalog/'video-checks.json'
    if inspected.is_file():
        checked=read_json(inspected)
        assert [v['name'] for v in checked['files']]==['Sunset.mp4','VibeMotion-30.mp4']
        assert len(checked['verified'])==2 and all(0<=v['mean']<10 for v in checked['verified'])
        assert read_json(catalog/'reel.json')['video']['nb_read_frames']=='660'
        for item in checked['files']:
            video=catalog/item['name']
            assert video.resolve()==video and video.is_file()
            data=video.read_bytes()
            assert sha(data)==item['sha256']
            put(release/video.name,data)
            exported.append(video.name)
    lines=''.join(sha((release/file).read_bytes())+'  '+file+'\r\n' for file in exported)
    put(release/'SHA256SUMS.txt',lines.encode('ascii'))
    assert sha((release/setup).read_bytes())==checks['setupHash'] and sha((release/portable).read_bytes())==checks['portableHash']
    materialize(files,target)
    assert all((target/n).read_bytes()==b for n,b in files.items())
    print(lines)
    print('Local release complete:',release)
if __name__=='__main__':
    if not __debug__ or len(sys.argv)!=2:raise ValueError('Use python windows/publish.py installer-qa-<id>')
    publish(location(sys.argv[1]))
