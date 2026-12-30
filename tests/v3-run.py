"""Run VibeMotion integration checks in isolated stores. Copy source only."""
import json,os,subprocess,sys,uuid,shutil
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def test_env():
    # Keep tests isolated even if launched by a desktop CLI with a user store.
    env={**os.environ,'VM_NO_OPEN':'1'}
    env.pop('VM_DATA_ROOT',None)
    script="""import {locate} from './packages/core/environment.mjs'
const tools={}
for(const name of ['browser','ffmpeg','ffprobe']){
  try{tools['VM_'+name.toUpperCase()]=locate(name)}catch{}
}
console.log(JSON.stringify(tools))"""
    env.update(json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=root,env=env)))
    return env
def sandbox(*,full_deps=False):
    token=uuid.uuid4().hex[:8]
    stage=root/'.cache'/('acceptance-'+token)/'studio-v3'
    stage.mkdir(parents=True)
    (stage/'qa-sandbox.json').write_text(json.dumps({'root':str(stage.resolve())}),encoding='utf8')
    print('QA',stage,flush=True)
    for k in ['LICENSE','packages','dist','tests','docs','apps','scripts','examples','package.json','package-lock.json','tsconfig.json','vite.config.ts','vibemotion.cmd','windows/guide.html',
              'node_modules/@fontsource-variable/space-grotesk','node_modules/esbuild','node_modules/three/LICENSE','node_modules/three/package.json','node_modules/three/build',
              'node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js','samples/Try-Import','samples/V2/Prism/Prism.json','samples/V2/Prism/VibeMotion-Prism-library.json']:
        f=root/k
        if f.is_dir():shutil.copytree(f,stage/k,copy_function=shutil.copy)
        else:
            (stage/k).parent.mkdir(exist_ok=True,parents=True)
            shutil.copyfile(f,stage/k)
    (stage/'reports'/'screenshots').mkdir(parents=True,exist_ok=True)
    # The development launcher checks its exact lockfile versions and may
    # run tsc/Vite. Only that suite needs the complete installed toolchain.
    if full_deps:
        shutil.copytree(root/'node_modules',stage/'node_modules',dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns('.cache','.vite','.vite-temp'),copy_function=shutil.copy,symlinks=True)
    return stage
if __name__=='__main__':
    s=sandbox(full_deps='restart.mjs' in sys.argv[1:])
    for test in sys.argv[1:]:
        assert Path(test).name==test and test.endswith('.mjs')
        env=test_env()
        try:subprocess.run(['node','tests/'+test],cwd=s,check=True,env=env,timeout=3600)
        finally:
            for f in (s/'reports').iterdir():
                if f.is_file():shutil.copy2(f,root/'reports'/f.name)
