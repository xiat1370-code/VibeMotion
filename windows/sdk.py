"""Fetch and stage only the runtime components from the pinned Microsoft SDK."""
from pathlib import Path
from urllib.request import urlopen
from hashlib import sha256
from zipfile import ZipFile
import sys
root = Path(__file__).resolve().parents[1]
sdk = '1.0.4402.50'
origin = f'https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/{sdk}/microsoft.web.webview2.{sdk}.nupkg'
digest = 'ce932a5fc2e49a050839434eec3d31f8ff0b7cb8e2ffcc79cb541b256f4b1f2b'
libraries = ['lib/net462/Microsoft.Web.WebView2.' + name + '.dll' for name in ('Core', 'WinForms')]
loader = 'runtimes/win-x64/native/WebView2Loader.dll'
def prepare():
    path = root / '.cache' / 'webview2.nupkg'
    path.parent.mkdir(exist_ok=True)
    blob = path.read_bytes() if path.exists() else urlopen(origin, timeout=90).read()
    if sha256(blob).hexdigest() != digest:
        raise RuntimeError("SDK checksum mismatch")
    if not path.exists():
        path.write_bytes(blob)
    folder = root / '.cache' / 'webview2'
    with ZipFile(path) as z:
        for key in [*libraries, loader, 'LICENSE.txt', 'NOTICE.txt']:
            file = folder / key
            data = z.read(key)
            if not file.exists() or file.read_bytes() != data:
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_bytes(data)
    return folder

if __name__ == '__main__':
    print(prepare())
