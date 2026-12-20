"""Merge verified parks/venues into the existing POI layer, preserving old cards."""
from collections import defaultdict
from pathlib import Path
import json, math, sys, unicodedata, re, shutil

cities={'moscow':None,'new-york':'en-US','beijing':'zh-CN','seoul':'ko-KR','london':'en-GB'}
root=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]) if len(sys.argv)>1 else root/'content/parks-stadia'
draft='--draft' in sys.argv
def read(p):return json.loads(Path(p).read_text().split('=',1)[1].strip().rstrip(';'))
def write(p,key,data):p.write_text('window.'+key+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
def key(name):
    name=name.lower().replace('&',' and ').removesuffix(' underground station').removesuffix(' station')
    return ''.join(ch for ch in unicodedata.normalize('NFKC',name) if ch.isalnum()).replace('ё','е').removesuffix('역').removesuffix('站')
def gcj(lat,lon):
    x,y=lon-105,lat-35
    u=-100+2*x+3*y+.2*y*y+.1*x*y+.2*math.sqrt(abs(x))
    v=300+x+2*y+.1*x*x+.1*x*y+.1*math.sqrt(abs(x))
    add=(20*math.sin(6*x*math.pi)+20*math.sin(2*x*math.pi))*2/3
    u+=add+(20*math.sin(y*math.pi)+40*math.sin(y/3*math.pi))*2/3+(160*math.sin(y/12*math.pi)+320*math.sin(y*math.pi/30))*2/3
    v+=add+(20*math.sin(x*math.pi)+40*math.sin(x/3*math.pi))*2/3+(150*math.sin(x/12*math.pi)+300*math.sin(x/30*math.pi))*2/3
    a,ee,phi=6378245,.006693421622965943,math.radians(lat)
    k=1-ee*math.sin(phi)**2
    return lat+math.degrees(u/((a*(1-ee))/(k**1.5))),lon+math.degrees(v/((a/math.sqrt(k))*math.cos(phi)))
def pos(city,lat,lon):
    if city=='moscow':return (lon-37.1)*2050,(56.02-lat)*3600
    if city=='london':return (lon+.64)*2500,(51.75-lat)*4000
    if city=='seoul':return (lon-126)*2600,(38.2-lat)*3300
    if city=='new-york':
        x,y,a=(lon+74)*.758,lat-40.70,.25
        return (x*math.cos(a)-y*math.sin(a)+.18)*4000,(.24-x*math.sin(a)-y*math.cos(a))*4000
    a,b=gcj(lat,lon)
    return (b-115.9)*2100,(40.36-a)*2700
def unpos(city,x,y):
    if city=='moscow':return 56.02-y/3600,37.1+x/2050
    if city=='london':return 51.75-y/4000,x/2500-.64
    if city=='seoul':return 38.2-y/3300,126+x/2600
    if city=='new-york':
        u,v,a=x/4000-.18,.24-y/4000,.25
        return 40.7-u*math.sin(a)+v*math.cos(a),-74+(u*math.cos(a)+v*math.sin(a))/.758
    a,b=40.36-y/2700,115.9+x/2100;lat,lon=a,b
    for _ in range(3):
        q,r=gcj(lat,lon);lat+=a-q;lon+=b-r
    return lat,lon
def distance(lat,lon,a,b):
    return 111195*math.hypot(lat-a,(lon-b)*math.cos(math.radians((lat+a)/2)))
aliases={
 'luzhniki-stadium':['стадион Лужники','бса','олимпийский стадион'],
 'spartak-stadium':['Спартак','Лукойл Арена','Открытие Арена'],
 'stamford-bridge':['Челси','Chelsea','стадион Челси'],
}
for city,lcl in cities.items():
    path=root/'docs/cities'/city
    source=src/('atlas-'+city+'-parks-stadia.json') if src.name=='tmp' else src/(city+'.json')
    if not source.exists() and draft:continue
    data=json.loads(source.read_text())
    places={p['id']:p for p in read(path/'landmark-data.js')}
    stations=read(path/'data.js')['stops']
    names=defaultdict(list)
    for s in stations:
        for name in set(s[3:5]):names[key(name)].append(s)
    cues=read(path/'park-cues.js') if (path/'park-cues.js').exists() else {}
    output={}
    rank=max((p['number'] for p in places.values()),default=0)
    for r in data:
        id=r['id'];assert re.fullmatch('[a-z0-9-]+',id),id
        if id in places and not r.get('text'):
            places[id]['kind']=r['kind']
            continue
        assert r['kind'] in ('park','stadium') and r['url'].startswith('https://'),(city,id)
        lat,lon=r['lat'],r['lon'];x,y=pos(city,lat,lon)
        matched={}
        for name in r['stationNames']:
            found=names.get(key(name),[])
            if not found:print('UNMATCHED',city,id,name);continue
            ds=[(round(distance(lat,lon,*unpos(city,*s[1:3]))),s[0]) for s in found]
            best=min(v[0] for v in ds)
            matched.update({k:v for v,k in ds if v<=best+350})
        assert matched,(city,id,r['stationNames'])
        ids=sorted(matched,key=matched.get)
        if max(matched.values())>2400:print('DISTANT',city,id,[(s,matched[s]) for s in ids])
        rank+=1
        modes=r.get('mode','Пешком')
        pin={k:r[k] for k in ('id','name','local','lat','lon','kind','hint','url')}
        pin.update({'number':places.get(id,{}).get('number',rank),'x':round(x,2),'y':round(y,2),
                    'stations':ids,'mode':modes,'short':r.get('short') or r['name'],
                    'aliases':[*(r.get('aliases') or []),*aliases.get(id,[])],
                    'distance':{i:round(matched[i]/50)*50 for i in ids}})
        places[id]=pin
        texts={'ru-RU':r['text']}
        if lcl:
            assert r.get('localText'),(city,id,'missing local narration')
            texts[lcl]=r['localText']
        clips={locale:cues[locale][id] for locale in texts if id in cues.get(locale,{})}
        if not draft:assert set(clips)==set(texts),(city,id,'missing clips')
        output[id]={'texts':texts,'clips':clips}
    write(path/'landmark-data.js','ATLAS_PLACES',list(places.values()))
    write(path/'park-voice-data.js','ATLAS_PARK_VOICE',output)
    print(city,len(output),'new bilingual/RU audio cards',sum(p['kind']=='park' for p in places.values()),'parks',sum(p['kind']=='stadium' for p in places.values()),'stadia')
