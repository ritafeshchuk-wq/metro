'use strict';
(()=>{
 const locales=[['ru','Русский','ru-RU'],['en','English','en-US'],['zh','中文','zh-CN']];
 let current=null;
 function stop(){
  if(!current)return;
  const {audio,button}=current;current=null;
  audio.pause();audio.removeAttribute('src');audio.load();button.setAttribute('aria-pressed','false');
 }
 function mount(panel,station){
  const cfg=window.MOS_VOICES??{};
  const row=document.createElement('div');row.className='say-row';
  const msg=document.createElement('span');msg.className='audio-status'; const prompt=document.createElement('span');prompt.textContent='Озвучить:';row.append(prompt);msg.setAttribute('role','status');
  for(const [id,title,locale] of locales){
   const key=cfg[id]?.clips[station[0]];if(!key)continue;
   const button=document.createElement('button');button.type='button';button.className='say';button.textContent='♪ '+title;button.lang=locale;
   button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Озвучить: '+title);
   button.onclick=()=>{
    window.MetroStationHistory?.stop();
    if(current?.button===button){stop();msg.textContent='';return;}
    stop();msg.textContent='';
    const audio=new Audio('./voice/'+id+'/'+key+'.mp3'+(id==='ru'?'?v=stress2':''));
    current={audio,button};button.setAttribute('aria-pressed','true');
    const fail=()=>{if(current?.audio===audio){stop();msg.textContent='Не удалось включить звук. Попробуй ещё раз.';}};
    audio.addEventListener('ended',()=>{if(current?.audio===audio)stop();},{once:true});
    audio.addEventListener('error',fail,{once:true});audio.play().catch(fail);
   };
   row.append(button);
  }
  if(row.children.length>1){panel.append(row,msg);}
 }
 window.MetroVoice={stop,mount};
})();
