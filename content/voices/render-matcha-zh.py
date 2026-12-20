"""Generate Mandarin narration with sherpa-onnx Matcha and DataBaker voice."""
from pathlib import Path
import json,sys,wave,hashlib
from array import array
import sherpa_onnx as sh

src,output,model,vocoder=map(Path,sys.argv[1:5])
output.mkdir(parents=True,exist_ok=True)
cfg=sh.OfflineTtsMatchaModelConfig(acoustic_model=str(model/'model-steps-3.onnx'),vocoder=str(vocoder),lexicon=str(model/'lexicon.txt'),tokens=str(model/'tokens.txt'),dict_dir=str(model/'dict'))
tts=sh.OfflineTts(sh.OfflineTtsConfig(model=sh.OfflineTtsModelConfig(matcha=cfg,num_threads=2,provider='cpu'),rule_fsts=','.join(str(model/n) for n in ('phone.fst','date.fst','number.fst'))))
out={}
for key,text in json.loads(src.read_text()).items():
    path=output/(hashlib.sha256(text.encode()).hexdigest()[:16]+'.wav')
    snd=tts.generate(text,sid=0,speed=1.0)
    assert len(snd.samples)>16000,(key,text)
    pcm=array('h',(max(-32768,min(32767,round(x*32767))) for x in snd.samples)).tobytes()
    with wave.open(str(path),'wb') as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(snd.sample_rate);f.writeframes(pcm)
    out[key]=str(path.resolve())
(output/'manifest.json').write_text(json.dumps(out))
print(len(out),'Mandarin recordings')
