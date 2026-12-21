'use strict';
window.MetroLandmarks = function ({stops, routes, ctx, info, hint, stopVoice, clearStation, openStation, center, fitAll, redraw}) {
  const assist = window.ATLAS_HELP;
  const POI = [...(window.ATLAS_PLACES ?? []), ...(assist?.places ?? []), ...(window.ATLAS_SHOPPING?.places ?? []), ...(window.ATLAS_EXHIBITIONS?.places ?? [])];
  const isHelp = p=>p.kind==='consular'||p.kind==='medical'||p.kind==='police';
  const isShop = p=>p.kind==='shopping';
  const isExpo = p=>p.kind==='exhibition';
  const helpKinds={consular:'Консульская помощь',medical:'Неотложная помощь',police:'Полиция'};
  const nav = document.querySelector('main > nav');
  const box = document.getElementById('map');
  const make = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const button = (text, fn, cls) => {
    const b = make('button', text, cls);
    b.type = 'button'; b.onclick = fn;
    return b;
  };
  const ext = (text, url) => {
    const a=make('a',text); a.href=url; a.target='_blank'; a.rel='noopener noreferrer'; return a;
  };
  const menu = make('section', '', 'tour-menu');
  menu.id='tour-menu'; menu.hidden = true;
  menu.setAttribute('aria-label','Достопримечательности');
  const opening = button('◆ Места', () => { if(!menu.hidden&&group!=='help')return hideMenu(); if(group==='help'){group='all';renderGroup();}openMenu(); }, 'tour-trigger');
  opening.setAttribute('aria-label','Достопримечательности');
  opening.setAttribute('aria-controls',menu.id);
  opening.setAttribute('aria-expanded','false');
  nav.prepend(opening);
  box.append(menu);
  let on = true, rail = true, current = null, hits = [], group = 'all';
  const categories={
    all:['Все места',p=>!isHelp(p)&&!isShop(p)&&!isExpo(p)],
    shopping:['Торговые центры',isShop],
    exhibition:['Выставки',isExpo],
    help:['Помощь',isHelp],
    park:['Парки',p=>p.kind==='park'],
    stadium:['Стадионы',p=>p.kind==='stadium'],
    rail:['Вокзалы',p=>p.kind==='rail'],
    airport:['Аэропорты',p=>p.kind==='airport'],
    city:['Москва-Сити',p=>p.id==='moscow-city'||p.local.startsWith('Москва-Сити')],
    sister:['7 высоток',p=>p.kind==='sister'],
    tower:['Высотки и башни',p=>p.kind==='tower'||p.kind==='sister'],
    viewpoint:['Телебашни и смотровые',p=>p.subtype==='viewpoint'||p.id==='namsan-tower'],
    museum:['Музеи и театры',p=>p.kind==='museum']
  };
  const sets=make('div','','tour-groups');
  const controls=make('div','','tour-controls');
  const glyph={exhibition:'▤',shopping:'▣',consular:'⚑',medical:'+',police:'▣',airport:'✈',rail:'▣',tower:'▥',sister:'♜',museum:'▤',park:'♣',stadium:'▰',district:'▦',landmark:'◆'};
  const palette={exhibition:'#007177',shopping:'#8a325e',consular:'#534673',medical:'#a12c3b',police:'#255b87',airport:'#4a3c8b',rail:'#18577b',tower:'#7463a5',sister:'#843d4b',museum:'#a65d1e',park:'#2d6c48',stadium:'#9e323c',district:'#36536e',landmark:'#806018'};
  const sameGroup = p=>p===current||categories[group][1](p);
  const cityIcons=POI.some(p=>p.kind==='sister');
  function hideMenu(focus) {
    menu.hidden=true; opening.setAttribute('aria-expanded','false'); helpButton.setAttribute('aria-expanded','false');
    if(focus) (group==='help'?helpButton:opening).focus();
  }
  function openMenu() {
    clearStation();
    menu.hidden=false; (group==='help'?helpButton:opening).setAttribute('aria-expanded','true');
    menu.querySelector('.tour-list button')?.focus({preventScroll:true});
  }
  const numeral = p => {const e=make('span',glyph[p.kind]||glyph.landmark,'tour-number');e.style.background=palette[p.kind]||palette.landmark;e.setAttribute('aria-hidden','true');return e;};
  const closeMenu = button('×',()=>hideMenu(true),'close');
  closeMenu.setAttribute('aria-label','Закрыть список мест');
  const caption = make('p','Выбери место в списке или нажми на его значок на карте.','tour-note');
  const listing = make('div','','tour-list');
  const toggle = button('Скрыть метки',()=>{
    on=!on;
    if(!on) hits=[];
    toggle.setAttribute('aria-pressed',String(on));
    toggle.textContent=on?'Скрыть метки':'Показать метки';
    redraw();
  },'tour-toggle');
  toggle.setAttribute('aria-pressed','true');
  const railSwitch=button('Линии метро',()=>{
    rail=!rail;railSwitch.setAttribute('aria-pressed',String(rail));redraw();
  },'tour-rail');
  railSwitch.setAttribute('aria-pressed','true');
  nav.insertBefore(railSwitch,opening.nextSibling);
  const fitButton=button('Показать на карте',()=>{
    clearStation();on=true;toggle.setAttribute('aria-pressed','true');toggle.textContent='Скрыть метки';
    const items=POI.filter(p=>categories[group][1](p)&&p.mode!=='Поезд');
    if(items.length)fitAll(items);
    hideMenu(true);
  },'tour-toggle');
  controls.append(fitButton,toggle);
  const menuTitle=make('h2','Достопримечательности');
  menu.append(menuTitle,closeMenu,caption,sets,controls,listing);
  const railDirectory=button('Вокзалы',()=>{
    if(!menu.hidden&&group==='rail'){hideMenu(true);return;}
    group='rail';renderGroup();openMenu();
  },'tour-rail-direct');
  railDirectory.setAttribute('aria-controls',menu.id);
  if(POI.some(p=>p.kind==='rail'))nav.insertBefore(railDirectory,opening.nextSibling);
  const airportDirectory=button('Аэропорты',()=>{
    if(!menu.hidden&&group==='airport'){hideMenu(true);return;}
    group='airport';renderGroup();openMenu();
  },'tour-air-direct');
  airportDirectory.setAttribute('aria-controls',menu.id);
  if(POI.some(p=>p.kind==='airport'))nav.insertBefore(airportDirectory,railDirectory.nextSibling);
  menu.addEventListener('keydown',e=>{if(e.key==='Escape'){ e.stopPropagation();hideMenu(true); }});
  const helpButton=button('Помощь',()=>{
    if(group==='help'&&!menu.hidden){hideMenu(true);return;}
    group='help';renderGroup();openMenu();
  },'tour-help-direct');
  helpButton.setAttribute('aria-controls',menu.id);
  helpButton.setAttribute('aria-expanded','false');
  if(assist)nav.insertBefore(helpButton,opening.nextSibling);
  const assistance=make('div','','tour-help-panel');
  assistance.hidden=true;
  caption.after(assistance);
  if(assist){
    assistance.append(make('p','При угрозе жизни или безопасности сначала звоните в экстренную службу. Не ждите, пока найдёте адрес на карте.','tour-help-alert'));
    const numbers=make('div','','tour-help-calls');
    for(const [label,num] of assist.numbers){
      const a=make('a',label+': '+num);a.href='tel:'+num;numbers.append(a);
    }
    assistance.append(numbers,ext('Официальная информация об экстренных службах',assist.source));
    if(assist.numberNote)assistance.append(make('p',assist.numberNote,'tour-note'));
    const phrase=make('details','','tour-help-phrase');
    phrase.append(make('summary','Фраза, чтобы показать на месте'));
    const local=make('p',assist.phrase);local.lang=assist.lang;
    phrase.append(local);
    if(assist.phraseEn)phrase.append(Object.assign(make('p',assist.phraseEn),{lang:'en'}));
    if(assist.lang!=='ru')phrase.append(make('p',assist.phraseRu||'Мне нужна помощь. Я говорю по-русски. Можно вызвать переводчика?'));
    assistance.append(phrase);
  }
  const groupButtons=new Map();
  function renderGroup() {
    menuTitle.textContent=group==='all'?'Достопримечательности':group==='rail'?'Железнодорожные вокзалы':categories[group][0];
    menu.setAttribute('aria-label',menuTitle.textContent);
    for(const [id,b] of groupButtons)b.setAttribute('aria-pressed',String(id===group));
    assistance.hidden=group!=='help';
    sets.hidden=group==='help';
    caption.hidden=group==='help';
    menu.classList.toggle('tour-help-menu',group==='help');
    listing.replaceChildren();
    for(const p of POI.filter(p=>categories[group][1](p))) {
      const b=button('',()=>show(p,true));
      b.append(numeral(p),make('span',p.name));
      listing.append(b);
    }
    redraw();
  }
  for(const [id,[title,match]] of Object.entries(categories)) {
    if(id==='help'||!POI.some(match)||(!cityIcons&&['city','sister'].includes(id)))continue;
    const b=button(title,()=>{group=id;renderGroup();},'tour-cat');
    if(id==='shopping'||id==='exhibition')b.dataset.kind=id;
    groupButtons.set(id,b);sets.append(b);
  }
  renderGroup();
  function stationOptions(p){
    const grouped = new Map();
    for(const id of p.stations) {
      const stop=stops.get(id);
      if(!stop) continue;
      // Moscow has two independent stations named Smolenskaya, not an interchange.
      const separateSmolenskaya=stop[3]==='Смоленская'&&(id==='63'||id==='84');
      const key=separateSmolenskaya?'station:'+id:stop[3]+'|'+stop[4]+((p.id==='moscow-city'||p.local.startsWith('Москва-Сити')||p.id==='rail-penn')?'|'+stop[5].join(','):'');
      if(!grouped.has(key)) grouped.set(key,[]);
      grouped.get(key).push(stop);
    }
    return [...grouped.values()];
  }
  function landmarkFacts(p) {
    const data=window.ATLAS_LANDMARK_FACTS?.[p.id];
    if(!data)return null;
    const block=make('section','','landmark-facts');
    block.setAttribute('aria-label','Высота и история');
    const list=make('dl');
    for(const fact of data.facts) {
      const row=make('div','','landmark-fact');
      row.append(make('dt',fact.label),make('dd',fact.value));
      list.append(row);
    }
    block.append(list);
    const sources=make('div','','landmark-fact-sources');
    if(data.sources.length===1)sources.append(ext('Источник данных ↗',data.sources[0]));
    else data.sources.forEach((url,i)=>sources.append(ext('Источник '+(i+1)+' ↗',url)));
    if(data.sources.length)block.append(sources);
    return block;
  }
  function show(p, move=false) {
    clearStation();
    stopVoice(); hideMenu();
    if(isHelp(p)&&group!=='help'){group='help';renderGroup();}
    if(isShop(p)&&group!=='shopping'){group='shopping';renderGroup();}
    if(isExpo(p)&&group!=='exhibition'){group='exhibition';renderGroup();}
    current=p;on=true;toggle.setAttribute('aria-pressed','true');toggle.textContent='Скрыть метки';
    if(move)center(p);
    hint.hidden=true;info.hidden=false;
    const close = button('×',()=>{
      clearStation();(isHelp(p)?helpButton:opening).focus({preventScroll:true});
    },'close');
    close.setAttribute('aria-label','Закрыть карточку места');
    info.replaceChildren(make('p',helpKinds[p.kind]?.toUpperCase() ?? (p.kind==='rail'?'ЖЕЛЕЗНОДОРОЖНЫЙ ВОКЗАЛ':p.kind==='airport'?'АЭРОПОРТ':p.kind==='park'?'ПАРК':p.kind==='stadium'?'СТАДИОН':(p.subtype==='viewpoint'||p.id==='namsan-tower')?'СМОТРОВАЯ БАШНЯ':p.kind==='tower'||p.kind==='sister'?'ВЫСОТКА':isShop(p)?'ТОРГОВЫЙ ЦЕНТР':isExpo(p)?'ВЫСТАВОЧНАЯ ПЛОЩАДКА':'ДОСТОПРИМЕЧАТЕЛЬНОСТЬ'),'station-top tour-kicker'),
      make('h2',p.name,'station-name'),make('p',p.local,'english'),close,
      make('p',p.mode==='Пешком'?'Где выйти из метро':p.kind==='airport'?'Как ехать из метро':'Метро + '+(p.mode==='DLR'?p.mode:p.mode.toLowerCase()),'tour-heading'));
    const facts=landmarkFacts(p);
    if(facts)info.querySelector('.tour-heading')?.before(facts);
    const opts=make('div','','tour-stations');
    for (const station of stationOptions(p)) {
      const s=station[0]; const b=button('',()=>openStation(s),'tour-station');
      const detail=make('span',s[3],'tour-station-name');
      const meters=Math.min(...station.map(item=>p.distance?.[item[0]]??Infinity));
      if(Number.isFinite(meters)&&p.mode!=='DLR') {
        const d=meters===0?'менее 50 м':meters>=1000?'≈ '+(meters/1000).toLocaleString('ru-RU',{maximumFractionDigits:2})+' км':'≈ '+meters+' м';
        detail.append(make('small',d,'tour-distance'));
      }
      b.setAttribute('aria-label','Показать станцию '+s[3]+' · '+[...new Set(station.flatMap(a=>a[5]))].map(id=>routes[id][2]).join(', '));
      b.append(detail);
      const badges=make('span','','tour-badges');
      for(const id of new Set(station.flatMap(a=>a[5]))) {
        const [bg,fg,t,desc]=routes[id];
        const chip=make('span',t,'route'); chip.style.color='#'+fg;chip.style.backgroundColor='#'+bg;
        chip.title=desc || 'Маршрут '+t; badges.append(chip);
      }
      b.append(badges);opts.append(b);
    }
    const links=make('div','','tour-links');
    links.append(ext('Информация для посещения',p.url),ext('На подробной карте','https://www.openstreetmap.org/?mlat='+p.lat+'&mlon='+p.lon+'#map=17/'+p.lat+'/'+p.lon));
    if(isHelp(p)){
      const block=make('div','','tour-help-address');
      block.append(make('p',p.address));
      if(p.phone){
        const tel=make('a','Позвонить: '+p.phone);
        tel.href='tel:'+p.phone.replace(/[^+0-9]/g,'');block.append(tel);
      }
      block.append(make('p',p.hint,'tour-note'));
      const title=info.querySelector('.english');
      title.after(block);
      links.firstChild.textContent='Официальный сайт: приём и контакты';
    }
    info.append(opts);
    if(p.mode!=='DLR'&&p.distance&&Object.keys(p.distance).length)info.append(make('p','Расстояния по прямой до отметки станции, не длина пешего маршрута.','tour-distance-note'));
    if(isExpo(p)){
      links.firstChild.textContent='Официальный сайт и входы';
      if(p.events)links.prepend(ext('Календарь выставок',p.events));
    }
    if(!isHelp(p))info.append(make('p',p.hint,'tour-note'));
    info.append(links);
    window.addAtlasPhoto?.(p,info);
    window.MetroPhotoVoice?.mount(p,info);
    redraw();
  }
  function layout(z,tx,ty,w,h,space) {
    hits=[];
    if(!on) return;
    const points=POI.filter(sameGroup).sort((a,b)=>a===current?-1:b===current?1:(z>2&&a.id==='moscow-city')?1:(z>2&&b.id==='moscow-city')?-1:a.number-b.number);
    for (const p of points) {
      const x=p.x*z+tx,y=p.y*z+ty;
      if(x<12||x>w-12||y<12||y>h-12) continue;
      if(hits.some(m=>Math.hypot(m.x-x,m.y-y)<(z>2?19:23))) continue;
      hits.push({p,x,y});
      space.block(x-10,y-10,20,20,1);
    }
  }
  function paint(z,w,h,space) {
    if(!on)return;
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    if(z>1.45||group!=='all'||current){
      ctx.font='750 11px system-ui';ctx.textAlign='left';
      for(const {p,x,y} of hits) {
        if(z<=1.45&&group==='all'&&p!==current)continue;
        const name=p.short.length>25?p.short.slice(0,24)+'…':p.short, width=ctx.measureText(name).width+8;
        const options=[[x+14,y-10],[x-width-14,y-10],[x-width/2,y+12],[x-width/2,y-27]];
        const chosen=space.place(options,width,18);
        if(!chosen)continue;
        const [u,v]=chosen;ctx.fillStyle='#fffcf5f5';ctx.fillRect(u,v,width,18);
        ctx.fillStyle=palette[p.kind]||palette.landmark;ctx.fillText(name,u+4,v+9.5);
      }
    }
    ctx.font='850 13px system-ui';ctx.textAlign='center';
    for (const {p,x,y} of hits) {
      ctx.beginPath();ctx.arc(x,y,p===current?12:9.5,0,Math.PI*2);
      ctx.fillStyle=palette[p.kind]||palette.landmark;ctx.strokeStyle=p===current?'#f4cb48':'#fffdf4';ctx.lineWidth=p===current?2.8:1.55;ctx.fill();ctx.stroke();
      ctx.fillStyle='#fffef5';
      if(p.kind==='rail'){
        ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x-4.8,y-5.7,9.6,9.5,2.4);else ctx.rect(x-4.8,y-5.7,9.6,9.5);ctx.fill();
        ctx.fillStyle=palette.rail;ctx.fillRect(x-2.8,y-3.9,5.6,2.7);
        ctx.beginPath();ctx.arc(x-2.75,y+1.4,.75,0,Math.PI*2);ctx.arc(x+2.75,y+1.4,.75,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#fffef5';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x-2.5,y+3.1);ctx.lineTo(x-4.4,y+5.9);ctx.moveTo(x+2.5,y+3.1);ctx.lineTo(x+4.4,y+5.9);ctx.stroke();
      } else if(isExpo(p)){
        ctx.strokeStyle='#fffef5';ctx.lineWidth=1.15;
        ctx.beginPath();ctx.rect(x-4.9,y-4.5,9.8,9);
        ctx.moveTo(x-3,y-1.6);ctx.lineTo(x+3,y-1.6);
        ctx.moveTo(x-3,y+1.6);ctx.lineTo(x+3,y+1.6);ctx.stroke();
      } else if(isShop(p)){
        ctx.fillRect(x-4.8,y-1.6,9.6,6.6);
        ctx.strokeStyle='#fffef5';ctx.lineWidth=1.2;
        ctx.beginPath();ctx.arc(x,y-1.5,2.4,Math.PI,0);ctx.stroke();
      } else if(p.kind==='stadium'){
        ctx.strokeStyle='#fffef5';ctx.lineWidth=1.15;
        ctx.beginPath();ctx.ellipse(x,y,5.3,3.8,0,0,Math.PI*2);ctx.stroke();
        ctx.beginPath();ctx.rect(x-3.1,y-1.9,6.2,3.8);ctx.moveTo(x,y-1.9);ctx.lineTo(x,y+1.9);ctx.stroke();
      } else ctx.fillText(glyph[p.kind]||glyph.landmark,x,y+.55);
    }
    ctx.restore();
  }
  function pick(x,y,stationD2) {
    let pick=null, dist=14*14;
    for(const h of hits) {
      const d=(h.x-x)**2+(h.y-y)**2;
      if(d<dist) { pick=h;dist=d; }
    }
    if(!pick || (stationD2<36 && dist>stationD2)) return false;
    show(pick.p,false);return true;
  }
  function search(words, norm, out, choose) {
    const matches=POI.filter(p=>words.every(w=>norm([p.name,p.local,...(p.aliases??[])].join(' ')).includes(w))).slice(0,5);
    for(const p of matches){
      const b=button('',()=>choose(p),'tour-result');
      b.append(numeral(p),make('span',p.name),make('small',helpKinds[p.kind] ?? (p.kind==='rail'?'Железнодорожный вокзал':p.kind==='park'?'Парк':p.kind==='stadium'?'Стадион':isShop(p)?'Торговый центр':isExpo(p)?'Выставочная площадка':'Достопримечательность')));out.append(b);
    }
    return matches.length;
  }
  function addStationLinks(stop) {
    const relevant=POI.filter(p=>(!isHelp(p)||group==='help')&&(!isShop(p)||group==='shopping')&&(!isExpo(p)||group==='exhibition')&&p.stations.includes(stop[0]));
    if(!relevant.length)return;
    const row=make('div','','tour-nearby');
    row.append(make('p','От этой станции','tour-heading'));
    for(const p of relevant){
      const b=button(p.name,()=>show(p,true));
      if(p.mode!=='Пешком') b.title='Далее: '+p.mode.toLowerCase();
      row.append(b);
    }
    info.append(row);
  }
  return {layout,paint,pick,show,search,addStationLinks,rails:()=>rail,reset(){current=null;hideMenu();}};
};
