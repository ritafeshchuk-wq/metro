'use strict';
(()=>{
 const facts=window.ATLAS_STATION_HISTORY??{};
 let current=null;
 function stop(){
  if(!current)return;
  const {audio,button}=current;current=null;
  audio.pause();audio.removeAttribute('src');audio.load();
  button.textContent='♪ Послушать';button.setAttribute('aria-pressed','false');
 }
 const element=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
 const link=(text,url)=>{
  const a=element('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
 };
 function mount(card,id){
  const row=facts[id];if(!row)return;
  const panel=element('details','','station-history');
  const label=element('summary','♪ Аудиогид по станции');
  const dates=element('span',row.opening?row.opening.slice(0,4):'','hist-year');
  if(row.opening)label.append(dates);
  panel.append(label);
  if(row.openingLabel)panel.append(element('p',row.openingLabel,'hist-open'));
  const btn=element('button','♪ Послушать','hist-listen');btn.type='button';
  btn.setAttribute('aria-pressed','false');btn.setAttribute('aria-label','Послушать историю станции');
  const msg=element('span','','hist-message');msg.setAttribute('role','status');
  btn.onclick=()=>{
   if(current?.button===btn){stop();msg.textContent='';return;}
   window.MetroVoice?.stop();window.MetroPhotoVoice?.stop();stop();
   msg.textContent='';
   const audio=new Audio(row.file);current={audio,button:btn};btn.textContent='■ Остановить';btn.setAttribute('aria-pressed','true');
   const fail=()=>{if(current?.audio===audio){stop();msg.textContent='Не удалось включить звук. Текст рассказа выше.';}};
   audio.addEventListener('ended',()=>{if(current?.audio===audio)stop();},{once:true});
   audio.addEventListener('error',fail,{once:true});
   audio.play().catch(fail);
  };
  panel.addEventListener('toggle',()=>{if(!panel.open&&current?.button===btn)stop();});
  if(row.file)panel.append(btn,msg);
  if(row.openingNote)panel.append(element('p',row.openingNote,'hist-context'));
  if(row.fact)panel.append(element('p',row.fact,'hist-fact'));
  const links=element('div','','hist-links');
  if(row.source)links.append(link(row.factSource&&row.factSource!==row.source?'Дата открытия':'Источник',row.source));
  if(row.factSource&&row.factSource!==row.source)links.append(link('Источник факта',row.factSource));
  if(links.children.length)panel.append(links);
  const voiceRow=card.querySelector('.say-row');
  if(voiceRow)voiceRow.after(panel);else card.append(panel);
 }
 window.MetroStationHistory={stop,mount};
 window.addEventListener('pagehide',stop);
})();
