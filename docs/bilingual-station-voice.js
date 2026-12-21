'use strict';
(()=>{
 const local=window.METRO_VOICES;
 if(!local)return;
 const russian=window.ATLAS_RUSSIAN_NAMES??{};
 const own=local.locale==='zh-CN'?'Китайский':'Английский (США)';
 let active=null,context=null;
 const cached=new Map(), pending=new Map();
 function stop(){
  const job=active;active=null;
  if(!job)return;
  if(job.media){job.media.pause();job.media.removeAttribute('src');job.media.load();}
  if(job.source){job.source.onended=null;try{job.source.stop();}catch{}job.source.disconnect();}
  job.button.textContent=job.label;
  job.button.setAttribute('aria-pressed','false');
  job.message.textContent='';
 }
 function fail(job){
  if(active!==job)return;
  stop();
  job.message.textContent='Не удалось включить запись. Попробуйте ещё раз.';
 }
 function done(job){if(active===job)stop();}
 async function bufferFor(url){
  if(cached.has(url)){
   const buffer=cached.get(url);cached.delete(url);cached.set(url,buffer);return buffer;
  }
  if(!pending.has(url)){
   const request=(async()=>{
    const r=await fetch(url);
    if(!r.ok)throw Error('audio source unavailable');
    const buffer=await context.decodeAudioData(await r.arrayBuffer());
    cached.set(url,buffer);
    while(cached.size>3)cached.delete(cached.keys().next().value);
    return buffer;
   })();
   pending.set(url,request);
  }
  try{return await pending.get(url);}finally{pending.delete(url);}
 }
 async function playRussian(job,clip){
  try{
   const Context=window.AudioContext??window.webkitAudioContext;
   if(!Context)throw Error('audio context unavailable');
   context??=new Context();await context.resume();
   if(active!==job)return;
   const [file,start,end]=clip;
   const buffer=await bufferFor(new URL(file,document.baseURI).href);
   if(active!==job)return;
   if(!(start>=0&&end>start&&buffer.duration>start))throw Error('invalid clip');
   const node=context.createBufferSource();
   node.buffer=buffer;node.connect(context.destination);job.source=node;
   node.onended=()=>done(job);
   node.start(0,start,Math.min(end,buffer.duration)-start);
   job.message.textContent='';
  }catch{fail(job);}
 }
 function playOriginal(job,key){
  const media=new Audio('./voice/'+key+'.mp3');
  job.media=media;
  media.addEventListener('playing',()=>{if(active===job)job.message.textContent='';});
  media.addEventListener('error',()=>fail(job),{once:true});
  media.addEventListener('ended',()=>done(job),{once:true});
  media.play().catch(()=>fail(job));
 }
 function mount(panel,station){
  const row=document.createElement('div');row.className='say-row';
  const msg=document.createElement('span');msg.setAttribute('role','status');
  const id=station[0];
  const choices=[
   ['Русский','ru-RU',russian[id],playRussian],
   [own,local.locale,local.clips[id],playOriginal]
  ];
  for(const [name,lang,clip,play] of choices){
   if(!clip)continue;
   const button=document.createElement('button');const label='♪ '+name;
   button.type='button';button.className='say';button.textContent=label;button.lang=lang;
   button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Озвучить: '+name);
   button.onclick=()=>{
    if(active?.button===button){stop();return;}
    window.MetroStationHistory?.stop();window.MetroPhotoVoice?.stop();stop();
    active={button,label,message:msg};button.setAttribute('aria-pressed','true');
    button.textContent='■ Остановить';msg.textContent='Загружаю запись…';
    play(active,clip);
   };
   row.append(button);
  }
  if(row.children.length){row.append(msg);panel.append(row);}
 }
 window.MetroVoice={stop,mount};
 window.addEventListener('pagehide',stop);
})();
