"""Consolidate previously rendered station clips when two stories have identical wording."""
from pathlib import Path
import json,re,shutil,sys
root=Path(__file__).resolve().parents[1]
for city in sys.argv[1:]:
 folder=root/'docs/cities'/city
 p=folder/'station-history-data.js'
 data=json.loads(p.read_text().partition('=')[2].strip().rstrip(';'))
 originals=set()
 for row in data.values():
  old=folder/row['file']
  hash=re.search(r'-([a-f0-9]{9})\.mp3$',old.name)
  if not hash:continue
  assert old.is_file(),old
  new=old.parent/(hash[1]+'.mp3')
  if not new.exists():shutil.copyfile(old,new)
  row['file']=new.relative_to(folder).as_posix()
  originals.add(old)
 if originals:
  p.write_text('window.ATLAS_STATION_HISTORY='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
  for path in originals:path.unlink()
 print(city,len(data),'entries',len({r['file'] for r in data.values()}),'unique recordings')
