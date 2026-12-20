from pathlib import Path
import math, json, re
root=Path(__file__).resolve().parents[1]
def to_gcj(lat, lon):
    # Amap metro coordinates are GCJ-02; landmark source locations are WGS84.
    x,y=lon-105,lat-35
    u=-100+2*x+3*y+.2*y*y+.1*x*y+.2*math.sqrt(abs(x))
    v=300+x+2*y+.1*x*x+.1*x*y+.1*math.sqrt(abs(x))
    add=(20*math.sin(6*x*math.pi)+20*math.sin(2*x*math.pi))*2/3
    u+=add+(20*math.sin(y*math.pi)+40*math.sin(y/3*math.pi))*2/3+(160*math.sin(y/12*math.pi)+320*math.sin(y*math.pi/30))*2/3
    v+=add+(20*math.sin(x*math.pi)+40*math.sin(x/3*math.pi))*2/3+(150*math.sin(x/12*math.pi)+300*math.sin(x/30*math.pi))*2/3
    rad=math.radians(lat)
    a,ee=6378245,.006693421622965943
    k=1-ee*math.sin(rad)**2
    return lat+(u*180)/((a*(1-ee))/(k**1.5)*math.pi),lon+(v*180)/(a/(math.sqrt(k))*math.cos(rad)*math.pi)
def position(city,lat,lon):
    if city=='moscow': return ((lon-37.1)*2050,(56.02-lat)*3600)
    if city=='new-york':
        x,y,a=(lon+74)*.758,lat-40.70,.25
        return ((x*math.cos(a)-y*math.sin(a)+.18)*4000,(.24-x*math.sin(a)-y*math.cos(a))*4000)
    a,b=to_gcj(lat,lon)
    return ((b-115.9)*2100,(40.36-a)*2700)
data=json.loads((root/'content/landmarks.json').read_text())
extras=json.loads((root/'content/landmarks-extra.json').read_text())
kinds=dict(kremlin='landmark',bolshoi='museum',tretyakov='museum',zaryadye='park',gorky='park',vdnh='park',zoo='park',central='park',met='museum',amnh='museum',empire='tower',memorial='museum',**{'beijing-zoo':'park'},summer='park')
for k,v in extras.items():data[k].extend(v)
for k,rows in json.loads((root/'content/rail-stations.json').read_text()).items():
    replace={row[0] for row in rows}
    data[k]=[row for row in data[k] if row[0] not in replace]
    data[k].extend(row+['','rail',row[1]] for row in rows)
airports=root/'content/airports.json'
if airports.exists():
    for k,rows in json.loads(airports.read_text()).items():
        data[k].extend(row[:7]+[(row[7] or 'Метро') if len(row)>7 else 'Метро', 'airport', row[1]] for row in rows)
unit_m={'moscow':(30.58,30.89),'new-york':(27.8,27.8),'beijing':(40.65,41.15)}
for city, rows in data.items():
    folder=root/'dist/cities'/city
    metro=json.loads((folder/'data.js').read_text().removeprefix('window.METRO=').strip().rstrip(';'))
    stops={s[0]:s for s in metro['stops']}
    pins=[]
    assert len(set(row[0] for row in rows))==len(rows)
    for i,(id,name,local,coords,stations,hint,url,*mode) in enumerate(rows,1):
        lat,lon=map(float,coords.split(','))
        x,y=[round(c,2) for c in position(city,lat,lon)]
        assert all(s in stops and (len(stops[s])<=8 or stops[s][8] is True) for s in stations)
        assert url.startswith('https://')
        delta=min(math.hypot(x-stops[s][1],y-stops[s][2]) for s in stations)
        transport=(mode[0] if mode else '') or 'Пешком'
        kind=mode[1] if len(mode)>1 else kinds.get(id,'landmark')
        short=mode[2] if len(mode)>2 else name
        assert delta < (1100 if transport!='Пешком' else 70), (city,name,delta)
        sx,sy=unit_m[city]
        distances={s:round(math.hypot((x-stops[s][1])*sx,(y-stops[s][2])*sy)/50)*50 for s in stations} if transport=='Пешком' else {}
        if distances: stations.sort(key=distances.get)
        pins.append(dict(id=id,number=i,name=name,local=local,x=x,y=y,stations=stations,hint=hint,url=url,mode=transport,kind=kind,short=short,distance=distances,lat=lat,lon=lon))
        print(city, name, ', '.join(stops[s][3] for s in stations),round(delta,1))
    (folder/'landmark-data.js').write_text('window.ATLAS_PLACES='+json.dumps(pins,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
