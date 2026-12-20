'use strict';
(()=>{
 const {stations={},sources=[]}=window.ATLAS_STATION_DEPTH??{};
 const types={underground:'Подземная',elevated:'Надземная','at-grade':'Наземная','open-cut':'На открытом участке ниже уровня улицы',mixed:'Платформы на разных уровнях'};
 const number=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
 function describe(row){
  if(!row)return 'Нет подтверждённых данных';
  if(Number.isFinite(row.meters))return (row.approx?'Около ':'')+number.format(row.meters)+' м';
  if(Number.isFinite(row.min)&&Number.isFinite(row.max))return (row.approx?'Около ':'')+number.format(row.min)+'–'+number.format(row.max)+' м';
  if(typeof row.label==='string' && row.label)return row.label;
  return row.kind==='underground'?'Подземная · глубина не подтверждена':types[row.kind]??'Нет подтверждённых данных';
 }
 function element(tag,text,cls){
  const element=document.createElement(tag);if(text)element.textContent=text;if(cls)element.className=cls;return element;
 }
 function mount(card,id){
  const row=Object.hasOwn(stations,id)?stations[id]:null;
  const panel=element('dl','','station-depth');
  const label=element('dt','Глубина залегания');
  const value=element('dd',describe(row));
  panel.append(label,value);
  if(row?.note)value.append(element('span',row.note,'depth-note'));
  const source=sources[row?.source];
  if(source?.url?.startsWith('https://')){
   const link=element('a','Источник ↗','depth-source');
   link.href=source.url;link.target='_blank';link.rel='noopener noreferrer';
   link.setAttribute('aria-label','Источник сведений о глубине или типе платформы: '+source.label);
   link.title=source.label;value.append(link);
  }
  card.append(panel);
 }
 window.MetroStationDepth={mount};
})();
