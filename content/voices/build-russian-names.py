"""Generate Russian names for New York and Beijing from the actual atlas labels.

python content/voices/build-russian-names.py --prepare /tmp/names.json
Use render-silero-ru-json.py with that file, Model v5.4 and separate output directories
per PART (0..PARTS-1). Then pass all manifests to --pack.
"""
import argparse,json,re,subprocess,wave
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
RATE=24000
CITIES=('new-york','beijing')
ONES=['','один','два','три','четыре','пять','шесть','семь','восемь','девять']
TEENS=['десятый','одиннадцатый','двенадцатый','тринадцатый','четырнадцатый','пятнадцатый','шестнадцатый','семнадцатый','восемнадцатый','девятнадцатый']
ORD=['','первый','второй','третий','четвёртый','пятый','шестой','седьмой','восьмой','девятый']
TENS=['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто']
ORD_TENS=['','','двадцатый','тридцатый','сороковой','пятидесятый','шестидесятый','семидесятый','восьмидесятый','девяностый']
HUNDREDS=['','сто','двести']
ORD_HUNDREDS=['','сотый','двухсотый']
SPECIAL={
 'new-york':{
  'Таймс-сквер':'Т+аймс-скв+ер','57-я улица / 7-я авеню':'пятьдесят седьм+ая улица, седьм+ая ав+еню',
  '34-я улица-Хадсон-Ярдс':'тридцать четвёртая улица, Х+адсон-Ярдс',
  'Лексингтон ав. / 63-я улица':'Л+ексингтон ав+еню, шестьдесят третья улица',
  'Хаустон ул.':'Х+аустон улица','Канал ул.':'Кан+ал улица','Пенн-стейшн':'Пенн-ст+ейшн',
  'Бруклин-Бридж-Сити-Холл':'Бр+уклин-Бр+идж, С+ити-Х+олл',
 },
 'beijing':{
  'Бэйтучэн':'Бэйтуч+эн','Дахунмэнь':'Дахунм+энь','Ванфуцзин':'Ванфуцз+ин','Сидань':'Сид+ань',
  'Тяньаньмэнь-Запад':'Тяньаньм+энь, З+апад','Тяньаньмэнь-Восток':'Тяньаньм+энь, Вост+ок',
  'Парк развлечений Бацзяо':'Парк развлеч+ений Бацзя+о','Гомао':'Гом+ао','Сичжимэнь':'Сичжим+энь',
  'Бэйсиньцяо':'Бэйсиньця+о','Хэхуа':'Хэху+а','Цяньмэнь':'Цяньм+энь','Дунчжимэнь':'Дунчжим+энь',
  'Шоуду, терминал 3':'Шоуд+у, терминал тр+етий','Шоуду, терминал 2':'Шоуд+у, терминал втор+ой',
  'Дасин':'Дас+ин','Ихэюань':'Ихэю+ань','Олимпийский парк':'Олимп+ийский парк',
 }
}

def ordinal(n,female):
    assert 1<=n<=299
    h,v=divmod(n,100)
    ans=HUNDREDS[h] if v else ''
    if v>=20:
        t,u=divmod(v,10)
        pair=[TENS[t],ORD[u]] if u else [ORD_TENS[t]]
    elif v>=10: pair=[TEENS[v-10]]
    elif v: pair=[ORD[v]]
    else: pair=[ORD_HUNDREDS[h]]
    if female:
        w=pair[-1]
        pair[-1]='третья' if w=='третий' else w[:-2]+'ая'
    return ' '.join(x for x in [ans,*pair] if x)

def speak(city,n):
    if n in SPECIAL[city]:return SPECIAL[city][n]
    if city=='new-york':
        n=re.sub(r'\b(\d+)[–—-](\d+)-я\b',lambda m:ordinal(int(m[1]),True)+' и '+ordinal(int(m[2]),True),n)
        n=re.sub(r'\b(\d+)-(я|й)\b',lambda m:ordinal(int(m[1]),m[2]=='я'),n)
        for a,b in {'ул.':'улица','ав.':'авеню','пл.':'площадь','пкв.':'парквей'}.items():n=n.replace(a,b)
        n=re.sub(r'\b([HIJMNPUX])\b',lambda m:{'H':'эйч','I':'ай','J':'джей','M':'эм','N':'эн','P':'пи','U':'ю','X':'икс'}[m[1]],n)
        n=n.replace(' / ', ', ').replace('улица-','улица, ').replace('авеню-','авеню, ')
    assert not re.search(r'[0-9A-Za-z]',n),(city,n)
    return n

def read(p):return json.loads(Path(p).read_text())
def stops(city):
    f=ROOT/'docs/cities'/city/'data.js'
    return json.loads(f.read_text().split('=',1)[1].strip().rstrip(';'))['stops']

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--prepare',type=Path)
    mode.add_argument('--pack',nargs='+',type=Path)
    args=parser.parse_args()
    pairs={city:{s[0]:speak(city,s[3]) for s in stops(city)} for city in CITIES}
    if args.prepare:
        # Partition renderer jobs by unique script text; identical labels share a clip.
        args.prepare.write_text(json.dumps({s:s for p in pairs.values() for s in p.values()},ensure_ascii=False))
        return
    files={}
    for path in args.pack: files.update(read(path))
    for city,items in pairs.items():
        dest=ROOT/'docs/cities'/city
        out=dest/'russian-name-audio'
        out.mkdir(exist_ok=True)
        chunk=bytearray()
        serial=0
        by_text={}
        def target():return out/f'names-{serial:02d}.mp3'
        def flush():
            if not chunk:return
            p=target()
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libmp3lame','-b:a','32k',str(p)],input=chunk,check=True)
            measured=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(p)]))
            assert abs(measured-len(chunk)/(RATE*2))<.15
            chunk.clear()
        for spoken in dict.fromkeys(items.values()):
            with wave.open(files[spoken],'rb') as clip:
                assert (clip.getnchannels(),clip.getsampwidth(),clip.getframerate())==(1,2,RATE)
                data=clip.readframes(clip.getnframes())
            if len(chunk)+len(data)>RATE*2*40:
                flush();serial+=1
            start=len(chunk)/(RATE*2)
            chunk.extend(data)
            end=len(chunk)/(RATE*2)
            chunk.extend(b'\x00'*(RATE//4*2))
            by_text[spoken]=[str(target().relative_to(dest)),round(start,3),round(end,3)]
        flush()
        cues={id:by_text[spoken] for id,spoken in items.items()}
        (dest/'russian-name-data.js').write_text('window.ATLAS_RUSSIAN_NAMES='+json.dumps(cues,ensure_ascii=False,separators=(',',':'))+';\n')
        print(city,len(cues),'cards',len(by_text),'unique recordings',serial+1,'files')
if __name__=='__main__':main()
