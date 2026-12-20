'use strict';
(()=>{
const D=window.METRO;
const by=id=>document.getElementById(id);
if(!D){by('error').hidden=false;return;}
const cv=by('surface'), ctx=cv.getContext('2d'), input=by('query'), out=by('results'), info=by('station');
const P=new Map(D.stops.map(s=>[s[0],s])), paths=[], lands=[];
const S=D.stops, T=D.links.map(([a,b])=>[P.get(a),P.get(b)]).filter(a=>a.every(Boolean));
const walk=new Set(['940GZZLUHSC/940GZZLUHSD','940GZZLUEUS/940GZZLUESQ','940GZZLUBWT/940GZZLUQWY','940GZZLUWCY/940GZZLUWLA']);
for(const [rgb,edges] of Object.entries(D.tracks)){const p=new Path2D();for(const [x,y,a,b] of edges){p.moveTo(x,y);p.lineTo(a,b);}paths.push(['#'+rgb,p]);}
for(const v of D.land){const p=new Path2D();p.moveTo(...v[0]);for(const pt of v.slice(1))p.lineTo(...pt);p.closePath();lands.push(p);}
const realBox=ss=>{const x=ss.map(s=>s[1]),y=ss.map(s=>s[2]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];};
const wholeBox=realBox(S);
const labels={Center:'Центр',North:'Север',South:'Юг',West:'Запад',East:'Восток'};
const lineFilter=by('tube-line');let filter='';
for(const [id,r] of Object.entries(D.routes)){const option=document.createElement('option');option.value=id;option.textContent=r[2];lineFilter.append(option);}
let w=0,h=0,dpr=1,z=1,tx=0,ty=0,minZ=.2,short=true,active=null,paint=0,currentArea=null;
const M={};for(const [a,b] of T){(M[a[0]]??=[]).push(b);(M[b[0]]??=[]).push(a);}
const redraw=()=>{if(!paint)paint=requestAnimationFrame(draw);};
const liveBase=window.makeLiveAtlasBase?.('london',redraw);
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
 n=n.replace(/\s*\(.+\)$/,'').replace(/-стрит/g,'-стр.').replace(/-Роуд/g,'-Р.').replace(/-Сентрал/g,'-Центр');
 return n.length>24?n.slice(0,22)+'…':n;
}
const landmarks=window.MetroLandmarks({
 stops:P,routes:D.routes,ctx,info,hint:by('hint'),stopVoice:()=>window.MetroVoice?.stop(),
 clearStation:()=>card(null),openStation:s=>{card(s,true);},
 fitAll:pins=>{markArea(null);const B=realBox(pins.map(p=>[null,p.x,p.y]));fit(B,Math.min(w,h)*.15);z=clamp(z);tx=w*.5-z*(B[0]+B[2])/2;ty=h*.5-z*(B[1]+B[3])/2;redraw();},
 center:p=>{z=clamp(Math.max(z,Math.min(w,h)/300,1.15));tx=w*.5-z*p.x;ty=h*.34-z*p.y;},redraw
});
const water=window.MetroWater({ctx,info,hint:by('hint'),stops:P,
 clearStation:()=>card(null),openStation:s=>{card(s,true);},
 fitAll:pins=>{if(!pins.length)return;markArea(null);const B=realBox(pins.map(p=>[null,p.x,p.y]));fit(B,Math.min(w,h)*.15);z=clamp(z);tx=w*.5-z*(B[0]+B[2])/2;ty=h*.5-z*(B[1]+B[3])/2;redraw();},
 center:p=>{z=clamp(Math.max(z,Math.min(w,h)/300,1.15));tx=w*.5-z*p.x;ty=h*.34-z*p.y;},redraw
});
function draw(){
 paint=0;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.fillStyle='#F8F3E9';ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(tx,ty);ctx.scale(z,z);ctx.lineJoin='round';ctx.lineCap='round';
 ctx.fillStyle='#FCF8ED';ctx.strokeStyle='#C2D7E1';ctx.lineWidth=1/z;for(const p of lands){ctx.fill(p);ctx.stroke(p);}
 if(liveBase){liveBase(ctx,z,{w,h,tx,ty},window.drawAtlasBase??(()=>{}));window.drawAtlasBuildings?.(ctx,z);}else window.drawAtlasBase?.(ctx,z);
 water.track(z);
 if(landmarks.rails()){
 ctx.lineWidth=(z<.42?2.3:z<.85?2.8:3.6)/z;
 for(const [x,y,a,b,lineIds] of D.corridors){
   const lines=filter?lineIds.filter(id=>id===filter):lineIds, distance=Math.hypot(a-x,b-y);
   if(!distance)continue;
   for(const [j,id] of lines.entries()){
    const offset=(j-(lines.length-1)/2)*(z<.35?1.6:2.55)/z;
    const dx=(y-b)/distance*offset,dy=(a-x)/distance*offset;
    ctx.strokeStyle='#'+D.routes[id][0];ctx.beginPath();
    ctx.moveTo(x+dx,y+dy);ctx.lineTo(a+dx,b+dy);ctx.stroke();
   }
 }
 if(z>.52){ctx.strokeStyle='#3A4B5B';ctx.lineWidth=1/z;ctx.setLineDash([2/z,2/z]);ctx.beginPath();
 for(const [a,b] of T){ctx.moveTo(a[1],a[2]);ctx.lineTo(b[1],b[2]);}ctx.stroke();ctx.setLineDash([]);}
 }
 ctx.restore();
 const labelSpace=window.newAtlasLabelSpace(cv,w,h);
 landmarks.layout(z,tx,ty,w,h,labelSpace);
 water.layout(z,tx,ty,w,h,labelSpace);
 ctx.textAlign='left';
 const candidates=[];
 for(const s of S){
  if(filter&&!s[5].includes(filter))continue;
  const [x,y]=pos(s);
  if(x<-12||x>w+12||y<-12||y>h+12)continue;
  const r=s===active?6.6:z<.40?1.95:z<.85?2.65:3.2;
  if(s===active){ctx.beginPath();ctx.arc(x,y,12.5,0,2*Math.PI);ctx.fillStyle='#3A8EDF44';ctx.fill();}
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=s===active?'#2674B9':'white';ctx.strokeStyle='#223954';ctx.lineWidth=s===active?2.4:1;ctx.fill();ctx.stroke();
  labelSpace.block(x-r,y-r,2*r,2*r,1);
  if(short&&s!==active)candidates.push([s,x,y]);
 }
 if(short){
  ctx.font='600 11px system-ui';const ordered=candidates.sort((a,b)=>b[0][5].length-a[0][5].length);
  for(const [s,x,y] of ordered){
   const label=shortName(s[3]),tw=ctx.measureText(label).width+8;
   if(z<.38&&s[5].length<3)continue;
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
  node('p',s[6].toUpperCase(),'station-top'),node('h2',s[3],'station-name'),node('p',s[4],'english')
 );
 const close=node('button','×','close');close.setAttribute('aria-label','Закрыть карточку');close.onclick=()=>card(null);info.append(close);
 const badges=node('div','','pills');
 for(const id of s[5]){const [bg,fg,t,title]=D.routes[id];const el=node('span',t,'route');el.style.backgroundColor='#'+bg;el.style.color='#'+fg;el.title=title;badges.append(el);}
 info.append(badges);
 window.MetroVoice?.mount(info,s);
 window.MetroStationDepth?.mount(info,s[0]);
 window.MetroStationHistory?.mount(info,s[0]);
 const nearby=[...new Set(M[s[0]]??[])];
 if(nearby.length){const nav=node('div','','nearby');nav.append(node('span','Пересадки:'));for(const n of nearby){const outside=walk.has([s[0],n[0]].sort().join('/'));const el=node('button',n[3]+(outside?' · пешком по улице':''));el.onclick=()=>card(n,true);nav.append(el);}info.append(nav);}
 landmarks.addStationLinks(s);
 if(recenter&&filter&&!s[5].includes(filter)){filter='';lineFilter.value='';}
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
by('whole').onclick=by('reset').onclick=()=>{filter='';lineFilter.value='';card(null);all();};
lineFilter.onchange=()=>{filter=lineFilter.value;card(null);if(!filter){all();return;}markArea('line');fit(realBox(S.filter(s=>s[5].includes(filter))),45);};
document.querySelectorAll('[data-area]').forEach(b=>b.onclick=()=>{filter='';lineFilter.value='';card(null);markArea(b.dataset.area);fit(realBox(S.filter(s=>s[6]===labels[b.dataset.area])),55);});
by('short').onclick=e=>{short=!short;e.currentTarget.setAttribute('aria-pressed',String(short));redraw();};
function normalize(s){return s.toLowerCase().replace(/ё/g,'е').replace(/[’']/g,'').replace(/[^a-zа-я0-9]+/g,' ').trim();}
const search=S.map(s=>[s,normalize(s[3]+' '+s[4]+' '+s[6]+' '+s[8]+' '+s[5].map(x=>D.routes[x].slice(2).join(' ')).join(' '))]);
function searchNow(){
 const q=normalize(input.value);out.replaceChildren();out.hidden=!q;
 if(!q)return;
 const words=q.split(' ');const allMatches=search.filter(([,a])=>words.every(w=>a.includes(w)));
 const matchesExact=([s])=>[s[3],s[4]].some(x=>normalize(x)===q);
 const add=([s])=>{const btn=node('button',s[3]);btn.append(node('small',s[6]+' · '+s[5].map(x=>D.routes[x][2]).join(' ')));btn.onclick=()=>{out.hidden=true;input.value=s[3];input.blur();card(s,true);};out.append(btn);};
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
resize();
})();
