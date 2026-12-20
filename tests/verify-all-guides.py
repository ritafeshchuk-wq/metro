"""Audit audio guide coverage for every station and attraction card."""
import json
from pathlib import Path
here=Path(__file__).resolve().parents[1]
def read(p):return json.loads(Path(p).read_text().split('=',1)[1].strip().rstrip(';'))
root=here/'docs'
source=read(root/'guide-bank.js')
total_stations=total_places=0
for city in ['moscow','new-york','beijing','seoul','london']:
    path=root/'cities'/city
    m=read(path/'data.js')
    h=read(path/'station-history-data.js')
    a=read(path/'narration-data.js')
    p=[place for place in read(path/'landmark-data.js') if place['kind'] not in ['rail','airport']]
    assert set(a)=={x['id'] for x in p}, (city,set(a) ^ {x['id'] for x in p})
    ids={s[0] for s in m['stops']}
    assert ids==set(h) and all(0<len(h[id].get('fact',''))<750 for id in ids),(city,len(h),len(ids))
    if city in ('seoul','london'):
        short=read(path/'short-guide-data.js')
        assert set(short)==ids and all(len(seq)>1 for seq in short.values()),city
        record=read(path/'guide-recordings.js')
        for loc in ('ru-RU','en-GB' if city=='london' else 'ko-KR'):
            assert all(h[id].get('localText') for id in ids), (city,loc,'missing guide text')
            for seq in short.values():
                for family,key in seq:
                    clip=(source[loc] if family=='phrase' else record[family][loc])[key]
                    assert 0<=clip[1]<clip[2] and (path/clip[0]).exists(), (city,loc,key)
    else:
        for id in ids:
            assert h[id].get('file') and (path/h[id]['file']).is_file(),(city,id)
        for id,v in a.items():
            assert v.get('text') and (path/v['file']).is_file(),(city,id)
    print(city,len(ids),'station guides',len(p),'landmark guides')
    total_stations+=len(ids);total_places+=len(p)
print('All',total_stations,'stations and',total_places,'landmarks have an audio route.')
