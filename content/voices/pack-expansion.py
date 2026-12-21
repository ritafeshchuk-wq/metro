"""Bundle short Atlas clips; each card uses a decoded seek into a compact mono bank."""
from pathlib import Path
import argparse,json,math,subprocess,wave
from array import array
ROOT=Path(__file__).resolve().parents[2]
RATE=24000
LOCALES={'paris':['ru-RU','fr-FR'],'istanbul':['ru-RU','tr-TR'],'dubai':['ru-RU','ar-AE','en-GB']}
def load(path):return json.loads(Path(path).read_text())
def js(path,var,obj):path.write_text('window.'+var+'='+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+';\n')

def pcm(path):
    with wave.open(str(path),'rb') as f:
        rate=f.getframerate()
        if rate==RATE and f.getnchannels()==1 and f.getsampwidth()==2:
            raw=f.readframes(f.getnframes())
        else:
            raw=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',path,'-f','s16le','-ac','1','-ar',str(RATE),'pipe:1'])
    v=array('h',raw)
    first=next((i for i,a in enumerate(v) if abs(a)>85),None)
    last=next((len(v)-1-i for i,a in enumerate(reversed(v)) if abs(a)>85),None)
    assert first is not None and last is not None and last-first>RATE*.13,(path,len(v))
    return v[max(0,first-RATE//20):min(len(v),last+RATE//12)].tobytes()

def compile(city,wav,inp):
    dst=ROOT/'docs/cities'/city
    folder=dst/'expansion-audio'
    folder.mkdir(exist_ok=True)
    records={}; places={}
    for locale in LOCALES[city]:
        required=load(inp/city/(locale+'.json'))
        paths={}
        for manifest in sorted((wav/city).glob(locale+'*/manifest.json')):
            paths.update(load(manifest))
        missing=set(required)-set(paths)
        assert not missing,(city,locale,len(missing),sorted(missing)[:10])
        alias={}; serial=0; chunk=bytearray()
        def file():return folder/f'{locale}-{serial:02d}.mp3'
        def flush():
            if not chunk:return
            f=file()
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','24k',str(f)],input=chunk,check=True)
            measured=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(f)]))
            assert abs(measured-len(chunk)/(RATE*2))<.15
            chunk.clear()
        for key,text in required.items():
            source=paths[key]
            if source not in alias:
                samples=pcm(source)
                if len(chunk)+len(samples)>RATE*2*65:
                    flush();serial+=1
                start=len(chunk)/(RATE*2)
                chunk.extend(samples); end=len(chunk)/(RATE*2)
                chunk.extend(b'\x00'*(RATE//5*2))
                alias[source]=[str(file().relative_to(dst)),round(start,3),round(end,3)]
            scope,id=key.split('/',1)
            if scope=='place':
                places.setdefault(id,{'clips':{},'texts':{}})
                places[id]['clips'][locale]=alias[source];places[id]['texts'][locale]=text
            else:
                records.setdefault(scope,{}).setdefault(locale,{})[id]=alias[source]
        flush()
        print(city,locale,len(required),'clips',serial+1,'files')
    js(dst/'guide-recordings.js','ATLAS_GUIDE_CLIPS',records)
    place_voices=dst/'park-voice-data.js'
    if place_voices.exists():
        prior=json.loads(place_voices.read_text().split('=',1)[1].strip().rstrip(';'))
        for key,row in prior.items():
            cues=row.get('clips',{})
            if key not in places and cues and all(c[0].startswith('tower-audio-') for c in cues.values()):
                places[key]=row
    js(place_voices,'ATLAS_PARK_VOICE',places)
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--wav',required=True,type=Path)
    parser.add_argument('--inputs',required=True,type=Path)
    parser.add_argument('city',nargs='*',choices=LOCALES)
    a=parser.parse_args()
    for city in a.city or LOCALES:compile(city,a.wav,a.inputs)
if __name__=='__main__':main()
