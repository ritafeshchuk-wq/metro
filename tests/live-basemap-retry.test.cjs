const assert=require('node:assert/strict');
const fs=require('node:fs');
const {test}=require('node:test');
const src=fs.readFileSync('content/live-basemap.mjs','utf8');
const code=src.slice(src.indexOf('export function makeBase'),src.indexOf('if (typeof window')).replace('export function','return function');
const compile=new Function('visibleTiles','build','paint','fetch','setTimeout','clearTimeout','AbortSignal',code);
function rig(){
 let now=0,id=0,viewport=[],draw;
 const timers=new Map(),ok=new Set(),calls=[],painted=[];
 function render(){draw({},1,{},()=>{});}
 draw=compile(()=>viewport,x=>x,(_c,p)=>painted.push(p.key),async url=>{
   const key=url.match(/latest\/(.*)\.pbf/)[1];
   calls.push([key,now]);return {ok:ok.has(key),status:503,arrayBuffer:async()=>new ArrayBuffer(0)};
 },(fn,ms)=>{timers.set(++id,{fn,at:now+ms});return id;},i=>timers.delete(i),{})('london',render,()=>now);
 function move(...keys){viewport=keys.map(key=>({key,level:0}));render();}
 async function settle(){for(let i=0;i<20;i++)await Promise.resolve();}
 async function until(end){await settle();for(;;){const next=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;timers.delete(next[0]);next[1].fn();await settle();}now=end;}
 return {ok,calls,painted,move,until};
}
test('visible tile retries once after a short failure and paints without input',async()=>{
 const x=rig();x.move('a');await x.until(1000);x.ok.add('a');await x.until(14999);
 assert.deepEqual(x.calls,[['a',0]]);
 await x.until(15100);
 assert.deepEqual(x.calls,[['a',0],['a',15000]]);
 assert.ok(x.painted.includes('a'));
});
test('persistent failure does not spin, leaving the view cancels the retry',async()=>{
 const x=rig();x.move('a');await x.until(250000);assert.equal(x.calls.length,2);
 const y=rig();y.move('a');await y.until(1000);y.ok.add('b');y.move('b');await y.until(16000);
 assert.equal(y.calls.filter(x=>x[0]==='a').length,1);assert.ok(y.painted.includes('b'));
});
