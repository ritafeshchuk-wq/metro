"""Render short local audio from Supertonic 3, using the official sherpa-onnx export."""
import hashlib,json,os,sys,wave
from pathlib import Path
from array import array
import sherpa_onnx

lang,source,output,model=sys.argv[1:5]
folder=Path(model)
out=Path(output);out.mkdir(parents=True,exist_ok=True)
part=int(os.environ.get('PART','0')); parts=int(os.environ.get('PARTS','1'))
steps=int(os.environ.get('STEPS','5'))
def m(x):return str(folder/x)
cfg=sherpa_onnx.OfflineTtsSupertonicModelConfig(
 duration_predictor=m('duration_predictor.int8.onnx'),text_encoder=m('text_encoder.int8.onnx'),
 vector_estimator=m('vector_estimator.int8.onnx'),vocoder=m('vocoder.int8.onnx'),
 tts_json=m('tts.json'),unicode_indexer=m('unicode_indexer.bin'),voice_style=m('voice.bin'))
tts=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(supertonic=cfg,num_threads=1,provider='cpu')))
gen=sherpa_onnx.GenerationConfig()
gen.sid=0;gen.num_steps=steps;gen.speed=.97;gen.extra={'lang':lang}
result={}
for key,text in list(json.loads(Path(source).read_text()).items())[part::parts]:
    if not text.strip():continue
    dest=out/(hashlib.sha256((lang+str(steps)+text).encode()).hexdigest()[:16]+'.wav')
    if not dest.exists():
        a=tts.generate(text,gen)
        if not a.samples:raise ValueError(key)
        pcm=array('h',(max(-32768,min(32767,round(x*32767))) for x in a.samples)).tobytes()
        with wave.open(str(dest),'wb') as f:
            f.setnchannels(1);f.setsampwidth(2);f.setframerate(a.sample_rate);f.writeframes(pcm)
    result[key]=str(dest.resolve())
(out/'manifest.json').write_text(json.dumps(result,ensure_ascii=False))
print(lang,'recorded:',len(result))
