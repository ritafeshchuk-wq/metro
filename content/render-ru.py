"""Render Russian atlas clips with the locally installed Silero v5.4 model.
Usage: PYTHONPATH=<torch packages> python content/render-ru.py <model.pt> narration|stations [n-workers]
"""
from pathlib import Path
import re, json, os, sys, math, subprocess, io, wave, hashlib
root=Path(__file__).resolve().parents[1]
dist=root/'dist'
files=root/'content'
mode=sys.argv[2]
speaker='xenia'
rate=24000
def js(file,prefix):
 return json.loads(file.read_text().strip().removeprefix(prefix).rstrip(';'))
def savejs(file,prefix,data):
 file.write_text(prefix+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
def encode(txt,dest,spoken,auto):
 y=model.apply_tts(text=spoken,speaker=speaker,sample_rate=rate,put_accent=auto,
     put_stress_homo=auto,put_yo=False,put_yo_homo=False,stress_single_vowel=True)
 y=y.detach().cpu().contiguous().view(-1).float()
 rms=float(y.square().mean().sqrt()); duration=len(y)/rate
 assert (duration>=.3 and rms>.001 and math.isfinite(rms)), (txt,spoken,duration,rms)
 assert duration <= (38 if auto else 12), (txt,spoken,duration)
 signal=(y.clamp(-.99,.99)*32767).to(torch.int16)
 buf=io.BytesIO()
 with wave.open(buf,'wb') as wav:
  wav.setnchannels(1);wav.setsampwidth(2);wav.setframerate(rate)
  wav.writeframes(bytes(signal.untyped_storage()))
 temp=dest.with_name(dest.stem+'.tmp.mp3')
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-threads','1','-i','pipe:0','-ac','1','-ar',str(rate),'-c:a','libmp3lame','-b:a','40k',str(temp)],input=buf.getvalue(),check=True)
 assert temp.stat().st_size>1000,temp
 temp.replace(dest)
 return duration,rms
def narrative():
 pending=[]
 for city in ('moscow','new-york','beijing'):
  names=json.loads((files/f'narration-{city}.json').read_text())
  photos=json.loads((files/f'photos-{city}.json').read_text())
  assert set(names)==set(photos),(city,set(photos)^set(names))
  folder=dist/'cities'/city
  mp3=folder/'voice'/'landmarks'
  mp3.mkdir(exist_ok=True,parents=True)
  entries={}
  for k,raw in names.items():
   assert re.fullmatch(r'[a-z0-9-]+',k)
   assert not re.search(r'\+(?![АЕЁИОУЫЭЮЯаеёиоуыэюя])',raw),(city,k,raw)
   hash=hashlib.sha256(raw.encode()).hexdigest()[:8]
   full=mp3/f'{k}-{hash}.mp3'
   pending.append((city+':'+k,full,raw,True))
   entries[k]={'file':full.relative_to(folder).as_posix(),'text':raw.replace('+','')}
  yield entries,folder,pending
def station_data():
 folder=dist/'cities'/'moscow'
 canon=js(folder/'data.js','window.METRO=')['stops']
 table=js(folder/'voices-ru.js','window.MOS_VOICES=window.MOS_VOICES||{};window.MOS_VOICES.ru=')
 entries={}
 for path in sorted(files.glob('stress-lines*.json')):
  entries.update(json.loads(path.read_text()))
 enforce=json.loads((files/'stress-overrides.json').read_text())
 entries.update(enforce)
 stop_ids={s[0] for s in canon}; assert set(table['clips'])==stop_ids
 names={table['clips'][s[0]]:s[3] for s in canon}
 missing=set(names.values())-entries.keys()
 assert not missing,missing
 paths=[]
 meta={}
 for clip,name in sorted(names.items()):
  spoken=entries[name]
  assert not re.search(r'\+(?![АЕЁИОУЫЭЮЯаеёиоуыэюя])',spoken),(name,spoken)
  folder.joinpath('voice','ru').mkdir(exist_ok=True,parents=True)
  dest=folder/'voice'/'ru'/f'{clip}.mp3'
  paths.append((name,dest,spoken,False))
  meta[name]=spoken
 return folder,paths,meta
def render(paths):
 total=len(paths)
 for i,(name,full,raw,auto) in enumerate(paths,1):
  seconds,rms=encode(name,full,raw,auto)
  if i<=5 or i%25==0 or i==total:print(i,total,name,raw,round(seconds,2),round(rms,3),flush=True)
if __name__=='__main__':
 import torch
 from torch.package import PackageImporter
 torch.set_num_threads(int(os.getenv('ATLAS_TORCH_THREADS','2')))
 torch.set_num_interop_threads(1)
 model=PackageImporter(sys.argv[1]).load_pickle('tts_models','model')
 if mode=='narration':
  tasks=list(narrative())
  render(tasks[-1][2])
  for entries,folder,_ in tasks:savejs(folder/'narration-data.js','window.ATLAS_NARRATION=',entries)
 elif mode=='stations':
  folder,queue,meta=station_data()
  only=set(sys.argv[3:]);render([item for item in queue if not only or item[0] in only])
  (files/'stress-ru-final.json').write_text(json.dumps(meta,sort_keys=True,ensure_ascii=False,indent=2)+'\n')
 else:raise ValueError(mode)
