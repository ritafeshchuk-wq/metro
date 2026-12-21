'use strict';
(()=>{
 const original=window.MetroPhotoVoice;
 const records={...window.ATLAS_PARK_VOICE,...window.ATLAS_HELP?.voices,...window.ATLAS_SHOPPING?.voices,...window.ATLAS_EXHIBITIONS?.voices};
 let active=null,context=null;
 const cached=new Map();
 const labels={'ru-RU':'Русский','en-GB':'English','en-US':'English','zh-CN':'中文','ko-KR':'한국어','fr-FR':'Français','tr-TR':'Türkçe','ar-AE':'العربية'};
 const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;};
 function stop(){
  original?.stop();
  if(!active)return;
  const job=active;active=null;
  if(job.source){try{job.source.stop();}catch{}job.source.disconnect();}
  job.button.textContent=job.label;job.button.setAttribute('aria-pressed','false');
  job.status.textContent='';
 }
 async function start(job,clip){
  const [src,from,to]=clip;
  try{
   const Context=window.AudioContext??window.webkitAudioContext;
   if(!Context)throw Error('audio not available');
   context??=new Context();await context.resume();
   if(active!==job)return;
   const url=new URL(src,document.baseURI).href;
   let buffer=cached.get(url);
   if(!buffer){
    const res=await fetch(url);
    if(!res.ok)throw Error('audio request failed');
    buffer=await context.decodeAudioData(await res.arrayBuffer());
   }
   cached.delete(url);cached.set(url,buffer);
   while(cached.size>3)cached.delete(cached.keys().next().value);
   if(active!==job)return;
   if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to<=from||buffer.duration<=from)throw Error('invalid cue');
   const node=context.createBufferSource();
   node.buffer=buffer;node.connect(context.destination);job.source=node;
   node.onended=()=>{if(active===job)stop();};
   node.start(0,from,Math.min(to,buffer.duration)-from);
   job.status.textContent='';
  }catch{
   if(active!==job)return;
   stop();job.status.textContent='Не удалось включить запись. Текст доступен ниже.';
  }
 }
 function mount(p,card){
  const row=records[p.id];
  if(!row){original?.mount(p,card);return;}
  const strip=make('div','','photo-voice-row park-voice');
  const buttons=make('div','','park-audio-buttons');
  const status=make('span','','park-audio-status');status.setAttribute('role','status');
  for(const [lang,clip] of Object.entries(row.clips)){
   const label='♪ '+(Object.keys(row.clips).length===1?'Аудиогид':labels[lang]??lang);
   const button=make('button',label,'photo-listen');button.type='button';
   button.setAttribute('aria-pressed','false');
   button.setAttribute('aria-label','Аудиогид: '+(labels[lang]??lang));
   button.onclick=()=>{
    if(active?.button===button){stop();return;}
    window.MetroVoice?.stop();window.MetroStationHistory?.stop();stop();
    active={button,label,status};
    button.textContent='■ Остановить';button.setAttribute('aria-pressed','true');
    status.textContent='Загружаю запись…';
    void start(active,clip);
   };
   buttons.append(button);
  }
  const details=make('details','','photo-voice-text');
  details.append(make('summary','Текст рассказа'));
  for(const [lang,text] of Object.entries(row.texts)){
   const line=make('p',text);line.lang=lang;details.append(line);
  }
  const credit=make('a','Об озвучке ↗');credit.href='../../new-city-voice-credits.txt';
  credit.target='_blank';credit.rel='noopener noreferrer';details.append(credit);
  strip.append(buttons,status,details);
  const title=card.querySelector('.tour-help-address')??card.querySelector('.english');
  if(title)title.after(strip);else card.append(strip);
 }
 window.MetroPhotoVoice={mount,stop};
 window.addEventListener('pagehide',stop);
})();
