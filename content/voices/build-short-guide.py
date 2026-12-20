"""Generate factual offline station summaries from verified atlas data and existing clips."""
import json,re,sys
from pathlib import Path
from num2words import num2words

base=Path('docs/cities')
work=Path(sys.argv[1])
work.mkdir(parents=True,exist_ok=True)
langs={'london':['ru-RU','en-GB'],'seoul':['ru-RU','ko-KR']}
bank={
 'ru-RU':{'labyrinth':'На станции есть свой лабиринт художника Марка Уоллинджера. Попробуй найти его на стене.', 'single':'На этой станции останавливаются поезда одной линии.', 'change':'Здесь можно пересесть на другую линию.', 'neighbor':'Одна из соседних станций.', 'two':'Две соседние станции.', 'place':'А вот что можно посмотреть поблизости.', 'ground':'Платформа находится на уровне земли.', 'high':'Это надземная станция.', 'tunnel':'Платформа находится под землёй.'},
 'en-GB':{'labyrinth':'This station has its own labyrinth artwork by Mark Wallinger. See if you can find it.', 'single':'This station is served by one Underground line.', 'change':'You can change lines here.', 'neighbor':'One of the neighbouring stations.', 'two':'Two neighbouring stations.', 'place':'Here is a place you can visit nearby.', 'ground':'The platform is at ground level.', 'high':'This is an elevated station.', 'tunnel':'The platform is underground.'},
 'ko-KR':{'single':'이 역에는 한 노선의 열차가 정차해요.', 'change':'이 역에서는 다른 노선으로 갈아탈 수 있어요.', 'neighbor':'이곳과 이웃한 역입니다.', 'two':'이곳과 이웃한 두 역입니다.', 'place':'이 역 근처에서 둘러볼 만한 곳을 소개할게요.', 'ground':'승강장은 지상에 있어요.', 'high':'승강장은 고가에 있어요.', 'tunnel':'승강장은 지하에 있어요.'}
}
def read(p):return json.loads(Path(p).read_text().split('=',1)[1].strip().rstrip(';'))
def write(p,key,data):p.write_text('window.'+key+'='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
def ko(n):
    v=''
    for value,mark in [(1000,'천'),(100,'백'),(10,'십'),(1,'')]:
        t,n=divmod(n,value)
        if t:v+=('일이삼사오육칠팔구'[t-1] if t>1 or value==1 else '')+mark
    return v
def phrase(locale,y):
    if locale=='ru-RU':return 'Год открытия: '+num2words(y,lang='ru',to='ordinal')+'.'
    if locale=='en-GB':return 'Underground services began here in '+num2words(y,lang='en_GB',to='year')+'.'
    return '이 역은 '+ko(y)+' 년에 문을 열었어요.'
for city,locales in langs.items():
    p=base/city
    raw=read(p/'data.js')
    rows={s[0]:s for s in raw['stops']}
    dates=read(p/'station-history-data.js')
    types=read(p/'station-depth-data.js')['stations']
    guides=read(p/'narration-data.js')
    places=read(p/'landmark-data.js')
    positions={}
    for id,row in rows.items():positions.setdefault(tuple(row[1:3]),[]).append(id)
    adjacent={id:set() for id in rows}
    for x,y,a,b,*_ in raw.get('corridors',[]):
        first,second=positions.get((x,y),[]),positions.get((a,b),[])
        if len(first)==len(second)==1:
            adjacent[first[0]].add(second[0]);adjacent[second[0]].add(first[0])
    for id,neighbors in raw.get('directions',{}).items():
        if id in adjacent:
            adjacent[id].update(v[1] for v in neighbors if v[1] in rows)
    allshort={}
    for id,s in rows.items():
        neighbors=sorted(adjacent[id],key=lambda i:(rows[i][3]==s[3],rows[i][3]))
        neighbors=[n for n in neighbors if rows[n][3]!=s[3]]
        local=[a['id'] for a in places if id in a['stations'] and a['id'] in guides]
        h=dates.get(id,{})
        year=(h.get('opening') or '')[:4]
        seq=[['station',id]]
        if year.isdigit() and 1800<=int(year)<=2100:
            k='year'+year
            for locale in locales:bank[locale][k]=phrase(locale,int(year))
            seq.append(['phrase',k])
        if len(s[5])>1:
            seq.append(['phrase','change'])
        if local:
            seq.extend([['phrase','place'],['guide',local[0]]])
        elif city=='london' and 'лабиринт' in h.get('fact','').lower() and 'art.tfl.gov.uk' in (h.get('factSource') or h.get('source','')):
            seq.append(['phrase','labyrinth'])
        elif neighbors:
            seq.extend([['phrase','neighbor' if len(neighbors)==1 else 'two'],*(['station',n] for n in neighbors[:2])])
        else:
            tag={'underground':'tunnel','elevated':'high','at-grade':'ground'}.get(types.get(id,{}).get('kind'))
            if tag:seq.append(['phrase',tag])
            elif len(seq)==1:seq.append(['phrase','single'])
        assert len(seq)>1, (city,id)
        allshort[id]=seq
    write(p/'short-guide-data.js','ATLAS_SHORT_GUIDE',allshort)
if len(sys.argv)>2:
    for y in map(int,Path(sys.argv[2]).read_text().split(',')):
        for locale in langs['london']:bank[locale]['year'+str(y)]=phrase(locale,y)
for locale,obj in bank.items():
    (work/(locale+'.json')).write_text(json.dumps(obj,ensure_ascii=False))
    print(locale,len(obj))
