"""Append city-language recordings to a Russian shopping or exhibition guide.

Run --prepare DIR, generate WAV manifests with render-piper.py,
render-supertonic.py and render-matcha-zh.py, then run
--pack CITY=MANIFEST ... after the Russian build. Use --layer exhibition
for exhibition guides; the default is shopping.
"""
import argparse,json,subprocess
import sys
from array import array
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
LOCALES={'london':'en-GB','new-york':'en-US','beijing':'zh-CN','seoul':'ko-KR'}
RATE=24000

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--layer',choices=('shopping','exhibition'),default='shopping')
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--prepare',type=Path)
    mode.add_argument('--pack',nargs='+')
    args=parser.parse_args()
    narration=json.loads((ROOT/'content'/f'{args.layer}-local-narration.json').read_text())
    js_key={'shopping':'ATLAS_SHOPPING','exhibition':'ATLAS_EXHIBITIONS'}[args.layer]
    assert set(narration)==set(LOCALES)
    if args.prepare:
        args.prepare.mkdir(exist_ok=True,parents=True)
        for city,text in narration.items():
            (args.prepare/(city+'.json')).write_text(json.dumps(text,ensure_ascii=False))
        return
    manifests=dict(part.split('=',1) for part in args.pack)
    assert set(manifests)==set(LOCALES)
    for city,locale in LOCALES.items():
        dest=ROOT/'docs/cities'/city
        p=dest/f'{args.layer}-data.js'
        guide=json.loads(p.read_text().split('=',1)[1].strip().rstrip(';'))
        voices=guide['voices']
        text=narration[city]
        rendered=json.loads(Path(manifests[city]).read_text())
        assert set(voices)==set(text)==set(rendered),city
        audio=bytearray()
        filename=f'{args.layer}-local.mp3'
        for pid,t in text.items():
            samples=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',rendered[pid],'-f','s16le','-ac','1','-ar',str(RATE),'pipe:1'])
            assert 3<len(samples)/(RATE*2)<40,(city,pid)
            if args.layer=='exhibition':
                # Leave headroom for peaks introduced by lossy MP3 encoding.
                pcm=array('h',samples)
                if sys.byteorder!='little': pcm.byteswap()
                peak=max(map(abs,pcm))
                if peak>26000:
                    pcm=array('h',(round(x*26000/peak) for x in pcm))
                    if sys.byteorder!='little': pcm.byteswap()
                    samples=pcm.tobytes()
            start=len(audio)/(RATE*2)
            audio.extend(samples)
            end=len(audio)/(RATE*2)
            audio.extend(b'\x00'*(RATE//4*2))
            v=voices[pid]
            v['texts'][locale]=t
            v['clips'][locale]=[filename,round(start,3),round(end,3)]
        f=dest/filename
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ac','1','-ar',str(RATE),'-i','pipe:0','-c:a','libmp3lame','-b:a','32k',str(f)],input=audio,check=True)
        measured=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(f)]))
        assert abs(measured-len(audio)/(RATE*2))<.15
        p.write_text(f'window.{js_key}='+json.dumps(guide,ensure_ascii=False,separators=(',',':'))+';\n')
        print(city,locale,len(text),'local recordings',round(measured,1),'sec')

if __name__=='__main__':main()
