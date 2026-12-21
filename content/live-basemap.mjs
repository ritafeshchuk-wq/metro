import {VectorTile} from '@mapbox/vector-tile';
import {PbfReader as Pbf} from 'pbf';
const rad=Math.PI/180, cos=Math.cos(.25), sin=Math.sin(.25);
function gcj(lat,lon){
 const x=lon-105,y=lat-35;
 let u=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x));
 let v=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x));
 const add=(20*Math.sin(6*x*Math.PI)+20*Math.sin(2*x*Math.PI))*2/3;
 u+=add+(20*Math.sin(y*Math.PI)+40*Math.sin(y/3*Math.PI))*2/3+(160*Math.sin(y/12*Math.PI)+320*Math.sin(y*Math.PI/30))*2/3;
 v+=add+(20*Math.sin(x*Math.PI)+40*Math.sin(x/3*Math.PI))*2/3+(150*Math.sin(x/12*Math.PI)+300*Math.sin(x/30*Math.PI))*2/3;
 const a=6378245,ee=.006693421622965943,k=1-ee*Math.sin(lat*rad)**2;
 return [lat+u/((a*(1-ee))/(k**1.5)*rad),lon+v/((a/Math.sqrt(k))*Math.cos(lat*rad)*rad)];
}
const extraProjection={paris:[1.95,49.12,2630,4000],istanbul:[27.92,41.55,3020,4000],dubai:[54.95,25.58,3630,4000]};
export function project(city,lat,lon){
 if(extraProjection[city]){const [w,n,sx,sy]=extraProjection[city];return [(lon-w)*sx,(n-lat)*sy];}
 if(city==='moscow')return [(lon-37.1)*2050,(56.02-lat)*3600];
 if(city==='london')return [(lon+.64)*2500,(51.75-lat)*4000];
 if(city==='seoul')return [(lon-126)*2600,(38.2-lat)*3300];
 if(city==='new-york'){const x=(lon+74)*.758,y=lat-40.70;return [(x*cos-y*sin+.18)*4000,(.24-x*sin-y*cos)*4000];}
 const [a,b]=gcj(lat,lon);return [(b-115.9)*2100,(40.36-a)*2700];
}
export function unproject(city,X,Y){
 if(extraProjection[city]){const [w,n,sx,sy]=extraProjection[city];return [n-Y/sy,w+X/sx];}
 if(city==='moscow')return [56.02-Y/3600,37.1+X/2050];
 if(city==='london')return [51.75-Y/4000,X/2500-.64];
 if(city==='seoul')return [38.2-Y/3300,126+X/2600];
 if(city==='new-york'){const u=X/4000-.18,v=.24-Y/4000;return [40.7-u*sin+v*cos,-74+(u*cos+v*sin)/.758];}
 const a=40.36-Y/2700,b=115.9+X/2100;
 let lat=a,lon=b;for(let i=0;i<3;i++){const [x,y]=gcj(lat,lon);lat+=a-x;lon+=b-y;}return [lat,lon];
}
const M=85.05112878;
function tileCoords(lat,lon,n){
 lat=Math.max(-M,Math.min(M,lat));return [(lon+180)/360*n,(1-Math.asinh(Math.tan(lat*rad))/Math.PI)/2*n];
}
function geo(x,y,n){return [Math.atan(Math.sinh(Math.PI*(1-2*y/n)))/rad,x/n*360-180];}
export function visibleTiles(city,z,{w,h,tx,ty}){
 if(![w,h,tx,ty,z].every(Number.isFinite)||w<=0||h<=0||z<=0)return [];
 let level=Math.min(14,Math.max(3,Math.floor(Math.log2(z)+13)));
 for(;level>=0;level--){
  const n=2**level,[a,b,c,d]=[[0,0],[w,0],[w,h],[0,h]].map(([x,y])=>tileCoords(...unproject(city,(x-tx)/z,(y-ty)/z),n));
  const min=i=>Math.max(0,Math.floor(Math.min(a[i],b[i],c[i],d[i])));
  const max=i=>Math.min(n-1,Math.floor(Math.max(a[i],b[i],c[i],d[i])));
  const x0=min(0),x1=max(0),y0=min(1),y1=max(1);
  if((x1-x0+1)*(y1-y0+1)>25)continue;
  const tiles=[];
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)tiles.push({x,y,level,key:level+'/'+x+'/'+y});
  return tiles.sort((a,b)=>Math.hypot(a.x-(x0+x1)/2,a.y-(y0+y1)/2)-Math.hypot(b.x-(x0+x1)/2,b.y-(y0+y1)/2));
 }
 return [];
}
function build(tile,buffer,city){
 const layers=new VectorTile(new Pbf(new Uint8Array(buffer))).layers;
 const {x,y,level}=tile,n=2**level;
 const p={outline:new Path2D(),park:new Path2D(),water:new Path2D(),river:new Path2D(),road:new Path2D(),minor:new Path2D()};
 const map=(u,v)=>project(city,...geo(x+u,y+v,n));
 for(const [i,[u,v]] of [[0,0],[1,0],[1,1],[0,1]].entries())p.outline[i?'lineTo':'moveTo'](...map(u,v));
 p.outline.closePath();
 for(const [name,layer] of Object.entries(layers)){
  if(!['park','landcover','water','waterway','transportation'].includes(name))continue;
  for(let i=0;i<layer.length;i++){
   const f=layer.feature(i), cl=f.properties.class;let dest='';
   if(f.type===3&&name==='water')dest='water';
   if(f.type===3&&(name==='park'||name==='landcover'&&['wood','grass','farmland'].includes(cl)))dest='park';
   if(f.type===2&&name==='waterway'&&['river','canal'].includes(cl))dest='river';
   if(f.type===2&&name==='transportation'&&['motorway','trunk','primary','secondary','tertiary','minor'].includes(cl)){
    dest=['motorway','trunk','primary','secondary'].includes(cl)?'road':'minor';
   }
   if(!dest)continue;
   const path=p[dest];
   for(const line of f.loadGeometry()){
    if(line.length<2)continue;
    for(let i=0;i<line.length;i++)path[i?'lineTo':'moveTo'](...map(line[i].x/f.extent,line[i].y/f.extent));
    if(f.type===3)path.closePath();
   }
  }
 }
 return p;
}
function paint(c,p,z,outline=p.outline){
 c.save();c.clip(outline);
 c.fillStyle='#f9f5ec';c.fill(p.outline);
 c.fillStyle='#deebd5';c.fill(p.park,'evenodd');
 c.fillStyle='#bfddea';c.fill(p.water,'evenodd');
 c.strokeStyle='#bddbe9';c.lineWidth=(z<.4?.8:2)/z;c.stroke(p.river);
 c.lineCap='round';c.lineJoin='round';
 if(z>.27){c.strokeStyle='#e7e1d8';c.lineWidth=(z>.65?.85:.58)/z;c.stroke(p.minor);}
 c.strokeStyle='#d5ccbd';c.lineWidth=(z>.60?2.45:1.55)/z;c.stroke(p.road);
 c.strokeStyle='#fffefa';c.lineWidth=(z>.60?1.65:1.05)/z;c.stroke(p.road);
 c.restore();
}
export function makeBase(city,redraw,now=()=>Date.now()){
 const cache=new Map(),busy=new Set(),retry=new Map();
 let wanted=[],timer,retryTimer,retryAt=0;
 function scheduleRetry(){
  let next=Infinity;
  if(busy.size<4)for(const t of wanted){
   const failure=retry.get(t.key);
   if(failure?.count===1&&!busy.has(t.key)&&!cache.has(t.key))next=Math.min(next,failure.at);
  }
  if(retryTimer!==undefined&&next===retryAt)return;
  if(retryTimer!==undefined){clearTimeout(retryTimer);retryTimer=undefined;}
  if(next!==Infinity){
   retryAt=next;
   retryTimer=setTimeout(()=>{retryTimer=undefined;fill();},Math.max(0,next-now()));
  }
 }
 const repaint=()=>{clearTimeout(timer);timer=setTimeout(redraw,48);};
 function fill(){
  for(const t of wanted){
   if(busy.size>=4)break;
   if(cache.has(t.key)||busy.has(t.key)||(retry.get(t.key)?.at||0)>now())continue;
   busy.add(t.key);
   fetch('https://tiles.openfreemap.org/planet/latest/'+t.key+'.pbf',{credentials:'omit',signal:AbortSignal.timeout?.(12000)})
    .then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer();})
    .then(data=>{cache.set(t.key,build(t,data,city));retry.delete(t.key);})
    .catch(()=>{
     const count=(retry.get(t.key)?.count||0)+1;
     retry.delete(t.key);
     retry.set(t.key,{count,at:now()+(count===1?15000:60000)});
     if(retry.size>96)retry.delete(retry.keys().next().value);
    })
    .finally(()=>{busy.delete(t.key);repaint();fill();});
  }
  scheduleRetry();
 }
 function lookup(key){
  const v=cache.get(key);if(v){cache.delete(key);cache.set(key,v);}return v;
 }
 return function draw(c,z,view,fallback){
  wanted=visibleTiles(city,z,view);
  if(wanted.some(t=>!cache.has(t.key)))fallback(c,z);
  for(const t of wanted){
   const p=lookup(t.key);
   if(p){paint(c,p,z);continue;}
   // Retain already-loaded lower-zoom geography while high-detail tiles arrive.
   for(let diff=1;diff<=4&&diff<=t.level;diff++){
    const parent=lookup((t.level-diff)+'/'+(t.x>>diff)+'/'+(t.y>>diff));
    if(!parent)continue;
    const mask=new Path2D(),n=2**t.level;
    [[0,0],[1,0],[1,1],[0,1]].forEach(([u,v],i)=>mask[i?'lineTo':'moveTo'](...project(city,...geo(t.x+u,t.y+v,n))));
    mask.closePath();paint(c,parent,z,mask);break;
   }
  }
  while(cache.size>72)cache.delete(cache.keys().next().value);
  fill();
 };
}

if (typeof window !== "undefined") window.makeLiveAtlasBase=makeBase;
