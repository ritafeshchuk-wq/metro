"""Integrity checks for the published station-history dataset and clip mappings."""
from datetime import date
from pathlib import Path
import json,re
root=Path(__file__).resolve().parents[1]
def js(p):return json.loads(p.read_text(encoding='utf-8').partition('=')[2].strip().rstrip(';'))
all_count,seen_audio=0,set()
for city,want in [('moscow',309),('new-york',496),('beijing',411)]:
    folder=root/'docs/cities'/city
    expected={row[0] for row in js(folder/'data.js')['stops']}
    rows=js(folder/'station-history-data.js')
    assert set(rows)==expected and len(rows)==want,(city,len(rows),want)
    validated=set()
    for station,row in rows.items():
        opening=row['opening']
        if opening:
            d=date.fromisoformat(opening if len(opening)==10 else opening+'-01-01')
            assert date(1800,1,1)<d<=date(2026,12,20),(city,station,opening)
        else:
            assert city=='new-york' and station=='S20' and row['openingNote']
        assert row['fact'].strip() and row['source'].startswith('https://'),(city,station)
        assert not row.get('spoken'),(city,station)
        assert re.fullmatch(r'voice/history/[a-f0-9]{9}\.mp3',row['file']),row['file']
        p=folder/row['file']
        assert p.is_file() and p.stat().st_size>1000,p
        if p not in validated:
            buf=p.read_bytes()
            assert buf[:3]==b'ID3' or buf[0]==255 and buf[1]&224==224,p
            validated.add(p)
    assert validated==set(folder.glob('voice/history/*.mp3')),(city,'orphaned audio')
    print(city,len(rows),'cards',len(validated),'audio assets')
    all_count+=len(rows);seen_audio.update(validated)
assert all_count==1216
print('TOTAL',all_count,'cards and',len(seen_audio),'unique MP3s')
