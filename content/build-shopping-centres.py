"""Generate curated shopping or exhibition points and compact Xenia audio sprites.

python content/build-shopping-centres.py --prepare /tmp/shopping-scripts.json
python content/voices/render-silero-ru-json.py /tmp/shopping-scripts.json /tmp/shopping-wav MODEL.pt
python content/build-shopping-centres.py --manifest /tmp/shopping-wav/manifest.json
"""
import argparse,json,re,subprocess,wave
from pathlib import Path
from atlas_geo import pos,unpos,distance
ROOT=Path(__file__).resolve().parents[1]
RATE=24000

def generate():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--layer',choices=('shopping','exhibition'),default='shopping')
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--prepare',type=Path)
    mode.add_argument('--manifest',type=Path)
    args=parser.parse_args()
    expo=args.layer=='exhibition'
    filename='exhibition-venues.json' if expo else 'shopping-centres.json'
    basename=args.layer
    key='ATLAS_EXHIBITIONS' if expo else 'ATLAS_SHOPPING'
    source=json.loads((ROOT/'content'/filename).read_text())
    if args.prepare:
        args.prepare.write_text(json.dumps({f'{city}/{p[0]}':p[8] for city,items in source.items() for p in items},ensure_ascii=False))
        return
    recordings=json.loads(args.manifest.read_text())
    for city,rows in source.items():
        dest=ROOT/'docs/cities'/city
        data=json.loads((dest/'data.js').read_text().split('=',1)[1].strip().rstrip(';'))
        index={p[0]:p for p in data['stops']}
        places,voices=[],{}
        sprite=bytearray()
        for rank,(id,name,local,lat,lon,stations,url,hint,text,aliases,*options) in enumerate(rows,1):
            options=options[0] if options else {}
            travel=options.get('mode','Пешком')
            link=options.get('events')
            assert not link or link.startswith('https://')
            assert id not in voices and re.fullmatch('[a-z0-9-]+',id) and url.startswith('https://')
            x,y=pos(city,lat,lon)
            meters={k:round(distance(lat,lon,*unpos(city,*index[k][1:3]))/50)*50 for k in stations}
            assert meters and max(meters.values())<(2800 if travel=='DLR' else 1750),(city,id,meters)
            places.append(dict(id=id,kind=basename,number=100+rank,name=name,short=name.replace('ТРЦ ','').strip('«»'),local=local,lat=lat,lon=lon,x=round(x,2),y=round(y,2),stations=stations,url=url,hint=hint,mode=travel,aliases=aliases,distance=meters,**({'events':link} if link else {})))
            with wave.open(recordings[f'{city}/{id}'],'rb') as clip:
                assert (clip.getnchannels(),clip.getsampwidth(),clip.getframerate())==(1,2,RATE)
                assert 4<clip.getnframes()/RATE<32
                start=len(sprite)/(RATE*2)
                sprite.extend(clip.readframes(clip.getnframes()))
                end=len(sprite)/(RATE*2)
            sprite.extend(b'\0'*(RATE//4*2))
            voices[id]=dict(clips={'ru-RU':[basename+'-ru.mp3',round(start,3),round(end,3)]},texts={'ru-RU':text.replace('+','')})
        a=dest/(basename+'-ru.mp3')
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','32k',str(a)],input=sprite,check=True)
        measured=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(a)]))
        assert abs(measured-len(sprite)/(RATE*2))<.15
        (dest/(basename+'-data.js')).write_text('window.'+key+'='+json.dumps(dict(places=places,voices=voices),ensure_ascii=False,separators=(',',':'))+';\n')
        print(city,len(places),'centres',round(measured,1),'sec')

if __name__=='__main__':
    generate()
