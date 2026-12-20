"""Render Russian London/Seoul station names using the same Xenia voice as Moscow."""
import json,re,sys,os,wave
from pathlib import Path
import torch
from torch.package import PackageImporter
from num2words import num2words
from hashlib import sha256
locale,model_path,out=sys.argv[1:4]
p=Path('docs/cities',locale,'data.js')
records=json.loads(p.read_text().split('=',1)[1].strip().rstrip(';'))['stops']
out=Path(out);out.mkdir(parents=True,exist_ok=True)
torch.set_num_threads(1);torch.set_num_interop_threads(1)
model=PackageImporter(model_path).load_pickle('tts_models','model')
rate=24000
known={
 'london':{
  'Бейкер-стрит':'Б+ейкер-стр+ит','Бонд-стрит':'Б+онд-стр+ит','Вестминстер':'Вестм+инстер',
  'Хампстед':'Х+ампстед','Лестер-сквер':'Л+естер-скв+ер','Пикадилли-сёркус':'Пикад+илли-сёркус',
  'Оксфорд-сёркус':'+Оксфорд-сёркус','Чаринг-Кросс':'Ч+аринг-Кр+осс','Гайд-Парк-Корнер':'Г+айд-П+арк-К+орнер',
  'Сент-Полс':'Сент-П+олс','Тауэр-Хилл':'Т+ауэр-Х+илл','Ватерлоо':'Ватерл+оо',
  'Чизик-Парк':'Ч+изик-П+арк','Глостер-Роуд':'Гл+остер-Р+оуд','Грин-парк':'Гр+ин-п+арк',
  'Норт-Гринвич':'Н+орт-Гр+инвич','Холборн':'Х+олборн','Мургейт':'М+ургейт',
  'Кингс-Кросс — Сент-Панкрас':'К+ингс-Кр+осс — Сент-П+анкрас',
  'Хитроу, терминал 4':'Х+итроу, термин+ал четвёртый','Хитроу, терминал 5':'Х+итроу, термин+ал п+ятый',
  'Хитроу, терминалы 2 и 3':'Х+итроу, термин+алы два и три',
  'Саутуарк':'С+аутуарк','Уэмбли-Парк':'У+эмбли-П+арк'
 },
 'seoul':{
  'Сеульский вокзал':'Се+ульский вокз+ал','Сеульский лес':'Се+ульский л+ес','Аэропорт Кимпхо':'Аэроп+орт Кимпх+о',
  'Аэропорт Инчхон, терминал 1':'Аэроп+орт Инчх+он, термин+ал п+ервый',
  'Аэропорт Инчхон, терминал 2':'Аэроп+орт Инчх+он, термин+ал втор+ой',
  'Чамсиль':'Чамс+иль','Каннам':'Канн+ам','Кёнбоккун':'Кёнбокк+ун','Мёндон':'Мёнд+он',
  'Тондэмун':'Тондэм+ун','Синчхон':'Синчх+он','Мэрия':'М+эрия','Кванхвамун':'Кванхвам+ун',
  'Ёыйдо':'Ёыйд+о','Ттуксом':'Ттукс+ом','Инчхон':'Инчх+он',
  'Чонно 3-га':'Чонн+о самг+а','Чонно 5-га':'Чонн+о ог+а',
  'Ыльджиро3ка':'Ыльджир+о самг+а','Ыльджиро4ка':'Ыльджир+о саг+а',
  '4.19минджумёджи':'Кладбище революции девятнадцатого апреля'
 }
}[locale]
part=int(os.environ.get('PART','0')); parts=int(os.environ.get('PARTS','1'))
manifest={}
for i,s in enumerate(records[part::parts]):
    key,name=s[0],s[3]
    text=known.get(name,name)
    assert not re.search(r'\+(?![АЕЁИОУЫЭЮЯаеёиоуыэюя])',text),text
    text=re.sub(r'\b\d+\b',lambda m:num2words(int(m[0]),lang='ru'),text)
    text=text.replace('·',', ').replace('ёыд','ёыйд')
    filename=out/(sha256(text.encode()).hexdigest()[:16]+'.wav')
    if not filename.exists():
        auto='+' not in text
        y=model.apply_tts(text=text+'.',speaker='xenia',sample_rate=rate,put_accent=auto,
           put_stress_homo=auto,put_yo=False,put_yo_homo=False,stress_single_vowel=True)
        y=y.detach().cpu().contiguous().view(-1).float()
        assert .28<=len(y)/rate<=12 and float(y.square().mean().sqrt())>.001,(key,text,len(y))
        signal=(y.clamp(-.99,.99)*32767).to(torch.int16)
        with wave.open(str(filename),'wb') as wav:
            wav.setnchannels(1);wav.setsampwidth(2);wav.setframerate(rate)
            wav.writeframes(bytes(signal.untyped_storage()))
    manifest[key]=str(filename.resolve())
    if i%50==0:print(locale,part,i+1,len(records[part::parts]),text,flush=True)
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False))
print(locale,part,'recorded:',len(manifest))
