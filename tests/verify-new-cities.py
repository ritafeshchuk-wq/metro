"""Verify graph, sources, POI IDs, local photos and recorded voice references."""
import json
from pathlib import Path
import math
from urllib.parse import urlparse

ROOT=Path(__file__).resolve().parents[1]/'docs'
def read(p):
    return json.loads(p.read_text().split('=',1)[1].strip().rstrip(';'))
for city in ('london','seoul'):
    folder=ROOT/'cities'/city
    d=read(folder/'data.js')
    ids={str(s[0]) for s in d['stops']}
    assert len(ids)==len(d['stops']) and len(ids)>200, city
    assert len(d['routes'])>=8,city
    for s in d['stops']:
        assert s[3] and s[4] and s[5] and all(x in d['routes'] for x in s[5]),s[:6]
    for a,b,*_ in d['links']:
        assert str(a) in ids and str(b) in ids, (city,a,b)
    depth=read(folder/'station-depth-data.js')
    for key,v in depth['stations'].items():
        assert key in ids, (city,key)
        if 'source' in v:
            assert urlparse(depth['sources'][v['source']]['url']).scheme=='https', (city,key,v)
        if 'meters' in v: assert 0<v['meters']<=250,(city,key,v)
        if 'min' in v: assert 0<v['min']<=v['max']<=250,(city,key,v)
    poi=read(folder/'landmark-data.js')
    guides=read(folder/'narration-data.js')
    photos=read(folder/'photos-data.js')
    other=read(folder/'park-voice-data.js') if (folder/'park-voice-data.js').exists() else {}
    shopping=read(folder/'shopping-data.js')['places'] if (folder/'shopping-data.js').exists() else []
    assert set(photos)<={p['id'] for p in poi+shopping} and set(guides)|set(other)<={p['id'] for p in poi}, city
    for p in poi:
        assert all(str(k) in ids for k in p['stations']) and p.get('name') and p.get('local'),p
    for k,item in photos.items():
        assert (folder/item['file']).is_file() and item.get('author') and item.get('license'),(city,k)
    clips=read(folder/'guide-recordings.js')
    lang='en-GB' if city=='london' else 'ko-KR'
    for family,both in clips.items():
        for locale,table in both.items():
            assert locale in (lang,'ru-RU')
            for k,(local,a,b) in table.items():
                assert (family!='station' or k in ids) and (family!='guide' or k in guides), (city,family,k)
                assert 0<=a<b and math.isfinite(b) and (folder/local).is_file(), (city,local,a,b)
    for locale in (lang,'ru-RU'):
        assert set(guides)<=set(clips['guide'][locale]),(city,locale,'missing guide audio')
        assert set(clips['station'][locale])==ids,(city,locale,'insufficient station voice')
    print(city,len(ids),'cards;',sum('meters' in a or 'min' in a for a in depth['stations'].values()),'depths;',len(guides),'guides;',len(photos),'photos')
