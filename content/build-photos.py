"""Build the local thumbnail manifest for licensed Wikimedia Commons photographs."""
from pathlib import Path
import json,re
root=Path(__file__).resolve().parents[1]
for city in ('moscow','new-york','beijing'):
    source=root/'content'/f'photos-{city}.json'
    if not source.exists():continue
    dest=root/'dist/cities'/city
    from_data=json.loads((dest/'landmark-data.js').read_text().strip().removeprefix('window.ATLAS_PLACES=').rstrip(';'))
    ids={row['id'] for row in from_data}
    recs=json.loads(source.read_text())
    for id,row in recs.items():
        assert id in ids and re.fullmatch(r'photos/[a-zA-Z0-9._-]+\.(?:webp|jpg|jpeg|png)',row['file']), (id,row)
        image=dest/row['file'];assert image.is_file() and image.stat().st_size>500, (id,row['file'])
        assert row['source'].startswith('https://') and row['license'] and row['author'], (id,row)
        if row.get('licenseUrl'):assert row['licenseUrl'].startswith('https://')
    (dest/'photos-data.js').write_text('window.ATLAS_PHOTOS='+json.dumps(recs,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    print(city,len(recs))
