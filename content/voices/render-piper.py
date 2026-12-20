"""Generate UK English station/guide WAVs from a licensed local Piper model."""
import hashlib
import json
from pathlib import Path
import sys
import wave
from piper_tts import PiperVoice

inp, output, model=map(Path,sys.argv[1:4])
output.mkdir(parents=True,exist_ok=True)
voice=PiperVoice.load(model)
base_phonemize=voice.phonemize
overrides={
 'Southwark':'sˈʌðək', 'Holborn':'hˈəʊbən',
 'Marylebone':'mˈɑːlɪbən','Ruislip':'ɹˈaɪslɪp',
 'Loughton':'lˈaʊtən','Chiswick':'tʃˈɪzɪk',
}
replace={''.join(base_phonemize(x)[0]):y for x,y in overrides.items()}
def phonemize(text):
    result=[]
    for phonemes in base_phonemize(text):
        visible=''.join(phonemes)
        for a,b in replace.items(): visible=visible.replace(a,b)
        result.append(list(visible))
    return result
voice.phonemize=phonemize
manifest={}
for key,text in json.loads(inp.read_text()).items():
    text=text.strip()
    if not text:
        continue
    text=text if text.endswith(('.','!','?')) else text+'.'
    name=hashlib.sha256(text.encode()).hexdigest()[:16]
    out=output/(name+'.wav')
    if not out.exists():
        with wave.open(str(out),'wb') as stream:
            voice.synthesize_wav(text,stream)
    manifest[key]=str(out.resolve())
(output/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False))
print('Rendered',len(manifest))
