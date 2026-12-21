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
    extras=read(path/'park-voice-data.js') if (path/'park-voice-data.js').exists() else {}
    ids_poi={x['id'] for x in p}
    assert not set(extras)&set(a) and set(a)|set(extras)==ids_poi,(city,ids_poi ^ (set(a)|set(extras)))
    for k,item in extras.items():
        assert set(item['texts'])==set(item['clips']) and 'ru-RU' in item['clips'],(city,k)
        for file,start,end in item['clips'].values():
            assert 0<=start<end and (path/file).is_file(),(city,k,file)
    for poi in p:
        if poi['id'] in extras:
            assert poi['stations'] and poi['kind'] in ('park','stadium','tower'),(city,poi['id'])

    ids={s[0] for s in m['stops']}
    assert ids==set(h) and all(0<len(h[id].get('fact',''))<750 for id in ids),(city,len(h),len(ids))
    if city in ('seoul','london'):
        short=read(path/'short-guide-data.js')
        assert set(short)==ids and all(len(seq)>1 for seq in short.values()),city
        overrides=path/'name-override-data.js'
        if overrides.exists():
            russian=read(overrides)['ru-RU']
            assert set(russian)==ids,(city,'Russian pronunciation coverage')
            for i,(file,start,end) in russian.items():
                assert 'names-xenia/' in file and 0<=start<end and (path/file).is_file(),(city,i)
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
