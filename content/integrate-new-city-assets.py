"""Install prepared, source-linked overlays into the two city atlas pages."""
import json
from pathlib import Path
import re
import shutil
import sys
import unicodedata

ROOT=Path(__file__).resolve().parents[1]
landmarks=Path(sys.argv[1])
transport=Path(sys.argv[2])
def read(path):
    return json.loads(path.read_text().split('=',1)[1].strip().rstrip(';'))
def write(path,name,data):
    path.write_text('window.'+name+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
def key(name):
    name=name.lower().replace('&',' and ').removesuffix(' underground station').removesuffix(' station')
    return ''.join(ch for ch in unicodedata.normalize('NFKC',name) if ch.isalnum()).removesuffix('역')
def project(city,lat,lon):
    if city=='london':return (round((lon+.64)*2500,2),round((51.75-lat)*4000,2))
    return (round((lon-126)*2600,2),round((38.2-lat)*3300,2))

for city,lcl,label in [('london','en-GB','English'),('seoul','ko-KR','한국어')]:
    local=ROOT/'docs/cities'/city
    if not (local/'data.js').exists():continue
    D=read(local/'data.js')
    names={}
    for s in D['stops']:
        for name in [s[3],s[4],*(s[8:9] if len(s)>8 and isinstance(s[8],str) else [])]:
            names.setdefault(key(name),set()).add(s[0])
    def match(raw):
        result=set()
        for name in raw:
            if key(name) in names:result.update(names[key(name)])
            else: print(f'{city} unmatched {name}')
        return sorted(result)
    ld=landmarks/city
    mapped=ld/'landmark-data.js'
    if mapped.exists():
        pins=read(mapped)
    else:
        pins=[]
        for item in json.loads((ld/'landmarks.mappable.json').read_text()):
            names_raw=item.get('stationNames',item.get('nearbyStations',[]))
            x,y=project(city,item['lat'],item['lon'])
            pins.append({**item,'x':x,'y':y,'stations':match(names_raw),'mode':'Пешком','kind':'landmark'})
    file=transport/f'{city}.json'
    if file.exists():
        for item in json.loads(file.read_text()):
            data=dict(item)
            raw=data.pop('stationNames')
            data['stations']=match(raw)
            data['x'],data['y']=project(city,data['lat'],data['lon'])
            data['number']=len(pins)+1
            pins.append(data)
    for i,pin in enumerate(pins,1):
        pin.setdefault('number',i)
        pin.setdefault('short',pin['name'])
        assert all(r in {x[0] for x in D['stops']} for r in pin['stations'])
    write(local/'landmark-data.js','ATLAS_PLACES',pins)
    photo_file=ld/'photos-data.js'
    if photo_file.exists():
        photos=read(photo_file)
        target=local/'photos'
        target.mkdir(exist_ok=True)
        allowed={Path(row['file']).name for row in photos.values()}
        for p in target.iterdir():
            if p.is_file() and p.name not in allowed:p.unlink()
        for row in photos.values():
            path=Path(row['file'])
            if len(path.parts)!=2 or path.parts[0]!='photos' or path.suffix!='.webp':
                raise ValueError(f'Unexpected photo path: {path}')
            shutil.copyfile(ld/path,local/path)
        shutil.copyfile(photo_file,local/'photos-data.js')
    voice=json.loads((ld/'landmarks.audio.json').read_text())
    write(local/'narration-data.js','ATLAS_NARRATION',{k:{'text':v['ru-RU'],'localText':v[lcl]} for k,v in voice.items()})
    write(local/'voice-data.js','ATLAS_CITY_GUIDE',{'languages':[{'locale':'ru-RU','label':'Русский','column':3},{'locale':lcl,'label':label,'column':4}]})
    water=transport/f'{city}-water.json'
    if water.exists():
        waters=json.loads(water.read_text())
        for route in waters['routes']:
            for stop in route['stops']:
                stop['metro']=match(stop.pop('stationNames',[]))
                if 'x' not in stop or 'y' not in stop:stop['x'],stop['y']=project(city,stop['lat'],stop['lon'])
        write(local/'water-data.js','ATLAS_WATER',waters)
    elif not (local/'water-data.js').exists():
        write(local/'water-data.js','ATLAS_WATER',{'routes':[]})
    print(city,len(pins),'pins',len(voice),'guide records',sum(bool(p['stations']) for p in pins),'mapped')
