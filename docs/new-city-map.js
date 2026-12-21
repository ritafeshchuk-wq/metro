'use strict';
(()=>{
const D=window.METRO,C=window.ATLAS_EXPANSION;
const by=id=>document.getElementById(id);
if(!D){by('error').hidden=false;return;}
const cv=by('surface'), ctx=cv.getContext('2d'), input=by('query'), out=by('results'), info=by('station');
const P=new Map(D.stops.map(s=>[s[0],s])), paths=[], lands=[];
const S=D.stops, T=D.links.map(([a,b])=>[P.get(a),P.get(b)]).filter(a=>a.every(Boolean));
for(const [rid,edges] of Object.entries(D.tracks)){const p=new Path2D();for(const [x,y,a,b] of edges){p.moveTo(x,y);p.lineTo(a,b);}paths.push([rid,'#'+D.routes[rid][0],p]);}
for(const v of D.land){const p=new Path2D();p.moveTo(...v[0]);for(const pt of v.slice(1))p.lineTo(...pt);p.closePath();lands.push(p);}
const walks=(D.walks??[]).map(([a,b])=>[P.get(a),P.get(b)]).filter(a=>a.every(Boolean));
const WM=new Map(walks.flatMap(([a,b])=>[[a[0],b],[b[0],a]]));
const realBox=ss=>{const x=ss.map(s=>s[1]),y=ss.map(s=>s[2]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];};
const wholeBox=realBox(S.filter(s=>s[5].some(r=>!D.modes?.[r]||D.modes[r]==='metro')));
const route=by('route'), modes=D.modes??{};
let filter='',other=false;
const otherRoutes=rid=>modes[rid]&&modes[rid]!=='metro';
const visibleStop=s=>other || s[5].some(r=>!otherRoutes(r));
const openFromPlace=s=>{
 if(filter&&!s[5].includes(filter)){filter='';route.value='';markArea(null);}
 if(!visibleStop(s))setOther(true);
 card(s,true);
};
const switchOther=Object.values(modes).some(k=>k!=='metro')?node('button','Электрички и трамваи'):null;
function setOther(value){
 other=value;switchOther?.setAttribute('aria-pressed',String(other));redraw();
}
if(switchOther){
 switchOther.setAttribute('aria-pressed','false');
 switchOther.onclick=()=>{setOther(!other);if(!other&&filter&&otherRoutes(filter)){filter='';route.value='';}card(null);};
 route.before(switchOther);
}

let w=0,h=0,dpr=1,z=1,tx=0,ty=0,minZ=.2,short=true,active=null,paint=0,currentArea=null;
const M={};for(const [a,b] of T){(M[a[0]]??=[]).push(b);(M[b[0]]??=[]).push(a);}
const redraw=()=>{if(!paint)paint=requestAnimationFrame(draw);};
const liveBase=window.makeLiveAtlasBase?.(C.city,redraw);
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
 if(!ow||!oh){minZ=.05;markArea('Center');fit(D.areas.Center,27);}else{tx+=(w-ow)/2;ty+=(h-oh)/2;minZ=Math.min((w-45)/(wholeBox[2]-wholeBox[0]),(h-45)/(wholeBox[3]-wholeBox[1]))*.7;redraw();}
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
 clearStation:()=>card(null),openStation:openFromPlace,
 fitAll:pins=>{markArea(null);filter='';route.value='';const B=realBox(pins.map(p=>[null,p.x,p.y]));fit(B,Math.min(w,h)*.15);z=clamp(z);tx=w*.5-z*(B[0]+B[2])/2;ty=h*.5-z*(B[1]+B[3])/2;redraw();},
 center:p=>{z=clamp(Math.max(z,Math.min(w,h)/300,1.15));tx=w*.5-z*p.x;ty=h*.34-z*p.y;},redraw
});
const water=window.MetroWater({ctx,info,hint:by('hint'),stops:P,
 clearStation:()=>card(null),openStation:openFromPlace,
 fitAll:pins=>{if(!pins.length)return;markArea(null);filter='';route.value='';const B=realBox(pins.map(p=>[null,p.x,p.y]));fit(B,Math.min(w,h)*.15);z=clamp(z);tx=w*.5-z*(B[0]+B[2])/2;ty=h*.5-z*(B[1]+B[3])/2;redraw();},
 center:p=>{z=clamp(Math.max(z,Math.min(w,h)/300,1.15));tx=w*.5-z*p.x;ty=h*.34-z*p.y;},redraw
});
function draw(){
 paint=0;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.fillStyle='#F9F5EC';ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(tx,ty);ctx.scale(z,z);ctx.lineJoin='round';ctx.lineCap='round';
 ctx.fillStyle='#FCF8ED';ctx.strokeStyle='#C2D7E1';ctx.lineWidth=1/z;for(const p of lands){ctx.fill(p);ctx.stroke(p);}
 if(liveBase){liveBase(ctx,z,{w,h,tx,ty},window.drawAtlasBase??(()=>{}));window.drawAtlasBuildings?.(ctx,z);}else window.drawAtlasBase?.(ctx,z);
 water.track(z);
 if(landmarks.rails()){
 ctx.lineWidth=(z<.42?2.3:z<.85?2.8:3.6)/z;
 for(const [rid,color,p] of paths){
  if(otherRoutes(rid)&&!other)continue;
  ctx.strokeStyle=color;ctx.globalAlpha=!filter||filter===rid?1:.11;
  if(otherRoutes(rid))ctx.setLineDash([6/z,3/z]);
  ctx.stroke(p);ctx.setLineDash([]);
 }ctx.globalAlpha=1;
 if(z>.52){ctx.strokeStyle='#3A4B5B';ctx.lineWidth=1/z;ctx.setLineDash([2/z,2/z]);ctx.beginPath();
 for(const [a,b] of T){if(!visibleStop(a)||!visibleStop(b))continue;ctx.moveTo(a[1],a[2]);ctx.lineTo(b[1],b[2]);}ctx.stroke();ctx.setLineDash([]);}
 }
 ctx.restore();
 if((z>.40||active)&&landmarks.rails()){
  ctx.strokeStyle='#714a28';ctx.lineWidth=1.6;ctx.setLineDash([4,3]);
  for(const [a,b] of walks){
   if(!visibleStop(a)||!visibleStop(b))continue;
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
  if(!visibleStop(s)&&s!==active)continue;
  const [x,y]=pos(s);
  const paired=active&&WM.get(active[0])===s; const subdued=filter&&!s[5].includes(filter); if(subdued&&s!==active&&!paired)continue;
  if(x<-12||x>w+12||y<-12||y>h+12)continue;
  const r=s===active?6.6:s[5].length>1?4.25:z<.40?2.0:z<.85?2.65:3.2;
  if(s===active){ctx.beginPath();ctx.arc(x,y,12.5,0,2*Math.PI);ctx.fillStyle='#3A8EDF44';ctx.fill();}
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=s===active?'#2674B9':s[8]===false?'#DDDDD8':'white';ctx.strokeStyle='#223954';ctx.lineWidth=s===active?2.4:s[5].length>1?1.55:1;ctx.fill();ctx.stroke();
  labelSpace.block(x-r,y-r,2*r,2*r,1);
  if(short&&s!==active)candidates.push([s,x,y]);
 }
 if(short){
  ctx.font='600 11px system-ui';const ordered=candidates.sort((a,b)=>b[0][5].length-a[0][5].length);
  for(const [s,x,y] of ordered){
   const label=shortName(s[3]),tw=ctx.measureText(label).width+8;
   if(z<.45&&s[5].length<3)continue;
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
  node('p',s[8]===false?'СТАНЦИЯ ВРЕМЕННО ЗАКРЫТА':s[5].length>1?'ПЕРЕСАДОЧНАЯ СТАНЦИЯ':C.label.toUpperCase()),node('h2',s[3],'station-name'),Object.assign(node('p',s[4],'english'),{lang:C.locale,dir:'auto'})
 );
 if(s[10])info.append(Object.assign(node('p',s[10],'english'),{lang:'en'}));
 const close=node('button','×','close');close.setAttribute('aria-label','Закрыть карточку');close.onclick=()=>card(null);info.append(close);
 const badges=node('div','','pills');
 for(const id of s[5]){const [bg,fg,t,name]=D.routes[id];const el=node('span',t,'route');el.title=name;el.setAttribute('aria-label',name);el.style.backgroundColor='#'+bg;el.style.color='#'+fg;badges.append(el);}
 info.append(badges);
 window.MetroVoice?.mount(info,s);
 window.MetroStationDepth?.mount(info,s[0]);
 window.MetroStationHistory?.mount(info,s[0]);
 if(s[5].length>1)info.append(node('p','Пересадки между линиями на этой станции.','transfer-help'));
 const dirs=D.directions?.[s[0]]??[];
 if(dirs.length){
  const fold=node('details','','directions');
  fold.append(node('summary','Куда едет поезд?'));
  for(const [rid,nid,tid] of dirs){
   const next=P.get(nid);if(!next)continue;
   const terminal=tid?P.get(tid):null;
   const el=node('button',D.routes[rid][2]+(terminal?' к «'+terminal[3]+'»':'')+' · следующая: '+next[3]);
   el.type='button';el.onclick=()=>openFromPlace(next);fold.append(el);
  }
  info.append(fold);
 }
 const walk=WM.get(s[0]);
 if(walk){
  const block=node('div','','walk');
  block.append(node('p','Пеший переход по улице','walk-title'));
  const next=node('button','Переход на «'+walk[3]+'» · '+walk[5].join(', ')+' →','walk-link');
  next.onclick=()=>{if(filter&&!walk[5].includes(filter)){filter='';route.value='';markArea(null);}card(walk,true);};
  block.append(next,node('p','Выйди из метро и зайди на соседнюю станцию.','transfer-help'));info.append(block);
 }
 const nearby=[...new Set(M[s[0]]??[])];
 if(nearby.length){const nav=node('div','','nearby');nav.append(node('span','Пересадки:'));for(const n of nearby){const el=node('button',n[3]);el.onclick=()=>openFromPlace(n);nav.append(el);}info.append(nav);}
 landmarks.addStationLinks(s);
 if(recenter){z=Math.max(z,Math.min(w,h)/420,1.3);tx=w*.52-z*s[1];ty=h*.46-z*s[2];}
 redraw();
}
function tap(x,y){
 let best=null,dd=24**2;
 for(const s of S){if(!visibleStop(s)||(filter&&!s[5].includes(filter)))continue;const [a,b]=pos(s),d=(a-x)**2+(b-y)**2;if(d<dd){best=s;dd=d;}}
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
 const B=filter?realBox(S.filter(s=>s[5].includes(filter))):D.areas.Center;
 fit(B,36);
});
for(const [id,rec] of Object.entries(D.routes)){const o=node('option',rec[3]);o.value=id;route.append(o);}
route.onchange=()=>{filter=route.value;card(null);markArea(null);if(!filter)all();else {if(otherRoutes(filter))setOther(true);fit(realBox(S.filter(s=>s[5].includes(filter))),55);}};
by('short').onclick=e=>{short=!short;e.currentTarget.setAttribute('aria-pressed',String(short));redraw();};
function normalize(s){
 return String(s??'').toLocaleLowerCase().replace(/ё/g,'е').replace(/ı/g,'i')
  .normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const search=S.map(s=>[s,normalize([s[3],s[4],s[7],s[10]].filter(Boolean).join(' '))]);
function searchNow(){
 const q=normalize(input.value);out.replaceChildren();out.hidden=!q;
 if(!q)return;
 const words=q.split(' ');const allMatches=search.filter(([,a])=>words.every(w=>a.includes(w)));
 const matchesExact=([s])=>[s[3],s[4],s[10]].some(x=>normalize(x)===q);
 const add=([s])=>{const btn=node('button',s[3]);btn.append(node('small',[s[4],s[10]].filter(Boolean).join(' / ')+' · '+s[5].map(x=>D.routes[x][2]).join(' ')));btn.onclick=()=>{out.hidden=true;if(filter&&!s[5].includes(filter)){filter='';route.value='';markArea(null);}input.value=s[3];input.blur();openFromPlace(s);};out.append(btn);};
 allMatches.filter(matchesExact).slice(0,12).forEach(add);
 const tourMatches=landmarks.search(words,normalize,out,p=>{out.hidden=true;input.value=p.name;input.blur();landmarks.show(p,true);});
 if(!allMatches.length&&!tourMatches){out.append(node('p','Ничего не найдено'));return;}
 allMatches.filter(x=>!matchesExact(x)).slice(0,12).forEach(add);
}
input.oninput=searchNow;input.onfocus=searchNow;
input.addEventListener('keydown',e=>{if(e.key==='Escape')out.hidden=true;else if(e.key==='Enter'&&!out.hidden)out.querySelector('button')?.click();});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.finder'))out.hidden=true;});window.addEventListener('blur',()=>{drag=null;});
if(window.ResizeObserver)new ResizeObserver(resize).observe(cv);else window.addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',redraw);
window.visualViewport?.addEventListener('scroll',redraw);
window.MetroMobile?.ready(id=>{const s=P.get(String(id));if(!s)return false;card(s,true);return true;});
resize();
})();

