'use strict';
(()=>{
 const cfg=window.ATLAS_CITY_GUIDE;
 if(!cfg)return;
 let active=null;
 const list=cfg.languages;
 const clips=window.ATLAS_GUIDE_CLIPS??{};

 const shortGuide=window.ATLAS_SHORT_GUIDE??{};
 let context=null;
 const decoded=new Map(),pending=new Map();
 async function loadBuffer(url){
  if(decoded.has(url)){
   const buffer=decoded.get(url);
   decoded.delete(url);decoded.set(url,buffer);return buffer;
  }
  if(!pending.has(url)){
   pending.set(url,(async()=>{
    const result=await fetch(url);
    if(!result.ok)throw Error('audio source unavailable');
    const buffer=await context.decodeAudioData(await result.arrayBuffer());
    decoded.set(url,buffer);
    while(decoded.size>5)decoded.delete(decoded.keys().next().value);
    return buffer;
   })());
  }
  const task=pending.get(url);
  try{return await task;}finally{if(pending.get(url)===task)pending.delete(url);}
 }
 function orderedClips(locale,id){
  const bank=window.ATLAS_GUIDE_BANK?.[locale]??{};
  return (shortGuide[id]??[]).map(([family,key])=>family==='phrase'?bank[key]:((family==='station'?window.ATLAS_NAME_OVERRIDES?.[locale]?.[key]:null)??clips[family]?.[locale]?.[key])).filter(Boolean);
 }
 async function playShort(job,list,fail,status,brief=true){
  const Context=window.AudioContext??window.webkitAudioContext;
  if(!Context||!list.length){fail('Не удалось открыть проигрыватель. Текст рассказа доступен в карточке.');return;}
  try{
   context??=new Context();
   await context.resume();
   for(const [path,start,end] of list){
    if(active!==job)return;
    const url=new URL(path,document.baseURI).href;
    const buffer=await loadBuffer(url);
    if(active!==job)return;
    status.textContent=brief?'Короткая запись':'';
    if(buffer.duration<start || end<=start)throw Error('invalid cue');
    const source=context.createBufferSource();
    source.buffer=buffer;source.connect(context.destination);job.source=source;
    await new Promise(resolve=>{
     source.onended=()=>{source.disconnect();resolve();};
     source.start(0,start,Math.min(end,buffer.duration)-start);
    });
    job.source=null;
   }
   if(active===job)stop();
  }catch{fail('Не удалось включить запись. Текст доступен в карточке.');}
 }


 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
 function stop(){
  if(!active)return;
  const job=active;active=null;
  if(job.source){try{job.source.stop();}catch{}job.source.disconnect();}
  job.button.textContent=job.label;job.button.setAttribute('aria-pressed','false');
  job.status.textContent='';
 }
 function makeRow(items,scope,id){
  const row=node('div','','say-row atlas-guide');
  const status=node('span','','atlas-guide-status');status.setAttribute('role','status');
  for(const [language,text] of items){
   if(!text)continue;
   const label='♪ '+language.label;
   const b=node('button',label,'say');b.type='button';b.lang=language.locale;
   b.setAttribute('aria-label','Озвучить: '+language.label);
   b.setAttribute('aria-pressed','false');
   b.onclick=()=>{
    if(active?.button===b){stop();status.textContent='';return;}
    stop();status.textContent='';
    const job={button:b,label,status};active=job;
    b.textContent='■ Остановить';b.setAttribute('aria-pressed','true');
    const fail=(msg)=>{
     if(active!==job)return;
     stop();status.textContent=msg;
    };
    const override=window.ATLAS_NAME_OVERRIDES?.[language.locale]?.[id];
    const clip=(scope==='station'?override:null)??clips[scope]?.[language.locale]?.[id];
    if(clip){
     status.textContent='Загружаю запись…';
     void playShort(job,[clip],fail,status,false);
     return;
    }
    const short=scope==='history'?orderedClips(language.locale,id):[];
    if(scope==='history'&&short.length){
     status.textContent='Загружаю запись…';
     void playShort(job,short,fail,status,true);
     return;
    }
    fail('Запись недоступна. Обнови страницу или открой текст в карточке.');
   };
   row.append(b);
  }
  row.append(status);
  return row;
 }
 function mountName(panel,station){
  panel.append(makeRow(list.map(lang=>[lang,station[lang.column]]),'station',station[0]));
 }
 function mountHistory(card,id){
  const info=window.ATLAS_STATION_HISTORY?.[id];if(!info)return;
  const block=node('details','','station-history');
  const heading=node('summary','♪ Аудиогид по станции');
  if(info.opening)heading.append(node('span',info.opening.slice(0,4),'hist-year'));
  block.append(heading);
  const primary=list.find(x=>x.locale==='ru-RU');
  const original=list.find(x=>x.locale!=='ru-RU');
  if(info.openingLabel)block.append(node('p',info.openingLabel,'hist-open'));
  if(info.fact)block.append(node('p',info.fact,'hist-fact'));
  const r=[ [primary,[info.openingLabel,info.fact].filter(Boolean).join(' ')] ];
  for(const lang of list.filter(x=>x!==primary)){
   const text=info.texts?.[lang.locale]??(lang===original?info.localText:null);
   if(text)r.push([lang,text]);
  }
  if(info.texts){
   const details=node('details','','hist-translations');
   details.append(node('summary','Текст на других языках'));
   for(const [lang,text] of r.slice(1)){const p=node('p',text,'hist-fact');p.lang=lang.locale;p.dir='auto';details.append(p);}
   if(details.children.length>1)block.append(details);
  }
  if(r.some(([,t])=>t))block.append(makeRow(r,'history',id));
  const links=node('div','','hist-links');
  for(const [url,label] of [[info.source,info.factSource?'Сведения о станции ↗':'Источник ↗'],[info.factSource,'Источник факта ↗']]){
   if(!url || (label==='Источник факта ↗'&&url===info.source))continue;
   const a=node('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
  }
  if(links.children.length)block.append(links);
  block.addEventListener('toggle',()=>{if(!block.open&&block.contains(active?.button))stop();});
  card.append(block);
 }
 function mountPhoto(p,card){
  const data=window.ATLAS_NARRATION?.[p.id];if(!data)return;
  const strip=node('div','','photo-voice-row');
  const ru=list.find(x=>x.locale==='ru-RU'), local=list.find(x=>x.locale!=='ru-RU');
  strip.append(makeRow([[ru,data.text],[local,data.localText]],'guide',p.id));
  const d=node('details','','photo-voice-text');
  d.append(node('summary','Текст рассказа'),node('p',data.text));
  const credit=node('a','Об озвучке ↗');credit.href='../../new-city-voice-credits.txt';credit.target='_blank';credit.rel='noopener noreferrer';
  if(data.localText){const p=node('p',data.localText);p.lang=local.locale;d.append(p);}
  d.append(credit);strip.append(d);
  (card.querySelector('.tour-photo')??card.querySelector('.english'))?.after(strip);
  if(!strip.isConnected)card.append(strip);
 }
 window.MetroVoice={mount:mountName,stop};
 window.MetroStationHistory={mount:mountHistory,stop};
 window.MetroPhotoVoice={mount:mountPhoto,stop};
 window.addEventListener('pagehide',stop);
})();
