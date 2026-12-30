"""Prepare only the verified, local media tools for source builds."""
from stage import previous, pin, sha, root
from zipfile import ZipFile
from pathlib import Path
if __name__=='__main__':
    if sha(previous.read_bytes())!=pin:raise ValueError('runtime-pack.zip checksum mismatch')
    base=root/'.tools'
    if base.resolve()!=base:raise ValueError('Unexpected tools path')
    base.mkdir(exist_ok=True)
    with ZipFile(previous) as z:
        for name in ['ffmpeg.exe','ffprobe.exe']:
            data=z.read('VibeMotion/app/.tools/'+name)
            target=base/name
            if target.resolve()!=target:raise ValueError('Unexpected tool path')
            if target.exists():
                if target.read_bytes()!=data:raise FileExistsError('Existing tool has a different digest. Build from a clean directory.')
            else:
                with target.open('xb') as f:f.write(data)
            print(name,sha(data))
