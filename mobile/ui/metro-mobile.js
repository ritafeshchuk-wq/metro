'use strict';

const MetroFavorites = (() => {
 const cities = ['moscow', 'new-york', 'beijing', 'seoul', 'london'];
 const key = 'atlas.savedStations.v1';
 function read(persistence) {
  try {
   const saved = JSON.parse(persistence.getItem(key) || '[]');
   if (!Array.isArray(saved)) return [];
   return saved.filter(row => row && cities.includes(row.city) &&
    typeof row.id === 'string' && /^[a-z0-9]+$/i.test(row.id) &&
    typeof row.name === 'string' && row.name.length>0 && row.name.length<200);
  } catch { return []; }
 }
 function toggle(persistence, station) {
  const saved = read(persistence);
  const index = saved.findIndex(row => row.city === station.city && row.id === station.id);
  if (index >= 0) saved.splice(index, 1);
  else saved.unshift(station);
  persistence.setItem(key, JSON.stringify(saved));
  return index < 0;
 }
 return {read, toggle};
})();

if (typeof module !== 'undefined') module.exports = MetroFavorites;
if (typeof window !== 'undefined') (() => {
 const names = {moscow:'Москва', 'new-york':'Нью-Йорк', beijing:'Пекин', seoul:'Сеул', london:'Лондон'};
 const city = document.body.dataset.mobileCity;
 const create = (tag, text, cls) => {
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(cls)el.className=cls;
  return el;
 };
 const store = {getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)};
 const savedButton = create('button','☆ Избранное','mobile-saved-button');
 savedButton.type='button';
 savedButton.setAttribute('aria-haspopup','dialog');
 document.querySelector('.atlas-brand').after(savedButton);

 const dialog = create('dialog','','mobile-saved');
 dialog.setAttribute('aria-labelledby','mobile-saved-title');
 const top=create('header');
 const title=create('h2','Избранное');
 title.id='mobile-saved-title';
 const close=create('button','Готово');close.type='button';close.onclick=()=>dialog.close();
 top.append(title,close);dialog.append(top);
 const items=create('div','','mobile-saved-items');dialog.append(items);
 document.body.append(dialog);

 const status=create('p','','mobile-status');
 status.setAttribute('role','status');
 document.body.append(status);
 let openLocal=()=>false;
 const inCity=(row)=> {
  if(row.city===city) { dialog.close();openLocal(row.id);return; }
  const link=new URL('../'+row.city+'/index.html',document.baseURI);
  link.hash=new URLSearchParams({stop:row.id}).toString();
  location.assign(link);
 };
 function loadSaved() {
  items.replaceChildren();
  const rows=MetroFavorites.read(store);
  if(!rows.length)items.append(create('p','Открой станцию и нажми «В избранное». Сохранённые станции доступны и без интернета.'));
  for(const row of rows) {
   const button=create('button',row.name,'mobile-saved-station');button.type='button';
   button.append(create('span',names[row.city]));button.onclick=()=>inCity(row);
   items.append(button);
  }
 }
 savedButton.onclick=()=>{loadSaved();dialog.showModal();};
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});

 function ready(open) {
  openLocal=open;
  const id=new URLSearchParams(location.hash.slice(1)).get('stop');
  if(id&&/^[a-z0-9]+$/i.test(id))requestAnimationFrame(()=>{
   history.replaceState(null,'',location.pathname+location.search);
   if(!openLocal(id)) status.textContent='Эта станция не найдена в текущем атласе.';
  });
 }
 function station(card,row) {
  const entry={id:String(row[0]),city,name:row[3]};
  const b=create('button','','mobile-favorite');b.type='button';
  function paint(on) {
   b.textContent=on?'★ В избранном':'☆ В избранное';
   b.setAttribute('aria-pressed',String(on));
  }
  paint(MetroFavorites.read(store).some(x=>x.city===city&&x.id===entry.id));
  b.onclick=()=>{
   try{paint(MetroFavorites.toggle(store,entry));}
   catch{status.textContent='Не удалось сохранить станцию на этом устройстве.';}
  };
  card.append(b);
 }
 function network() {
  status.textContent=navigator.onLine?'':'Без сети · схема и озвучка доступны';
  document.body.classList.toggle('atlas-offline',!navigator.onLine);
 }
 window.addEventListener('online',network);
 window.addEventListener('offline',network);
 network();

 document.addEventListener('click',e=>{
  if(e.defaultPrevented)return;
  const a=e.target.closest?.('a');
  if(!a)return;
  const url=new URL(a.href,document.baseURI);
  const browser=window.Capacitor?.Plugins?.Browser;
  if(!browser || url.origin===location.origin || url.protocol!=='https:')return;
  e.preventDefault();
  browser.open({url:url.href}).catch(()=>{status.textContent='Не удалось открыть ссылку.';});
 });
 window.MetroMobile={ready,station};
})();
