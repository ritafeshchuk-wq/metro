'use strict';
window.MetroWater=function({ctx,info,hint,stops,clearStation,openStation,center,fitAll,redraw}){
 const D=window.ATLAS_WATER??{routes:[]}, nav=document.querySelector('main > nav');
 const section=document.getElementById('map');
 const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(text,action,cls)=>{const n=el('button',text,cls);n.type='button';n.onclick=action;return n;};
 const external=(s,u)=>{const n=el('a',s);n.href=u;n.target='_blank';n.rel='noopener noreferrer';return n;};
 let enabled=false,choice=null,rendered=[];
 const lines=D.routes.map(route=>{
  const path=new Path2D();
  for(const coords of route.paths??[]){if(coords.length<2)continue;path.moveTo(...coords[0]);for(const p of coords.slice(1))path.lineTo(...p);}
  return {...route,path};
 });
 const menu=el('section','','water-menu');menu.id='water-menu';menu.hidden=true;menu.setAttribute('aria-label','Водные маршруты');
 const trigger=btn('По воде',()=>{if(menu.hidden)showMenu();else hideMenu(true);},'water-trigger');
 trigger.setAttribute('aria-controls',menu.id);trigger.setAttribute('aria-expanded','false');
 if(lines.length||D.note){nav.insertBefore(trigger,nav.querySelector('.tour-air-direct')?.nextSibling||nav.querySelector('.tour-rail'));section.append(menu);}
 function showMenu(){clearStation();menu.hidden=false;trigger.setAttribute('aria-expanded','true');redraw();}
 function hideMenu(focus=false){menu.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus();}
 const close=btn('×',()=>{hideMenu(true);redraw();},'close');close.setAttribute('aria-label','Закрыть водные маршруты');
 const msg=el('p',D.note||'Выберите линию, чтобы увидеть причалы. Расписание и дни работы уточняйте у перевозчика.','tour-note');
 const list=el('div','','tour-list');
 const toggles=el('div','','tour-controls');
 const all=btn('Все линии на карте',()=>{
  choice=null;enabled=true;hideMenu(true);const pts=lines.filter(x=>x.kind!=='seasonal').flatMap(x=>x.stops);
  if(pts.length>1)fitAll(pts);else redraw();
 },'tour-toggle');
 const hide=btn('Скрыть водный слой',()=>{enabled=false;choice=null;hideMenu(true);redraw();},'tour-toggle');
 toggles.append(all,hide);
 if(!lines.some(x=>x.kind!=='seasonal'))all.hidden=true;
 if(!lines.length)hide.hidden=true;
 menu.append(el('h2','Водные маршруты'),close,msg,toggles,list);
 if(D.guide){const more=el('div','','tour-links');more.append(external(D.guideLabel||'Сайт перевозчика и расписание',D.guide));menu.append(more);}
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'){hideMenu(true);redraw();}});
 const category=r=>r.kind==='seasonal'?'Сезонный прогулочный маршрут':r.kind==='tour'?'Прогулочный маршрут':r.kind==='Абра по запросу'?'Переправа по запросу':'Регулярный маршрут';
 const routeBadge=r=>{
  const tag=el('span',r.short||r.id,'water-id');tag.style.backgroundColor=r.color;return tag;
 };
 for(const route of lines) {
  const b=btn('',()=>showRoute(route));
  const title=el('span',route.name);
  title.append(el('small',category(route),'tour-distance'));
  b.append(routeBadge(route),title);list.append(b);
 }
 function createCard(title,description,kind){
  clearStation();hideMenu();hint.hidden=true;info.hidden=false;
  const close=btn('×',()=>{clearStation();redraw();},'close');
  close.setAttribute('aria-label','Закрыть карточку');
  info.replaceChildren(el('p',kind,'station-top tour-kicker'),el('h2',title,'station-name'),close);
  if(description)info.append(el('p',description,'tour-note'));
 }
 function showRoute(route) {
  enabled=true;choice=route.id;
  createCard(route.name,[category(route)+'.', route.note].filter(Boolean).join(' '),'ВОДНЫЙ МАРШРУТ');
  const stops=el('div','','water-stop-list');
  route.stops.forEach(p=>stops.append(btn(p.name,()=>showPier(p,[route],true),'water-stop')));
  if(route.stops.length)info.append(stops);
  info.append(el('div','','tour-links'));
  info.lastChild.append(external('Источник и расписание',route.source));
  const points=route.stops.concat((route.paths??[]).flatMap(path=>path.map(([x,y])=>({x,y}))));
  fitAll(points);redraw();
 }
 function showPier(p,uses,move=false){
  createCard(p.name,p.note||'Нажмите на маршрут, чтобы увидеть его причалы и источник расписания.','ПРИЧАЛ');
  const rs=el('div','','water-stop-list');
  for(const r of uses)rs.append(btn(r.name,()=>showRoute(r),'water-stop'));
  info.append(rs);
  const links=el('div','','tour-stations');
  for(const id of new Set(uses.flatMap(r=>r.stops.filter(a=>a.name===p.name).flatMap(a=>a.metro??[])))){
    const s=stops.get(id);if(s)links.append(btn('Метро: '+s[3],()=>openStation(s),'tour-station'));
  }
  if(links.children.length)info.append(links);
  const sources=el('div','','tour-links');
  if(Number.isFinite(p.lat)&&Number.isFinite(p.lon))sources.append(external('Причал на подробной карте','https://www.openstreetmap.org/?mlat='+p.lat+'&mlon='+p.lon+'#map=17/'+p.lat+'/'+p.lon));
  if(sources.children.length)info.append(sources);
  if(move)center(p);redraw();
 }
 const active=()=>enabled?lines.filter(r=>choice?r.id===choice:r.kind!=='seasonal'):[];
 function track(z) {
  const visible=active();if(!visible.length)return;
  ctx.save();ctx.globalAlpha=.92;ctx.lineCap='round';ctx.lineJoin='round';
  for(const r of visible){
   ctx.strokeStyle='#ffffff';ctx.lineWidth=(choice?5:3.9)/z;ctx.setLineDash([]);ctx.stroke(r.path);
   ctx.strokeStyle=r.color;ctx.lineWidth=(choice?3.5:2.5)/z;ctx.setLineDash(r.kind==='seasonal'?[3/z,3/z]:[8/z,3/z]);ctx.stroke(r.path);
  }
  ctx.restore();
 }
 function layout(z,tx,ty,w,h,space){
  rendered=[];const groups=new Map();
  for(const r of active())for(const p of r.stops){
   const key=p.name.toLowerCase()+'-'+Math.round(p.x/2)+'-'+Math.round(p.y/2);
   if(!groups.has(key))groups.set(key,{p,uses:[]});
   groups.get(key).uses.push(r);
  }
  for(const {p,uses} of groups.values()){
   const x=p.x*z+tx,y=p.y*z+ty;
   if(x<8||x>w-8||y<8||y>h-8||rendered.some(q=>Math.hypot(q.x-x,q.y-y)<14))continue;
   rendered.push({p,uses,x,y});space.block(x-6,y-6,12,12,2);
  }
 }
 function paint(z,space){
  if(!rendered.length)return;
  ctx.save();ctx.font='700 11px system-ui';ctx.textAlign='left';ctx.textBaseline='middle';
  for(const {x,y,p,uses} of rendered){
   ctx.beginPath();ctx.roundRect?ctx.roundRect(x-5.8,y-5.8,11.6,11.6,2.4):ctx.rect(x-5.8,y-5.8,11.6,11.6);
   ctx.fillStyle=uses[0].color;ctx.strokeStyle='white';ctx.lineWidth=1.6;ctx.fill();ctx.stroke();
   if(z<1.10&&!(choice&&z>.63))continue;
   const name=p.name.length>26?p.name.slice(0,25)+'…':p.name,w=ctx.measureText(name).width+8;
   const pos=space.place([[x+10,y-9],[x-w-10,y-9],[x-w/2,y+10],[x-w/2,y-26]],w,16);
   if(pos){ctx.fillStyle='#f6fbfff5';ctx.fillRect(...pos,w,16);ctx.fillStyle='#104960';ctx.fillText(name,pos[0]+4,pos[1]+8.5);}
  }
  ctx.restore();
 }
 function pick(x,y,stationD2){
  let found,dd=12**2;
  for(const hit of rendered){const d=(x-hit.x)**2+(y-hit.y)**2;if(d<dd){dd=d;found=hit;}}
  if(!found||(stationD2<36&&dd>stationD2))return false;
  showPier(found.p,found.uses,false);return true;
 }
 return {track,layout,paint,pick,hideMenu};
};
