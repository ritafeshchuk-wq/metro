"""Build the three additional Atlas maps from compact verified source manifests."""
import argparse,html,json,math,re
from pathlib import Path
from collections import defaultdict
from atlas_geo import pos,distance
ROOT=Path(__file__).resolve().parents[1]
DOCS=ROOT/'docs'
REG=json.loads((ROOT/'content/atlas-city-registry.json').read_text())
NEW={key:v for key,v in REG.items() if 'languages' in v}
LABELS={'ru-RU':'Русский','fr-FR':'Français','tr-TR':'Türkçe','ar-AE':'العربية','en-GB':'English'}
LANGCODE={'ru-RU':'ru','fr-FR':'fr','tr-TR':'tr','ar-AE':'ar','en-GB':'en'}
NEAR={'ru-RU':'Одна из соседних станций','fr-FR':'Une station voisine','tr-TR':'Komşu istasyonlardan biri','ar-AE':'إحدى المحطات المجاورة','en-GB':'A neighbouring station'}
TYPE={'surface':'at-grade','at-grade':'at-grade','underground':'underground','elevated':'elevated','mixed':'mixed','open-cut':'open-cut'}

def js(path,var,obj):path.write_text('window.'+var+'='+json.dumps(obj,ensure_ascii=False,separators=(',',':'))+';\n')
def esc(s):return html.escape(s,quote=True)
def route_color(s):return str(s).lstrip('#').upper()
def ink(color):
    channels=[int(color[i:i+2],16)/255 for i in (0,2,4)]
    lum=sum(c*v for c,v in zip([.2126,.7152,.0722],[(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v in channels]))
    return '172B44' if lum>.30 else 'FFFFFF'
def known_date(s):
    v=str(s.get('opening') or '')
    return v if re.fullmatch(r'\d{4}(?:-\d\d-\d\d)?',v) else None

def norm_sources(b,cfg):
    s=b.get('sources',{})
    if isinstance(s,dict):return s.get('network') or s.get('officialMap') or cfg['official']
    return cfg['official']

def coords(city,lat,lon):return [round(v,3) for v in pos(city,float(lat),float(lon))]

def base(city,b):
    cfg=NEW[city]; langs=[('ru-RU','Русский',3),*cfg['languages']]
    route,stops,xy,serves,directions,track,modes={},{},{},defaultdict(set),defaultdict(set),defaultdict(set),{}
    for line in b['lines']:
        rid=str(line['id'])
        color=route_color(line['color'])
        assert re.fullmatch(r'[0-9A-F]{6}',color),(city,line['id'],color)
        route[rid]=[color,ink(color),rid,line['name']]
        modes[rid]=line.get('kind','metro')
        segment=[]
        for raw in line['stations']:
            id=str(raw['id'])
            if id in stops:
                assert stops[id]['local']==raw['local'],(city,id)
            else:
                assert raw['ru'] and raw['local'] and -90<float(raw['lat'])<90 and -180<float(raw['lon'])<180,(city,id)
                stops[id]=raw
                xy[id]=coords(city,raw['lat'],raw['lon'])
            serves[id].add(rid)
            if not segment or segment[-1]!=id:segment.append(id)
        if len(segment)<2:continue
        terminal=segment[-1] if segment[0]!=segment[-1] and not line.get('circular') else ''
        for a,z in zip(segment,segment[1:]):
            track[rid].add(tuple(sorted([tuple(xy[a]),tuple(xy[z])])))
            directions[a].add((rid,z,terminal))
            if not line.get('oneway') and not line.get('directional'):
                directions[z].add((rid,a,segment[0] if terminal else ''))
    for id,s in stops.items():
        explicit=s.get('directions')
        if explicit and isinstance(explicit,list) and isinstance(explicit[0],dict):
            verified=set()
            for item in explicit:
                for key in ('forward','backward','reverse'):
                    branch=item.get(key)
                    if isinstance(branch,dict) and str(branch.get('next')) in stops:
                        verified.add((str(item['line']),str(branch['next']),str(branch.get('towards') or '')))
            if verified:directions[id]=verified
    links=set();walks=set()
    for tr in b.get('transfers',[]):
        ids=[str(x) for x in tr.get('stations',[]) if str(x) in stops]
        for i,a in enumerate(ids):
            for z in ids[i+1:]:
                if a!=z:
                    edge=tuple(sorted((a,z)))
                    if tr.get('kind') in ('walking','outdoor','street','external'):walks.add(edge)
                    else:links.add(edge)
    tracks={rid:sorted([list(a)+list(z) for a,z in segs]) for rid,segs in track.items()}
    lat,lon=cfg['center']
    x,y=coords(city,lat,lon)
    def station_item(id,s):
        alias=s.get('aliases') or []
        if isinstance(alias,str):alias=[alias]
        return [id,*xy[id],s['ru'],s['local'],sorted(serves[id],key=lambda x:list(route).index(x)),cfg['label'],' '.join(alias),s.get('open',True),[],s.get('en') if city=='dubai' else None]
    m=dict(stops=[station_item(id,s) for id,s in stops.items()],routes=route,tracks=tracks,modes=modes,
           land=[],places=[],links=sorted(links),walks=sorted(walks),areas={'Center':[x-260,y-240,x+260,y+240]},
           directions={id:sorted(t) for id,t in directions.items()})
    return cfg,langs,m,stops,serves

def compile_city(city,b,out):
    cfg,langs,m,stops,serves=base(city,b)
    source=norm_sources(b,cfg)
    history,depth,depth_sources={},{},[]
    # These are the strings and segment relationships for repeatable local recording.
    audio={locale:{} for locale,_,_ in langs}
    sequences={}
    def depth_source(url):
        for i,row in enumerate(depth_sources):
            if row['url']==url:return i
        depth_sources.append({'url':url,'label':'Сведения о станции'})
        return len(depth_sources)-1
    for id,s in stops.items():
        history[id]={}
        inf=history[id]
        year=known_date(s)
        if year:
            inf['opening']=year;inf['openingLabel']='Открытие: '+year[:4]
        inf['source']=s.get('openingSource') or s.get('source') or source
        ds=m['directions'].get(id,[])
        nxt=stops[ds[0][1]] if ds else None
        curated=bool(s.get('factSource') or s.get('featured') or city=='dubai')
        fact=s.get('ruText') or s.get('fact')
        def display(lang,st): return st.get('ru' if lang=='ru-RU' else 'en' if lang=='en-GB' else 'local') or st['local']
        for locale,_,_ in langs:
            code=LANGCODE[locale]
            say=(s.get('nameSpeak')or{}).get(code) or display(locale,s)
            audio[locale]['station/'+id]=say
            if locale=='ru-RU':
                content=fact
            elif locale=='en-GB':content=s.get('enText')
            else:content=s.get('localText') or s.get('localFact')
            if not content:
                if nxt:content=NEAR[locale]+': '+display(locale,nxt)+'.'
                else:content=say+'.'
            inf.setdefault('texts',{})[locale]=content
            if curated and content:
                audio[locale]['history/'+id]=content
        inf['fact']=inf['texts']['ru-RU']
        if s.get('factSource'):inf['factSource']=s['factSource']
        if not curated:
            seq=[['station',id]]
            if year:seq.append(['year',year[:4]])
            if nxt:seq.extend([['hint','next'],['station',ds[0][1]]])
            elif len(seq)==1:seq.append(['hint','station'])
            sequences[id]=seq
        d=s.get('depth') or s.get('depthInfo')
        if isinstance(d,(int,float)) and not isinstance(d,bool):d={'meters':d,'kind':'underground'}
        elif not isinstance(d,dict):d={}
        if not d and s.get('level') in TYPE:d={'kind':TYPE[s['level']]}
        if d:
            d=dict(d);d['kind']=TYPE.get(d.get('kind'),d.get('kind','underground'))
            d['source']=depth_source(d.get('source') or s.get('depthSource') or s.get('source') or source)
            depth[id]=d
    for locale,_,_ in langs:
        audio[locale]['hint/next']=NEAR[locale]+'.'
        if any(['hint','station'] in seq for seq in sequences.values()):
            audio[locale]['hint/station']={'ru-RU':'Станция на схеме метро.','fr-FR':'Une station sur le plan du métro.','tr-TR':'Metro haritasındaki bir istasyon.','ar-AE':'محطة على خريطة المترو.','en-GB':'A station on the metro map.'}[locale]
        for y in sorted({step[1] for seq in sequences.values() for step in seq if step[0]=='year'}):
            audio[locale]['year/'+y]={
              'ru-RU':f'Станция открылась в {y} году.',
              'fr-FR':f'La station a ouvert en {y}.',
              'tr-TR':f'İstasyon {y} yılında açıldı.',
              'ar-AE':f'افتتحت المحطة عام {y}.',
              'en-GB':f'The station opened in {y}.'}[locale]
    landmarks=[];help_places=[];place_text={}
    for i,p in enumerate(b.get('places',[]),1):
        ids=[str(v) for v in p.get('stations',[]) if str(v) in stops]
        if not ids and p.get('kind') not in ('airport','rail'):
            raise ValueError((city,p.get('id'),'no verified metro ID'))
        pid=str(p['id'])
        ptype=p['kind']
        ptype={'mall':'shopping','expo':'exhibition','museum':'museum','embassy':'consular','hospital':'medical','train':'rail'}.get(ptype,ptype)
        x,y=coords(city,p['lat'],p['lon'])
        local=p.get('local') or p.get('en') or p['ru']
        mode=p.get('mode','Пешком')
        pin=dict(id=pid,kind=ptype,name=p['ru'],short=p.get('short') or p['ru'],local=local,aliases=p.get('aliases') or [],
                 number=i,lat=p['lat'],lon=p['lon'],x=x,y=y,stations=ids,url=p['url'],hint=p.get('hint',''),mode=mode)
        if p.get('en') and p['en'] not in local:pin['local']=local+' · '+p['en']
        if mode=='Пешком' and ids and not p.get('noDistance'):
            pin['distance']={id:round(distance(float(p['lat']),float(p['lon']),float(stops[id]['lat']),float(stops[id]['lon']))/50)*50 for id in ids}
        if p.get('events'):pin['events']=p['events']
        if ptype in ('consular','medical','police'):
            pin['address']=p.get('address') or local
            pin['phone']=p.get('phone') or ''
            help_places.append(pin)
        else:landmarks.append(pin)
        texts={}
        for locale,_,_ in langs:
            text=p.get('ruText') if locale=='ru-RU' else p.get('enText') if locale=='en-GB' else p.get('localText')
            if text:
                texts[locale]=text
                audio[locale]['place/'+pid]=text
        if texts:place_text[pid]=texts
    helper=dict(b.get('help') or {});helper['places']=help_places;helper['lang']=langs[1][0]
    water=dict(b.get('water') or {'routes':[]})
    if water.get('guide'):water.setdefault('guideLabel','Официальные водные маршруты и расписание')
    for w in water.get('routes',[]):
        w.setdefault('short','Паром' if city=='istanbul' else 'Сена' if city=='paris' else w['id']);w.setdefault('color','#126C87')
        w['paths']=[[coords(city,*p) for p in path] for path in w.get('paths',[]) if len(path)>1]
        for pier in w.get('stops',[]):
            pier['x'],pier['y']=coords(city,pier['lat'],pier['lon'])
            pier['metro']=[str(i) for i in pier.get('metro',[]) if str(i) in stops]
    dest=DOCS/'cities'/city;dest.mkdir(exist_ok=True,parents=True)
    js(dest/'data.js','METRO',m)
    js(dest/'expansion-config.js','ATLAS_EXPANSION',{'city':city,'label':cfg['label'],'locale':langs[1][0]})
    with open(dest/'expansion-config.js','a') as f:f.write('window.ATLAS_CITY_GUIDE='+json.dumps({'languages':[dict(locale=l,label=n,column=col) for l,n,col in langs]},ensure_ascii=False)+';\n')
    js(dest/'station-history-data.js','ATLAS_STATION_HISTORY',history)
    js(dest/'station-depth-data.js','ATLAS_STATION_DEPTH',{'stations':depth,'sources':depth_sources})
    js(dest/'short-guide-data.js','ATLAS_SHORT_GUIDE',sequences)
    # Tower catalogue is enriched with separately licensed pictures and rendered audio.
    # Preserve these cards if regenerating an expansion city.
    dst_land=dest/'landmark-data.js'
    if dst_land.exists():
        prior=json.loads(dst_land.read_text().split('=',1)[1].strip().rstrip(';'))
        preserved={p['id']:p for p in prior if p.get('subtype') in ('tower','viewpoint')}
        if city=='dubai':
            preserved.update({p['id']:p for p in prior if p['id']=='al-yalayis' and '375' in p.get('hint','')})
        matching={p['id'] for p in landmarks}
        landmarks=[preserved.get(p['id'],p) for p in landmarks]
        landmarks.extend(p for key,p in preserved.items() if key not in matching)
    js(dst_land,'ATLAS_PLACES',landmarks)
    if help_places and helper.get('numbers'):js(dest/'help-data.js','ATLAS_HELP',helper)
    js(dest/'water-data.js','ATLAS_WATER',water)
    for loc,data in audio.items():
        d=out/city; d.mkdir(parents=True,exist_ok=True)
        (d/(loc+'.json')).write_text(json.dumps(data,ensure_ascii=False))
    (out/city/'place-texts.json').write_text(json.dumps(place_text,ensure_ascii=False))
    print(city,len(stops),'stations',len(m['routes']),'lines',len(landmarks)+len(help_places),'places',sum(len(x) for x in audio.values()),'voice keys')
    return sum(kind=='metro' for kind in m['modes'].values()),source

def navbar(city):
    bits=[]
    for key,v in REG.items():
        path='../../' if key=='moscow' else '../../cities/'+key+'/index.html'+('?v=roundel2' if key=='london' else '')
        bits.append(f'<a href="{path}"'+(' aria-current="page"' if key==city else '')+'>'+esc(v['label'])+'</a>')
    return '<nav aria-label="Город" data-count="8">'+''.join(bits)+'</nav>'

def shell(city,b,count,source):
    cfg=NEW[city];d=DOCS/'cities'/city
    ref=(DOCS/'cities/seoul/index.html').read_text()
    head=ref[:ref.index('</head>')+7]
    head=head.replace('Сеула',cfg['gen']).replace('href="style.css?v=audio1"','href="../seoul/style.css?v=audio1"').replace('atlas.css?v=signs1','atlas.css?v=eight1').replace('landmarks.css?v=expo1','landmarks.css?v=dates1')
    header=ref[ref.index('<body'):ref.index('</header><main>')+9]
    header=re.sub(r'<nav aria-label="Город"[^>]*>.*?</nav>',lambda m:navbar(city),header)
    main=ref[ref.index('<main>'):ref.index('</main>')+7]
    main=main.replace('Метро Сеула',f'Метро {cfg["gen"]}')
    icon=cfg.get('icon')
    photo=cfg.get('signPhoto')
    if icon and (DOCS/'metro-signs'/icon).is_file():
        main=main.replace('data-city="seoul"',f'data-city="{city}"').replace('metro-signs/seoul.svg',f'metro-signs/{icon}')
    elif photo and (DOCS/'metro-signs'/photo).is_file():
        alt=esc(cfg['signPhotoAlt'])
        tag=(f'<a class="icon metro-sign sign-photo" data-city="{city}" href="../../metro-signs/credits.html#{city}-photo" '
             f'aria-label="{alt}: фото и источник"><img src="../../metro-signs/{photo}" width="84" height="52" alt="{alt}"></a>')
        main=re.sub(r'<a class="icon metro-sign"[^>]*>.*?</a>',lambda _:tag,main,count=1)
        head=re.sub(r'atlas\.css\?v=[^"\s]+','atlas.css?v=signphotos4',head,count=1)
    else:
        main=re.sub(r'<a class="icon metro-sign"[^>]*>.*?</a>','',main,count=1)
    main=re.sub(r'<button data-area="L.*?</button>', '',main)
    scope=f'<details class="city-scope"><summary>Что на схеме</summary><p>{esc(b["scope"])}</p></details>'
    foot=f'<footer><div>{count} линий метро · <a href="{esc(source)}" target="_blank" rel="noopener">данные сети</a>{scope}</div><a href="{esc(cfg["official"])}" target="_blank" rel="noopener">Официальная схема ↗</a></footer>'
    main=re.sub(r'<footer>.*?</footer>',lambda _:foot,main)
    scripts=['data.js','expansion-config.js','landmark-data.js','photos-data.js','../../photo-card.js?v=2','landmark-facts.js','../../landmarks.js?v=dates1','basemap-data.js','../../basemap.js?v=voice1','../../map-labels.js?v=1','water-data.js','../../water.js?v=eight1','../../map-buttons.js?v=water1','../../map-touch.js?v=1','station-history-data.js','guide-recordings.js','short-guide-data.js','../../atlas-guide.js?v=eight1','station-depth-data.js','../../station-depth.js?v=2','../../live-basemap.js?v=eight1','park-voice-data.js','help-data.js','../../park-voice.js?v=eight1','../../new-city-map.js?v=1']
    optional={'basemap-data.js','photos-data.js','help-data.js','landmark-facts.js'}
    markup=''.join(f'<script src="{x}"></script>' for x in scripts if x not in optional or (d/x).exists())
    (d/'index.html').write_text(head+header+main+markup+'</body></html>\n')

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--city',choices=NEW,action='append')
    parser.add_argument('--inputs',type=Path,required=True)
    parser.add_argument('--voice-out',type=Path,required=True)
    parser.add_argument('--write-navigation',action='store_true')
    args=parser.parse_args()
    for city in args.city or NEW:
        b=json.loads((args.inputs/f'atlas-city-{city}'/'data.json').read_text())
        count,source=compile_city(city,b,args.voice_out)
        shell(city,b,count,source)
    if args.write_navigation:
        for city in REG:
            paths=[DOCS/'cities'/city/'index.html']+([DOCS/'index.html'] if city=='moscow' else [])
            for p in paths:
                s=p.read_text()
                s,n=re.subn(r'<nav aria-label="Город"[^>]*>.*?</nav>',lambda m:navbar(city),s,count=1)
                assert n==1,p
                if city not in NEW:
                    s=re.sub(r'atlas\.css\?v=[\w-]+','atlas.css?v=eight1',s)
                p.write_text(s)
        p=DOCS/'atlas.js'
        s=p.read_text()
        s=re.sub(r'const cities=\[[^]]*\];','const cities='+json.dumps(list(REG))+';',s)
        p.write_text(s)

if __name__=='__main__':main()
