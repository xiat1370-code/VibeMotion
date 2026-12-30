"""Use new, independent app copies for regression tests. No access to live projects."""
import json,os,runpy,subprocess,sys,time
from pathlib import Path
runner=runpy.run_path(str(Path(__file__).with_name('v3-run.py')))
root=runner['root']
groups={
'editor':'v2-editor studio interactions',
'workbench':'studio',
'registry':'boundaries',
'catalog':'v3-catalog v3-frames v3-arrival-project',
'restart':'restart',
'params':'v2-text v2-new parameters',
'picker':'v2-formats v2-picker',
'migration':'v2-migrate',
'import':'v2-import-ui',
'robust':'queue agents faults lifecycle boundaries',
'media':'media',
'tools':'v3-save v3-controls v3-aids v3-time v3-live',
'files':'v3-transfer',
'public':'v3-web v2-network v3-gallery v3-public',
}
selected=sys.argv[1:] or [k for k in groups if k not in ('workbench','registry')]
status={}
report=root/'reports'
report.mkdir(exist_ok=True)
prefix='matrix-'+str(int(time.time()))
source=None
for name in selected:
    assert name in groups
    path=runner['sandbox'](full_deps=name=='restart')
    if name=='picker':source=path.parent.name
    env=runner['test_env']()
    if name=='migration' and source:env['VM_QA_COLLECTION']=source
    for case in groups[name].split():
        if name in ['tools','public'] and case!=groups[name].split()[0]:
            path=runner['sandbox']()
        print(name,case,flush=True)
        started=time.monotonic()
        with (report/(prefix+'-'+case+'.log')).open('wb') as f:
            try:
                r=subprocess.run(['node','tests/'+case+'.mjs'],cwd=path,stdout=f,stderr=f,env=env,timeout=3600)
                code=r.returncode
            except subprocess.TimeoutExpired:code=-1
        status[case]={'code':code,'seconds':round(time.monotonic()-started,1),'dir':path.parent.name}
        (report/(prefix+'.json')).write_text(json.dumps(status,indent=1),encoding='utf8')
        print(case,status[case],flush=True)
        for f in (path/'reports').iterdir():
            if f.is_file() and f.stat().st_size<15*1024**2:
                (report/f.name).write_bytes(f.read_bytes())
if any(v['code']!=0 for v in status.values()):sys.exit(1)
