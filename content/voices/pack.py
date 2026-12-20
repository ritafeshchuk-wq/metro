"""Create compact mono MP3 audio sprites separated by safety silence and verify duration."""
import json
from pathlib import Path
import subprocess
import sys
import wave
import numpy as np

city, *spec=sys.argv[1:]
shared=city=='@atlas'
park=city.startswith('@park:')
names=city.startswith('@names:')
if park or names:city=city.split(':',1)[1]
dest=Path('docs') if shared else Path('docs/cities')/city
dest.mkdir(parents=True,exist_ok=True)
voice=dest/('guide-audio' if shared else 'park-recordings' if park else 'names-xenia' if names else 'recordings')
voice.mkdir(exist_ok=True)
S=24000
def convert(src):
    with wave.open(src) as f:
        assert f.getsampwidth()==2 and f.getnchannels()==1,src
        signal=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').astype(float)
        rate=f.getframerate()
    vi=np.flatnonzero(np.abs(signal)>76)
    if not len(vi): raise ValueError(f'Silent clip: {src}')
    signal=signal[max(0,vi[0]-rate//20):min(len(signal),vi[-1]+rate//10)]
    if not len(signal): raise ValueError(src)
    if rate!=S:
        signal=np.interp(np.arange(int(len(signal)*S/rate))*rate/S,np.arange(len(signal)),signal)
    return signal.astype('<i2').tobytes()

index=dest/('guide-bank.js' if shared else 'park-cues.js' if park else 'name-override-data.js' if names else 'guide-recordings.js')
out=json.loads(index.read_text().split('=',1)[1].strip().rstrip(';')) if index.exists() else {}
for item in spec:
    scope,locale,path=item.split('=',2)
    entries=json.loads(Path(path).read_text())
    refs={}
    if shared or park or names:out[locale]=refs
    else:out.setdefault(scope,{})[locale]=refs
    serial=0
    clipfiles={}
    chunk=bytearray()
    trail=b'\0'*(S*2//2)
    lead=b'\0'*(S*2//10)
    appendLead=lambda:chunk.extend(lead)
    def write():
        if not chunk:return
        pathname=voice/f'{scope}-{locale}-{serial:02d}.mp3'
        args=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(S),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','32k',str(pathname)]
        subprocess.run(args,input=chunk,check=True)
        measured=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(pathname)]))
        if abs(measured-len(chunk)/(S*2))>.15:raise ValueError((pathname,measured,len(chunk)))
        chunk.clear()
    for key,src in entries.items():
        if src in clipfiles:refs[key]=clipfiles[src];continue
        samples=convert(src)
        if len(chunk)+len(samples)>S*2*80:
            write()
            serial+=1
        start=len(chunk)/(S*2)+.055
        appendLead()
        chunk.extend(samples)
        stop=len(chunk)/(S*2)+.20
        chunk.extend(trail)
        prefix='../../guide-audio' if shared else 'park-recordings' if park else 'names-xenia' if names else 'recordings'
        ref=[f'{prefix}/{scope}-{locale}-{serial:02d}.mp3',round(start,3),round(stop,3)]
        refs[key]=clipfiles[src]=ref
    write()
    print(city,scope,locale,len(refs),'clips',serial+1,'files')
index.write_text(('window.ATLAS_GUIDE_BANK=' if shared else 'window.ATLAS_PARK_CUES=' if park else 'window.ATLAS_NAME_OVERRIDES=' if names else 'window.ATLAS_GUIDE_CLIPS=')+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
