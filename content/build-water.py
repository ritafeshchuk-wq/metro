from pathlib import Path
import math,json,runpy,contextlib,io,re
root=Path(__file__).resolve().parents[1]
with contextlib.redirect_stdout(io.StringIO()):
    project=runpy.run_path(str(root/'content/build-landmarks.py'))['position']
for city in ('moscow','new-york','beijing'):
    source=root/'content'/f'water-{city}.json'
    if not source.exists():continue
    dest=root/'dist/cities'/city
    metro=json.loads((dest/'data.js').read_text().removeprefix('window.METRO=').strip().rstrip(';'))
    ids={rec[0] for rec in metro['stops']}
    d=json.loads(source.read_text())
    for r in d['routes']:
        assert re.fullmatch(r'#[a-fA-F0-9]{6}',r['color']),r['color']
        assert r['source'].startswith('https://')
        r['paths']=[[[round(v,2) for v in project(city,*p)] for p in path] for path in r.get('paths',[]) if len(path)>1]
        for s in r['stops']:
            x,y=project(city,s['lat'],s['lon']);s['x']=round(x,2);s['y']=round(y,2)
            assert all(i in ids for i in s.get('metro',[])),(s,r['id'])
    assert len({r['id'] for r in d['routes']})==len(d['routes'])
    (dest/'water-data.js').write_text('window.ATLAS_WATER='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    print(city,len(d['routes']),sum(len(r['stops']) for r in d['routes']))
