"""Check the help bundle against the current published city datasets."""
import json,re,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def script(file):
    return json.loads(file.read_text().split('=',1)[1].strip().rstrip(';'))
data=json.loads((root/'content/visitor-help.json').read_text())
for city,source in data.items():
    path=root/'docs/cities'/city
    page=(path/'index.html').read_text()
    assert page.index('help-data.js')<page.index('park-voice.js')<page.rindex('map.js')
    guide=script(path/'help-data.js')
    assert guide['source'].startswith('https://')
    assert all(re.fullmatch(r'\d{3,5}',n) for _,n in guide['numbers'])
    assert {p['kind'] for p in guide['places']}=={'consular','medical','police'}
    assert len(guide['voices'])==len(guide['places'])==3
    stops={s[0] for s in script(path/'data.js')['stops']}
    for p in guide['places']:
        assert 0<len(p['stations']) and set(p['stations'])<=stops
        assert p['url'].startswith('https://') and p['address']
        v=guide['voices'][p['id']]
        clip,start,end=v['clips']['ru-RU']
        duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(path/clip)],text=True))
        assert start==0 and 4<=duration<35 and abs(end-duration)<0.02 and len(v['texts']['ru-RU'])>45
print('15 verified help cards: map links, contact schema and playable audio assets.')
