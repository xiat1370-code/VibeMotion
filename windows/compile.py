from pathlib import Path
import shutil, os, subprocess
from sdk import root, prepare, libraries, loader
w = root / 'windows'
csc = Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
def compile_cs(target, sources, refs=(), extra=()):
    if not (w/'app.ico').exists():subprocess.run(['node', 'windows/icon.mjs'], cwd=root, check=True)
    subprocess.run([str(csc), '/nologo', '/utf8output', '/codepage:65001','/target:winexe', '/platform:x64','/optimize+',
        '/win32manifest:'+str(w/'app.manifest'),'/win32icon:'+str(w/'app.ico'),'/out:'+str(target),
        *['/reference:'+str(r) for r in refs], *extra, *[str(w/f) for f in sources]],cwd=w,check=True)
def build():
    sdk=prepare()
    folder=root/'.cache'/'native'
    folder.mkdir(exist_ok=True)
    compile_cs(folder/'VibeMotion.exe',['Launch.cs','Studio.cs','Diagnostics.cs'],[sdk/k for k in libraries])
    shutil.copyfile(w/'VibeMotion.exe.config',folder/'VibeMotion.exe.config')
    return folder
if __name__=='__main__':print(build())
