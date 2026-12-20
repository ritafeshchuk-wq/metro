'use strict';
(()=>{
const D=window.METRO;
const by=id=>document.getElementById(id);
if(!D){by('error').hidden=false;return;}
const cv=by('surface'), ctx=cv.getContext('2d'), input=by('query'), out=by('results'), info=by('station');
const P=new Map(D.stops.map(s=>[s[0],s])), paths=[], lands=[];
const S=D.stops, T=D.links.map(([a,b])=>[P.get(a),P.get(b)]).filter(a=>a.every(Boolean));
for(const [rid,edges] of Object.entries(D.tracks)){const p=new Path2D();for(const [x,y,a,b] of edges){p.moveTo(x,y);p.lineTo(a,b);}paths.push([rid,'#'+D.routes[rid][0],p]);}
for(const v of D.land){const p=new Path2D();p.moveTo(...v[0]);for(const pt of v.slice(1))p.lineTo(...pt);p.closePath();lands.push(p);}
const walks=(D.walks??[]).map(([a,b])=>[P.get(a),P.get(b)]).filter(a=>a.every(Boolean));
const WM={}; for(const [a,b] of walks){(WM[a[0]]??=[]).push(b);(WM[b[0]]??=[]).push(a);}
const realBox=ss=>{const x=ss.map(s=>s[1]),y=ss.map(s=>s[2]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];};
const wholeBox=realBox(S);
const route=by('route');let filter='';
let w=0,h=0,dpr=1,z=1,tx=0,ty=0,minZ=.2,short=true,active=null,paint=0,currentArea=null;
const M={};for(const [a,b] of T){(M[a[0]]??=[]).push(b);(M[b[0]]??=[]).push(a);}
const redraw=()=>{if(!paint)paint=requestAnimationFrame(draw);};
const liveBase=window.makeLiveAtlasBase?.('moscow',redraw);
function fit(B,padding=40){
 const q=Math.max(50,B[2]-B[0]),r=Math.max(50,B[3]-B[1]);
 z=Math.min(Math.max(60,w-padding*2)/q,Math.max(60,h-padding*2)/r);
 tx=w/2-z*(B[0]+B[2])/2;ty=h/2-z*(B[1]+B[3])/2;redraw();
}
function markArea(area){currentArea=area;document.querySelectorAll('nav button[data-area],#whole').forEach(el=>el.classList.toggle('active',(el.dataset.area??null)===area));}
function all(){markArea(null);fit(wholeBox,30);minZ=z*.75;}
function resize(){
 const box=cv.getBoundingClientRect();const ow=w,oh=h;
 w=box.width;h=box.height;if(!w||!h)return;
 dpr=Math.min(devicePixelRatio||1,2.4);cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
 if(!ow||!oh)all();else{tx+=(w-ow)/2;ty+=(h-oh)/2;minZ=Math.min((w-45)/(wholeBox[2]-wholeBox[0]),(h-45)/(wholeBox[3]-wholeBox[1]))*.7;redraw();}
}
const clamp=v=>Math.min(11,Math.max(Math.max(.04,minZ),v));
function zoomAt(x,y,newZ){const f=clamp(newZ)/z;tx=x+(tx-x)*f;ty=y+(ty-y)*f;z*=f;redraw();}
function pos(s){return [s[1]*z+tx,s[2]*z+ty];}
function shortName(n){
 n=n.replace(/-я улиц[аы]/g,'-я ул.').replace(/-я авеню/g,'-я ав.').replace(/Колледж/g,'Колл.').replace(/университет/gi,'ун-т').replace(/Всемирный торговый центр/,'ВТЦ');
 if(n.length>25)n=n.split(/(?<=[а-я.])[-/]/i)[0].trim();
 return n.length>27?n.slice(0,25)+'…':n;
}
const landmarks=window.MetroLandmarks({
 stops:P,routes:D.routes,ctx,info,hint:by('hint'),stopVoice:()=>window.MetroVoice?.stop(),
 clearStation:()=>card(null),openStation:s=>{if(filter&&!s[5].includes(filter)){filter='';route.value='';markArea(null);}card(s,true);},
 fitAll:pins=>{markArea(null);filter='';route.value='';const B=realBox(pins.map(p=>[null,p.x,p.y]));fit(B,Math.min(w,h)*.15);z=clamp(z);tx=w*.5-z*(B[0]+B[2])/2;ty=h*.5-z*(B[1]+B[3])/2;redraw();},
 center:p=>{z=clamp(Math.max(z,Math.min(w,h)/300,1.15));tx=w*.5-z*p.x;ty=h*.34-z*p.y;},redraw
});
const water=window.MetroWater({ctx,info,hint:by('hint'),stops:P,
 clearStation:()=>card(null),openStation:s=>{if(filter&&!s[5].includes(filter)){filter='';route.value='';markArea(null);}card(s,true);},
 fitAll:pins=>{if(!pins.length)return;markArea(null);filter='';route.value='';const B=realBox(pins.map(p=>[null,p.x,p.y]));fit(B,Math.min(w,h)*.15);z=clamp(z);tx=w*.5-z*(B[0]+B[2])/2;ty=h*.5-z*(B[1]+B[3])/2;redraw();},
 center:p=>{z=clamp(Math.max(z,Math.min(w,h)/300,1.15));tx=w*.5-z*p.x;ty=h*.34-z*p.y;},redraw
});
function draw(){
 paint=0;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.fillStyle='#f7f5ee';ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(tx,ty);ctx.scale(z,z);ctx.lineJoin='round';ctx.lineCap='round';
 ctx.fillStyle='#FCF8ED';ctx.strokeStyle='#C2D7E1';ctx.lineWidth=1/z;for(const p of lands){ctx.fill(p);ctx.stroke(p);}
 if(liveBase){liveBase(ctx,z,{w,h,tx,ty},window.drawAtlasBase??(()=>{}));window.drawAtlasBuildings?.(ctx,z);}else window.drawAtlasBase?.(ctx,z);
 water.track(z);
 if(landmarks.rails()){
 ctx.lineWidth=(z<.42?2.3:z<.85?2.8:3.6)/z;
 for(const [rid,color,p] of paths){ctx.strokeStyle=color;ctx.globalAlpha=!filter||filter===rid?1:.11;ctx.stroke(p);}ctx.globalAlpha=1;
 if(z>.52){ctx.strokeStyle='#3A4B5B';ctx.lineWidth=1/z;ctx.setLineDash([2/z,2/z]);ctx.beginPath();
 for(const [a,b] of T){ctx.moveTo(a[1],a[2]);ctx.lineTo(b[1],b[2]);}ctx.stroke();ctx.setLineDash([]);}
 }
 ctx.restore();
 if((z>.40||active)&&landmarks.rails()){
  ctx.strokeStyle='#714a28';ctx.lineWidth=1.6;ctx.setLineDash([4,3]);
  for(const [a,b] of walks){
   if(filter&&!a[5].includes(filter)&&!b[5].includes(filter))continue;
   if(z<=.40&&active!==a&&active!==b)continue;
   ctx.beginPath();ctx.moveTo(...pos(a));ctx.lineTo(...pos(b));ctx.stroke();
  }
  ctx.setLineDash([]);
 }
 const labelSpace=window.newAtlasLabelSpace(cv,w,h);
 landmarks.layout(z,tx,ty,w,h,labelSpace);
 water.layout(z,tx,ty,w,h,labelSpace);
 ctx.textAlign='left';
 const candidates=[];
 for(const s of S){
  const [x,y]=pos(s);
  const paired=active&&(M[active[0]]??[]).includes(s); const subdued=filter&&!s[5].includes(filter); if(subdued&&s!==active&&!paired)continue;
  if(x<-12||x>w+12||y<-12||y>h+12)continue;
  const r=s===active?6.6:(s[5].length>1||M[s[0]]?.length)?4.25:z<.40?2.0:z<.85?2.65:3.2;
  if(s===active){ctx.beginPath();ctx.arc(x,y,12.5,0,2*Math.PI);ctx.fillStyle='#3A8EDF44';ctx.fill();}
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=s===active?'#2674B9':s[8]===false?'#DDDDD8':'white';ctx.strokeStyle='#223954';ctx.lineWidth=s===active?2.4:(s[5].length>1||M[s[0]]?.length)?1.55:1;ctx.fill();ctx.stroke();
  labelSpace.block(x-r,y-r,2*r,2*r,1);
  if(short&&s!==active)candidates.push([s,x,y]);
 }
 if(short){
  ctx.font='600 11px system-ui';const ordered=candidates.sort((a,b)=>b[0][5].length-a[0][5].length);
  for(const [s,x,y] of ordered){
   const label=shortName(s[3]),tw=ctx.measureText(label).width+8;
   if(z<.45&&s[5].length<2&&!M[s[0]]?.length)continue;
   const opts=[[x+8,y-17],[x-8-tw,y-17],[x+8,y+7],[x-8-tw,y+7],[x-tw/2,y-23],[x-tw/2,y+8]];
   const box=labelSpace.place(opts,tw,16,2);
   if(!box)continue;const [p,q]=box;ctx.fillStyle='#FFFFFFEC';ctx.fillRect(p,q,tw,16);ctx.fillStyle='#18354A';ctx.fillText(label,p+4,q+11.5);
  }
 }
 landmarks.paint(z,w,h,labelSpace);
 water.paint(z,labelSpace);
 window.labelAtlasBase?.(ctx,z,tx,ty,w,h,labelSpace);
 ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#657F92';
 for(const [n,x,y] of D.places){
  const u=x*z+tx,v=y*z+ty,a=ctx.measureText(n).width+8;
  if(labelSpace.place([[u-a/2,v-11]],a,15,2))ctx.fillText(n,u,v);
 }
}
function node(tag,text,className){const el=document.createElement(tag);if(text)el.textContent=text;if(className)el.className=className;return el;}
function card(s,recenter=false){
 window.MetroStationHistory?.stop();
 window.MetroPhotoVoice?.stop();
 window.clearAtlasPhoto?.(info);landmarks.reset();water.hideMenu();
 window.MetroVoice?.stop();
 active=s;
 if(!s){info.hidden=true;by('hint').hidden=false;redraw();return;}
 by('hint').hidden=true;info.hidden=false;info.replaceChildren(
  node('p',s[8]===false?'СТАНЦИЯ ВРЕМЕННО ЗАКРЫТА':M[s[0]]?.length?'ПЕРЕСАДОЧНАЯ СТАНЦИЯ':'МОСКВА'),node('h2',s[3],'station-name'),node('p',s[4],'english'),node('p',s[7],'mandarin')
 );
 const close=node('button','×','close');close.setAttribute('aria-label','Закрыть карточку');close.onclick=()=>card(null);info.append(close);
 const same=(M[s[0]]??[]).filter(n=>n[3]===s[3]&&Math.hypot(n[1]-s[1],n[2]-s[2])<2);
 const badges=node('div','','pills');
 for(const id of [...new Set([s,...same].flatMap(a=>a[5]))]){const [bg,fg,t,name]=D.routes[id];const el=node('span',t,'route');el.title=name;el.setAttribute('aria-label',name);el.style.backgroundColor='#'+bg;el.style.color='#'+fg;badges.append(el);}
 info.append(badges);
 window.MetroVoice?.mount(info,s);
 window.MetroStationDepth?.mount(info,s[0]);
 window.MetroStationHistory?.mount(info,s[0]);
 const directions=[s,...same].flatMap(a=>D.directions?.[a[0]]??[]);
 const tip=D.tips?.[s[3]];
 if(directions.length){
  const fold=node('details','','directions');
  const label=node('summary','Куда едет поезд?');
  fold.append(label);
  if(tip){
   fold.open=true;
   const box=node('p',tip[0]);
   const source=node('a',' Справочник метро ↗');source.href=tip[1];source.target='_blank';source.rel='noopener';
   box.append(source);fold.append(box);
  }
  for(const [rid,nid,term] of directions){
   const n=P.get(nid);if(!n)continue;
   const line=node('div','','dirline');
   const [bg,fg,t]=D.routes[rid],badge=node('span',t,'route');badge.style.backgroundColor='#'+bg;badge.style.color='#'+fg;
   const caption=node('div','','dirlabel');
   caption.append(node('b',term?'В сторону «'+term+'»':'По кольцу через «'+n[3]+'»'));
   caption.append(node('small','Следующая: '+n[3]));
   line.append(badge,caption);fold.append(line);
  }
  fold.append(node('p','На станции смотри указатель с направлением: схема не показывает левую или правую сторону платформы.','transfer-help'));
  info.append(fold);
 }
 for(const walk of WM[s[0]]??[]){
  const block=node('div','','walk');
  block.append(node('p','Пеший переход между станциями','walk-title'));
  const next=node('button','Переход на «'+walk[3]+'» · '+walk[5].join(', ')+' →','walk-link');
  next.onclick=()=>{if(filter&&!walk[5].includes(filter)){filter='';route.value='';markArea(null);}card(walk,true);};
  block.append(next,node('p','Переход между отдельными станциями.','transfer-help'));info.append(block);
 }
 const nearby=[...new Set(M[s[0]]??[])].filter(n=>!(WM[s[0]]??[]).includes(n)&&!same.includes(n));
 if(nearby.length){const nav=node('div','','nearby');nav.append(node('span','Пересадки:'));for(const n of nearby){const el=node('button',n[3]);el.onclick=()=>{if(filter&&!n[5].includes(filter)){filter='';route.value='';markArea(null);}card(n,true);};nav.append(el);}info.append(nav);}
 landmarks.addStationLinks(s);
 if(recenter){z=Math.max(z,Math.min(w,h)/420,1.3);tx=w*.52-z*s[1];ty=h*.46-z*s[2];}
 redraw();
}
function tap(x,y){
 let best=null,dd=24**2;
 for(const s of S){if(filter&&!s[5].includes(filter))continue;const [a,b]=pos(s),d=(a-x)**2+(b-y)**2;if(d<dd){best=s;dd=d;}}
 if(!water.pick(x,y,dd)&&!landmarks.pick(x,y,dd))card(best);
}
function get(e){const B=cv.getBoundingClientRect();return {x:e.clientX-B.x,y:e.clientY-B.y};}
window.bindMapTouch(cv,{
 clamp, tap, read:()=>({z,tx,ty}), start:()=>{out.hidden=true;},
 write:v=>{({z,tx,ty}=v);redraw();}
});
let drag=null;
cv.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'||e.button!==0||drag)return;
 const q=get(e);
 drag={id:e.pointerId,x:q.x,y:q.y,tx,ty,moved:false};
 cv.setPointerCapture(e.pointerId);out.hidden=true;
});
cv.addEventListener('pointermove',e=>{
 if(drag?.id!==e.pointerId)return;
 const q=get(e),dx=q.x-drag.x,dy=q.y-drag.y;
 if(!drag.moved && Math.hypot(dx,dy)<6)return;
 drag.moved=true;tx=drag.tx+dx;ty=drag.ty+dy;redraw();
});
function end(e){
 if(drag?.id!==e.pointerId)return;
 const previous=drag;drag=null;
 const q=get(e);
 if(e.type==='pointerup'&&!previous.moved&&Math.hypot(q.x-previous.x,q.y-previous.y)<6)tap(q.x,q.y);
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(ev,end);
cv.addEventListener('wheel',e=>{e.preventDefault();const p=get(e);zoomAt(p.x,p.y,z*(e.deltaY>0?.88:1.13));},{passive:false});
cv.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='=')zoomAt(w/2,h/2,z*1.35);else if(e.key==='-')zoomAt(w/2,h/2,z/1.35);else{const d={ArrowLeft:[50,0],ArrowRight:[-50,0],ArrowUp:[0,50],ArrowDown:[0,-50]}[e.key];if(!d)return;tx+=d[0];ty+=d[1];redraw();}e.preventDefault();});
by('plus').onclick=()=>zoomAt(w/2,h/2,z*1.4);by('minus').onclick=()=>zoomAt(w/2,h/2,z/1.4);
window.addMapPanButtons((x,y)=>{const step=Math.max(40,Math.min(96,Math.round(Math.min(w,h)*.18)));tx+=x*step;ty+=y*step;redraw();},redraw);
by('whole').onclick=by('reset').onclick=()=>{filter='';route.value='';card(null);all();};
document.querySelectorAll('[data-area]').forEach(b=>b.onclick=()=>{
 card(null);markArea(b.dataset.area);filter=b.dataset.area.startsWith('L')?b.dataset.area.slice(1):'';route.value=filter;
 const ss=filter?S.filter(s=>s[5].includes(filter)):S.filter(s=>s[5].includes('5'));
 fit(realBox(ss),58);
});
for(const [id,rec] of Object.entries(D.routes)){const o=node('option',rec[3]);o.value=id;route.append(o);}
route.onchange=()=>{filter=route.value;card(null);markArea(null);if(!filter)all();else fit(realBox(S.filter(s=>s[5].includes(filter))),55);};
by('short').onclick=e=>{short=!short;e.currentTarget.setAttribute('aria-pressed',String(short));redraw();};
function normalize(s){return s.toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9\u3400-\u9fff]+/g,' ').trim();}
const search=S.map(s=>[s,normalize(s[3]+' '+s[4]+' '+s[7])]);
function searchNow(){
 const q=normalize(input.value);out.replaceChildren();out.hidden=!q;
 if(!q)return;
 const words=q.split(' ');const matches=search.filter(([,a])=>words.every(w=>a.includes(w))).slice(0,12);
 const tourMatches=landmarks.search(words,normalize,out,p=>{out.hidden=true;input.value=p.name;input.blur();landmarks.show(p,true);});
 if(!matches.length&&!tourMatches){out.append(node('p','Ничего не найдено'));return;}
 for(const [s] of matches){const btn=node('button',s[3]);btn.append(node('small',s[4]+' · '+s[7]+' · '+s[5].map(x=>D.routes[x][2]).join(' ')));btn.onclick=()=>{out.hidden=true;if(filter&&!s[5].includes(filter)){filter='';route.value='';markArea(null);}input.value=s[3];input.blur();card(s,true);};out.append(btn);}
}
input.oninput=searchNow;input.onfocus=searchNow;
input.addEventListener('keydown',e=>{if(e.key==='Escape')out.hidden=true;else if(e.key==='Enter'&&!out.hidden)out.querySelector('button')?.click();});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))out.hidden=true;});window.addEventListener('blur',()=>{drag=null;});
if(window.ResizeObserver)new ResizeObserver(resize).observe(cv);else window.addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',redraw);
window.visualViewport?.addEventListener('scroll',redraw);
resize();
})();
