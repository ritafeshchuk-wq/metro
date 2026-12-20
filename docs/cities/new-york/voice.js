'use strict';
(()=>{
 const cfg=window.METRO_VOICES;
 if(!cfg)return;
 let current=null;
 const lang=cfg.locale==='zh-CN'?'Китайский':'Английский (США)';
 function stop(){
  if(!current)return;
  const {audio,button}=current;
  current=null;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  button.textContent='Озвучить';
  button.setAttribute('aria-pressed','false');
 }
 function mount(panel,station){
  const key=cfg.clips[station[0]];
  if(!key)return;
  const row=document.createElement('div');row.className='say-row';
  const button=document.createElement('button');button.type='button';button.className='say';button.textContent='Озвучить';
  button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Озвучить: '+lang);
  const caption=document.createElement('span');caption.textContent=lang;caption.setAttribute('role','status');
  button.addEventListener('click',()=>{
   window.MetroStationHistory?.stop();
   if(current?.button===button){stop();return;}
   stop();caption.textContent=lang;
   const audio=new Audio('./voice/'+key+'.mp3');
   current={audio,button};
   button.textContent='Остановить';button.setAttribute('aria-pressed','true');
   let fail=()=>{
    if(current?.audio!==audio)return;
    stop();caption.textContent='Не удалось включить звук. Попробуй ещё раз.';
   };
   audio.addEventListener('error',fail,{once:true});
   audio.addEventListener('ended',()=>{if(current?.audio===audio)stop();},{once:true});
   audio.play().catch(fail);
  });
  row.append(button,caption);panel.append(row);
 }
 window.MetroVoice={stop,mount};
})();
