"""Compile station history cards and Russian spoken text from verified per-city inputs."""
from datetime import date
from pathlib import Path
import hashlib, json, re, sys
root=Path(__file__).resolve().parents[1]
dist=root/'docs'
cities=('moscow','new-york','beijing')
MONTHS=('января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря')
CARD_ONES=' ноль один два три четыре пять шесть семь восемь девять'.strip().split()
CARD_TENS={20:'двадцать',30:'тридцать',40:'сорок',50:'пятьдесят',60:'шестьдесят',70:'семьдесят',80:'восемьдесят',90:'девяносто'}
CARD_HUNDREDS={100:'сто',200:'двести',300:'триста',400:'четыреста',500:'пятьсот',600:'шестьсот',700:'семьсот',800:'восемьсот',900:'девятьсот'}
ORD_ONES=['нулев','перв','втор','треть','четвёрт','пят','шест','седьм','восьм','девят','десят','одиннадцат','двенадцат','тринадцат','четырнадцат','пятнадцат','шестнадцат','семнадцат','восемнадцат','девятнадцат']
ORD_TENS={20:'двадцат',30:'тридцат',40:'сороков',50:'пятидесят',60:'шестидесят',70:'семидесят',80:'восьмидесят',90:'девяност'}
ORD_HUNDREDS={100:'сот',200:'двухсот',300:'трёхсот',400:'четырёхсот',500:'пятисот',600:'шестисот',700:'семисот',800:'восьмисот',900:'девятисот'}
def ordinal(n,gen=False):
    end='ого' if gen else 'ом'
    if n==0:return ORD_ONES[0]+end
    if n==3:return 'третьего' if gen else 'третьем'
    if 0<n<20:return ORD_ONES[n]+end
    if n<100:
        if n in ORD_TENS:return ORD_TENS[n]+end
        return CARD_TENS[n//10*10]+' '+ordinal(n%10,gen)
    if n<1000:
        if n in ORD_HUNDREDS:return ORD_HUNDREDS[n]+end
        return CARD_HUNDREDS[n//100*100]+' '+ordinal(n%100,gen)
    if n==2000:return 'двухтысячн'+end
    if n==1000:return 'тысячн'+end
    if 1000<n<3000:return ('тысяча ' if n<2000 else 'две тысячи ')+ordinal(n%1000,gen)
    raise ValueError(n)
TEENS='десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split()
GEN_ONES='нуля одного двух трёх четырёх пяти шести семи восьми девяти'.split()
GEN_TENS={20:'двадцати',30:'тридцати',40:'сорока',50:'пятидесяти',60:'шестидесяти',70:'семидесяти',80:'восьмидесяти',90:'девяноста'}
def cardinal(n,gen=False):
    if 0<=n<10:return (GEN_ONES if gen else CARD_ONES)[n]
    if n<20:
        word=TEENS[n-10]
        return word[:-1]+'и' if gen else word
    if n<100:
        word=(GEN_TENS if gen else CARD_TENS)[n//10*10]
        return word+(' '+cardinal(n%10,gen) if n%10 else '')
    if n<1000 and not gen:
        return CARD_HUNDREDS[n//100*100]+(' '+cardinal(n%100) if n%100 else '')
    raise ValueError(n)
def ordinal_feminine(n):
    if n<20:return 'третья' if n==3 else ORD_ONES[n]+'ая'
    if n in ORD_TENS:return ORD_TENS[n]+'ая'
    return CARD_TENS[n//10*10]+' '+ordinal_feminine(n%10)
def normalize_spoken(text):
    """Expand data-derived numbers before synthesis; reject unhandled speech tokens."""
    text=re.sub(r'\bТу-(\d+)\b',lambda m:'Ту '+cardinal(int(m[1])),text)
    text=re.sub(r'\b(в) (\d{4}) году\b',lambda m:m[1]+' '+ordinal(int(m[2]))+' году',text)
    text=re.sub(r'\b(\d+)-я\b',lambda m:ordinal_feminine(int(m[1])),text)
    def depth(m):
        number=int(m[1])
        return 'около '+cardinal(number,True)+(' метра' if number%10==1 and number%100!=11 else ' метров')
    text=re.sub(r'\bоколо (\d+) метр(?:ов|а)\b',depth,text)
    text=re.sub(r'\b(линии) (\d+)\b',r'\1 номер \2',text)
    text=re.sub(r'\bномер (\d+)\b',lambda m:'номер '+cardinal(int(m[1])),text)
    text=re.sub(r'\bза МКАД(?:ом)?\b','за Московской кольцевой автодорогой',text)
    text=re.sub(r'\bМКАД\b','эм ка а дэ',text)
    text=re.sub(r'\bБКЛ\b','бэ ка эл',text)
    text=re.sub(r'\s*/\s*',', ',text)
    if re.search(r'[\dA-Za-z]|(?<!\w)[А-ЯЁ]{2,}(?!\w)',text):
        raise ValueError(f'Unexpanded spoken token: {text}')
    return text
def dated(raw):
    raw=str(raw or '').strip()
    if not raw:return '', 'Дата открытия уточняется.', ''
    if re.fullmatch(r'\d{4}',raw):
        return raw,'Открытие: '+raw+' год.','Открылась в '+ordinal(int(raw))+' году.'
    if re.fullmatch(r'\d{4}-\d{2}-\d{2}',raw):
        d=date.fromisoformat(raw); pretty=f'{d.day} {MONTHS[d.month-1]} {d.year} года.'
        return raw,'Открытие: '+pretty,'Открылась '+ordinal(d.day,True)+' '+MONTHS[d.month-1]+' '+ordinal(d.year,True)+' года.'
    raise ValueError(raw)
def jsondata(path):return json.loads(path.read_text(encoding='utf-8'))
def readjs(path):return json.loads(path.read_text(encoding='utf-8').partition('=')[2].strip().rstrip(';'))
def sentence(s):
    s=str(s or '').strip()
    return s if not s or s[-1] in '.!?…' else s+'.'
def url(u):
    v=str(u or '')
    if not v.startswith('https://'):raise ValueError(v)
    return v
def build_city(city,allow_partial=False):
    folder=dist/'cities'/city
    if not (files:=root/'content'/f'station-history-{city}.json').exists():return None
    data=jsondata(files)
    defs=readjs(folder/'data.js')
    featured_path=root/'content'/f'station-history-featured-{city}.json'
    featured=jsondata(featured_path) if featured_path.exists() else {}
    ids={s[0] for s in defs['stops']}
    if set(data)!=ids and not allow_partial: raise AssertionError((city,'missing',sorted(ids-data.keys()),'extra',sorted(data.keys()-ids)))
    entries={}
    for s in defs['stops']:
        sid,name=s[0],s[3]
        if sid not in data:continue
        row=data[sid]
        if isinstance(row,list):
            opening,fact,source,*notes=row
            row={'opening':opening,'fact':fact,'source':source,'openingNote':notes[0] if notes else ''}
        opening,openingLabel,openingVoice=dated(row.get('opening'))
        detail=featured.get(sid,featured.get(name))
        fact=sentence(detail['fact'] if detail else row['fact'])
        assert fact and len(fact)<420,(sid,fact)
        note=row.get('openingNote') or ''
        # A note about whose opening date is shown remains available next to the exact date.
        spoken=' '.join(v for v in (sentence(row.get('openingSpoken')) or openingVoice or 'Точная дата открытия уточняется.',fact) if v)
        spoken=normalize_spoken(spoken)
        digest=hashlib.sha256(spoken.encode()).hexdigest()[:9]
        entries[sid]={'opening':opening,'openingLabel':openingLabel,'openingNote':note,'fact':fact,'source':url(row['source']),
                'factSource':url(detail['source']) if detail else url(row['factSource']) if row.get('factSource') else '',
                'file':f'voice/history/{digest}.mp3','spoken':spoken}
    folder.joinpath('voice/history').mkdir(parents=True,exist_ok=True)
    (folder/'station-history-data.js').write_text('window.ATLAS_STATION_HISTORY='+json.dumps(entries,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    count=sum(bool(x['opening']) for x in entries.values())
    print(city,len(entries),'dates',count,'featured',sum(k in featured or n in featured for k,_,_,n,*_ in defs['stops']),flush=True)
    return entries
if __name__=='__main__':
    args=[i for i in sys.argv[1:] if not i.startswith('--')] or list(cities)
    for city in args:build_city(city,'--allow-partial' in sys.argv)
