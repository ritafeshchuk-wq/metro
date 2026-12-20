"""Render cached station stories in parallel using the same Russian Silero voice as the atlas.
Usage: PYTHONPATH=<torch> python content/render-station-history.py <model.pt> <workers> [city...]
"""
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
import hashlib,io,json,math,os,re,subprocess,sys,wave
root=Path(__file__).resolve().parents[1]
dist=root/'docs'
rate=24000
os.environ.setdefault('OMP_NUM_THREADS','1')
os.environ.setdefault('MKL_NUM_THREADS','1')
def initialize(path):
 global torch,model
 import torch
 from torch.package import PackageImporter
 torch.set_num_threads(1);torch.set_num_interop_threads(1)
 model=PackageImporter(path).load_pickle('tts_models','model')
def task(job):
 file,words=job
 file=Path(file)
 if file.exists() and file.stat().st_size>1000:return 'cached'
 audio=model.apply_tts(text=words,speaker='xenia',sample_rate=rate,put_accent=True,put_stress_homo=True,put_yo=False,put_yo_homo=False,stress_single_vowel=True)
 y=audio.detach().cpu().contiguous().view(-1).float(); n=len(y); rms=float(y.square().mean().sqrt())
 if not .003<rms<.6 or not .8<n/rate<35:
  raise RuntimeError(f'Bad signal: {file} {n/rate:.2f} {rms:.4f} {words}')
 signal=(y.clamp(-.99,.99)*32767).to(torch.int16)
 buf=io.BytesIO()
 with wave.open(buf,'wb') as wav:
  wav.setnchannels(1);wav.setsampwidth(2);wav.setframerate(rate)
  wav.writeframes(bytes(signal.untyped_storage()))
 temp=file.with_name(file.stem+'.tmp.mp3')
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-threads','1','-i','pipe:0','-ac','1','-ar',str(rate),'-c:a','libmp3lame','-b:a','32k',str(temp)],input=buf.getvalue(),check=True)
 if temp.stat().st_size<1600:raise AssertionError(temp)
 temp.replace(file)
 return f'{file.name}: {n/rate:.2f}s'
def readjs(path):return json.loads(path.read_text().strip().partition('=')[2].rstrip(';'))
def build_jobs(cities):
 names=json.loads((root/'content/stress-ru-final.json').read_text())
 exact={n.lower():stress.lower() for n,stress in names.items() if '+' in stress and len(n)>4 and re.fullmatch('[А-Яа-яЁё -]+',n)}
 pattern=re.compile(r'(?<![А-Яа-яЁё+])(?:'+'|'.join(re.escape(s) for s in sorted(exact,key=len,reverse=True))+r')(?![А-Яа-яЁё])',re.I)
 pending={}
 for city in cities:
  folder=dist/'cities'/city
  data=readjs(folder/'station-history-data.js')
  for row in data.values():
   if 'spoken' not in row:
    continue
   words=row['spoken']
   if city=='moscow':words=pattern.sub(lambda m:exact[m[0].lower()],words)
   path=folder/row['file'];pending.setdefault(path,words)
 return list(pending.items())
if __name__=='__main__':
 model_path=str(Path(sys.argv[1]).resolve());workers=int(sys.argv[2]);cities=sys.argv[3:] or ['moscow','new-york','beijing']
 jobs=build_jobs(cities); assert jobs
 print('Jobs:',len(jobs),'workers:',workers,'cities:',cities,flush=True)
 with ProcessPoolExecutor(max_workers=workers,mp_context=get_context('spawn'),initializer=initialize,initargs=(model_path,)) as pool:
  for i,done in enumerate(pool.map(task,jobs,chunksize=3),1):
   if i<=3 or i%50==0 or i==len(jobs):print(i,len(jobs),done,flush=True)
 for file,_ in jobs:assert file.stat().st_size>1000
 for city in cities:
  folder=dist/'cities'/city;d=readjs(folder/'station-history-data.js')
  for row in d.values():row.pop('spoken',None)
  (folder/'station-history-data.js').write_text('window.ATLAS_STATION_HISTORY='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
