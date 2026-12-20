"""Generate Russian WAVs from public short-guide text with Silero Xenia v5.4."""
import hashlib,json,os,sys,wave
from pathlib import Path
import torch
from torch.package import PackageImporter
src,output,model=sys.argv[1:4]
part=int(os.environ.get('PART','0')); parts=int(os.environ.get('PARTS','1'))
out=Path(output);out.mkdir(parents=True,exist_ok=True)
torch.set_num_threads(1);torch.set_num_interop_threads(1)
m=PackageImporter(model).load_pickle('tts_models','model')
rate=24000
paths={}
for i,(k,text) in enumerate(list(json.loads(Path(src).read_text()).items())[part::parts]):
 text=text.strip()
 if not text:continue
 if text[-1] not in '.!?':text+='.'
 filename=out/(hashlib.sha256(text.encode()).hexdigest()[:16]+'.wav')
 if not filename.exists():
  y=m.apply_tts(text=text,speaker='xenia',sample_rate=rate,put_accent=True,put_stress_homo=True,put_yo=False,put_yo_homo=False,stress_single_vowel=True)
  y=y.detach().cpu().contiguous().view(-1).float()
  assert .3<=len(y)/rate<=55 and float(y.square().mean().sqrt())>.001,(k,text,len(y))
  signal=(y.clamp(-.99,.99)*32767).to(torch.int16)
  with wave.open(str(filename),'wb') as wav:
   wav.setnchannels(1);wav.setsampwidth(2);wav.setframerate(rate)
   wav.writeframes(bytes(signal.untyped_storage()))
 paths[k]=str(filename.resolve())
 if i%20==0:print(part,i+1,flush=True)
(out/'manifest.json').write_text(json.dumps(paths,ensure_ascii=False))
print(part,'recorded:',len(paths))
