'use strict';
(()=>{
 const cfg=window.ATLAS_CITY_GUIDE;
 if(!cfg)return;
 let active=null;
 const list=cfg.languages;
 const clips=window.ATLAS_GUIDE_CLIPS??{};
 const voices=()=>window.speechSynthesis?.getVoices()??[];
 const shortGuide=window.ATLAS_SHORT_GUIDE??{};
 let context=null;
 const decoded=new Map();
 function orderedClips(locale,id){
  const bank=window.ATLAS_GUIDE_BANK?.[locale]??{};
  return (shortGuide[id]??[]).map(([family,key])=>family==='phrase'?bank[key]:clips[family]?.[locale]?.[key]).filter(Boolean);
 }
 async function playShort(job,list,fail,status){
  const Context=window.AudioContext??window.webkitAudioContext;
  if(!Context||!list.length){fail('На устройстве нет голоса для этого языка. Текст рассказа доступен в карточке.');return;}
  try{
   context??=new Context();await context.resume();
   if(active===job)status.textContent='Короткая запись';
   for(const [path,start,end] of list){
    if(active!==job)return;
    const url=new URL(path,document.baseURI).href;
    let buffer=decoded.get(url);
    if(!buffer){
     const result=await fetch(url);
     if(!result.ok)throw Error('audio source unavailable');
     buffer=await context.decodeAudioData(await result.arrayBuffer());
    }
    decoded.delete(url);decoded.set(url,buffer);
    while(decoded.size>5)decoded.delete(decoded.keys().next().value);
    if(active!==job)return;
    if(buffer.duration<start || end<=start)throw Error('invalid cue');
    const source=context.createBufferSource();
    source.buffer=buffer;source.connect(context.destination);job.source=source;
    await new Promise(resolve=>{
     source.onended=resolve;
     source.start(0,start,Math.min(end,buffer.duration)-start);
    });
    job.source=null;
   }
   if(active===job)stop();
  }catch{fail('Не удалось включить запись. Текст доступен в карточке.');}
 }

 voices();
 const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
 function stop(){
  if(!active)return;
  const job=active;active=null;
  clearInterval(job.timer);
  if(job.audio){job.audio.pause();job.audio.removeAttribute('src');job.audio.load();}
  if(job.utterance)window.speechSynthesis?.cancel();
  if(job.source){try{job.source.stop();}catch{}job.source.disconnect();}
  job.button.textContent=job.label;job.button.setAttribute('aria-pressed','false');
 }
 function makeRow(items,scope,id){
  const row=node('div','','say-row atlas-guide');
  const status=node('span','','atlas-guide-status');status.setAttribute('role','status');
  for(const [language,text] of items){
   if(!text)continue;
   const label='♪ '+language.label;
   const b=node('button',label,'say');b.type='button';
   b.setAttribute('aria-label','Озвучить: '+language.label);
   b.setAttribute('aria-pressed','false');
   b.onclick=()=>{
    if(active?.button===b){stop();status.textContent='';return;}
    stop();status.textContent='';
    const job={button:b,label};active=job;
    b.textContent='■ Остановить';b.setAttribute('aria-pressed','true');
    const fail=(msg)=>{
     if(active!==job)return;
     stop();status.textContent=msg;
    };
    const tts=()=>{
     if(active!==job)return;
     const prefix=language.locale.split('-')[0];
     const available=voices();
     const local=available.filter(v=>v.localService!==false);
     const voice=local.find(v=>v.lang.toLowerCase()===language.locale.toLowerCase()) ??
       (prefix==='en'?null:local.find(v=>v.lang.toLowerCase().split('-')[0]===prefix));
     const short=scope==='history'?orderedClips(language.locale,id):[];
     if(!voice || !window.SpeechSynthesisUtterance){
      if(short.length){void playShort(job,short,fail,status);return;}
      fail('На устройстве нет голоса для этого языка. Текст доступен в карточке.');
      return;
     }
     const u=new SpeechSynthesisUtterance(text);job.utterance=u;
     u.voice=voice;u.lang=language.locale;u.rate=.90;
     u.onend=()=>{if(active===job)stop();};
     u.onerror=()=>{if(active!==job)return;if(short.length)void playShort(job,short,fail,status);else fail('Не удалось озвучить текст на устройстве.');};
     window.speechSynthesis.speak(u);
    };
    const clip=clips[scope]?.[language.locale]?.[id];
    if(!clip){tts();return;}
    const [path,start,end]=clip;
    const a=new Audio(path);job.audio=a;
    a.muted=true;
    let positioned=false;
    const unmute=()=>{
     if(active!==job || positioned || a.seeking || a.currentTime<Math.max(0,start-.09) || a.currentTime>=end)return;
     positioned=true;a.muted=false;
    };
    const check=()=>{if(active===job && positioned && a.currentTime>=end)stop();};
    a.addEventListener('loadedmetadata',()=>{
     if(active!==job)return;
     if(Math.abs(a.currentTime-start)>.08)a.currentTime=start;
     unmute();
    },{once:true});
    a.addEventListener('seeked',unmute);
    a.addEventListener('playing',unmute);
    const fallback=()=>{
     if(active!==job || !job.audio)return;
     clearInterval(job.timer);job.audio=null;
     a.pause();a.removeAttribute('src');a.load();
     tts();
    };
    a.addEventListener('ended',()=>{if(active===job)stop();},{once:true});
    a.addEventListener('error',fallback,{once:true});
    a.addEventListener('timeupdate',check);
    try{a.currentTime=start;}catch{}
    job.timer=setInterval(check,55);
    a.play().catch(fallback);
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
  if(info.localText)r.push([original,info.localText]);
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
