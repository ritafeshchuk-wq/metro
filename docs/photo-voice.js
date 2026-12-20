'use strict';
(()=>{
 let current=null;
 function stop(){
  if(!current)return;
  const {audio,button}=current;current=null;
  audio.pause();audio.removeAttribute('src');audio.load();
  button.textContent='♪ Послушать';button.setAttribute('aria-pressed','false');
 }
 function mount(p,card){
  const data=window.ATLAS_NARRATION?.[p.id];
  if(!data)return;
  const strip=document.createElement('div');strip.className='photo-voice-row';
  const button=document.createElement('button');button.type='button';button.className='photo-listen';
  button.textContent='♪ Послушать';button.setAttribute('aria-label','Послушать о месте');
  button.setAttribute('aria-pressed','false');
  const status=document.createElement('span');status.setAttribute('role','status');
  button.onclick=()=>{
   if(current?.button===button){stop();status.textContent='';return;}
   window.MetroVoice?.stop();stop();status.textContent='';
   const audio=new Audio(data.file);current={audio,button};button.textContent='■ Остановить';button.setAttribute('aria-pressed','true');
   const fail=()=>{if(current?.audio===audio){stop();status.textContent='Не удалось включить звук. Текст доступен ниже.';}};
   audio.addEventListener('ended',()=>{if(current?.audio===audio)stop();},{once:true});
   audio.addEventListener('error',fail,{once:true});
   audio.play().catch(fail);
  };
  const details=document.createElement('details');details.className='photo-voice-text';
  const summary=document.createElement('summary');summary.textContent='Текст рассказа';
  const text=document.createElement('p');text.textContent=data.text;
  const credit=document.createElement('a');credit.href='../../voice-credits.txt';credit.textContent='Об озвучке';credit.target='_blank';credit.rel='noopener';
  details.append(summary,text,credit);
  strip.append(button,status,details);
  const photo=card.querySelector('.tour-photo');
  const name=card.querySelector('.english');
  if(photo)photo.before(strip);else if(name)name.after(strip);else card.append(strip);
 }
 window.MetroPhotoVoice={mount,stop};
 window.addEventListener('pagehide',stop);
})();
