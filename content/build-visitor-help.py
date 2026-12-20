"""Generate verified visitor-help pins, with locally bundled Xenia audio.

Prepare scripts: python content/build-visitor-help.py --prepare /tmp/help-scripts.json
Render: python content/voices/render-silero-ru-json.py /tmp/help-scripts.json /tmp/help-wav MODEL.pt
Build: python content/build-visitor-help.py --manifest /tmp/help-wav/manifest.json
"""
import argparse
import json
import re
import subprocess
from pathlib import Path
from atlas_geo import pos, unpos, distance

def manifest(path):
    return json.loads(Path(path).read_text())

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--prepare', type=Path)
    mode.add_argument('--manifest', type=Path)
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[1]
    data=manifest(root/'content/visitor-help.json')
    if args.prepare:
        args.prepare.write_text(json.dumps({f'{city}-{p[0]}':p[-1] for city,row in data.items() for p in row['places']},ensure_ascii=False))
        return
    wavs=manifest(args.manifest)
    for city,row in data.items():
        dest=root/'docs/cities'/city
        places,voices=[],{}
        audio_dir=dest/'help-recordings'
        audio_dir.mkdir(exist_ok=True)
        stations=json.loads((dest/'data.js').read_text().split('=',1)[1].strip().rstrip(';'))['stops']
        for rank, (kind, name, local, address, lat, lon, phone, url, hint, text) in enumerate(row['places'], 1):
            pid='help-'+kind
            assert kind in ('consular','medical','police') and url.startswith('https://')
            x,y=pos(city,lat,lon)
            ds=sorted((distance(lat,lon,*unpos(city,*s[1:3])),s[0],s[3]) for s in stations if s[5])
            best=ds[0][0]
            names=set(n for d,_,n in ds if d<=best+130 and d<=1200)
            nearby={k:round(d/50)*50 for d,k,n in ds if n in names and d<=best+180 and d<=1200}
            if curated:=row.get('stationIds',{}).get(kind):
                meters={k:d for d,k,_ in ds}
                nearby={k:round(meters[k]/50)*50 for k in curated}
            assert nearby and re.fullmatch(r'\+?[0-9 -]*',phone),(city,pid)
            aliases=[address]
            if kind=='consular' and city!='moscow':aliases+=['консульство','российское посольство','посольство России']
            if kind=='medical':aliases+=['скорая','больница','приёмное отделение','первая помощь']
            if kind=='police':aliases+=['участок','отдел полиции']
            places.append(dict(id=pid,kind=kind,name=name,short={'consular':'Консульская помощь','medical':'Приёмное отделение','police':'Полиция'}[kind],local=local,address=address,lat=lat,lon=lon,x=round(x,2),y=round(y,2),phone=phone,url=url,hint=hint,number=rank,stations=list(nearby),distance=nearby,mode='Пешком',aliases=aliases))
            audio=f'help-recordings/{kind}.mp3'
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',wavs[f'{city}-{kind}'],'-ac','1','-ar','24000','-c:a','libmp3lame','-b:a','40k',str(dest/audio)],check=True)
            dur=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(dest/audio)],text=True))
            assert 4<dur<35, (city,kind,dur)
            voices[pid]=dict(clips={'ru-RU':[audio,0,round(dur,3)]},texts={'ru-RU':text.replace('+','')})
            print(city, kind, ', '.join(dict.fromkeys(n for _,k,n in ds if k in nearby)), round(dur,1))
        assert {p['kind'] for p in places}=={'consular','medical','police'}
        (dest/'help-data.js').write_text('window.ATLAS_HELP='+json.dumps({**{k:v for k,v in row.items() if k not in ('places','stationIds')},'places':places,'voices':voices},ensure_ascii=False,separators=(',',':'))+';\n')

if __name__=='__main__':
    main()
