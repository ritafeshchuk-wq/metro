"""Render localized offline WAVs with one inference thread per process."""
import hashlib,json,sys,wave
from pathlib import Path
import piper_tts
import onnxruntime as ort
inp,out,model=map(Path,sys.argv[1:4])
out.mkdir(parents=True,exist_ok=True)
# PiperVoice accepts its regular models; cap ONNX thread pools to avoid
# oversubscription when rendering several cities on one builder.
old=ort.InferenceSession
def session(*args,**kw):
    if kw.get('sess_options') is None and len(args)<2:
        opt=ort.SessionOptions();opt.intra_op_num_threads=1;opt.inter_op_num_threads=1
        kw['sess_options']=opt
    return old(*args,**kw)
ort.InferenceSession=session
voice=piper_tts.PiperVoice.load(model)
manifest={}
for key,text in json.loads(inp.read_text()).items():
    text=text.strip()
    if not text.endswith(('.', '!', '?', '؟')):text+='.'
    path=out/(hashlib.sha256(text.encode()).hexdigest()[:20]+'.wav')
    if not path.exists():
        with wave.open(str(path),'wb') as wav:voice.synthesize_wav(text,wav)
    manifest[key]=str(path.resolve())
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False))
print('Rendered or reused',len(manifest))
