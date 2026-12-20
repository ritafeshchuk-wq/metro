'use strict';
window.addMapPanButtons=function(addPan, redraw) {
 const zoom=document.querySelector('#map .zoom');
 if(!zoom)return;
 const toggle=document.createElement('button');
 toggle.type='button';
 toggle.className='pan-toggle';
 toggle.textContent='✥';
 toggle.setAttribute('aria-label','Стрелки перемещения');
 toggle.setAttribute('aria-expanded','false');
 toggle.setAttribute('aria-controls','map-pan-pad');
 toggle.title='Стрелки перемещения';
 const pad=document.createElement('div');
 pad.id='map-pan-pad';
 pad.className='pan-pad';
 pad.hidden=true;
 pad.setAttribute('role','group');
 pad.setAttribute('aria-label','Перемещение карты');
 const directions=[
  ['Вверх','↑',0,-1,'pan-up'],['Влево','←',-1,0,'pan-left'],
  ['Вниз','↓',0,1,'pan-down'],['Вправо','→',1,0,'pan-right']
 ];
 for(const [name,sign,x,y,cls] of directions) {
  const b=document.createElement('button');
  b.type='button'; b.className=cls; b.textContent=sign; b.title='Сдвинуть карту '+name.toLowerCase();
  b.setAttribute('aria-label',b.title); b.onclick=()=>addPan(x,y);
  pad.append(b);
 }
 function set(open){pad.hidden=!open; toggle.setAttribute('aria-expanded',String(open));redraw?.();}
 toggle.onclick=()=>set(pad.hidden);
 pad.addEventListener('keydown',e=>{if(e.key==='Escape'){set(false);toggle.focus();}});
 zoom.append(toggle,pad);
};
