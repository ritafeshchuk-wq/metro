const test=require('node:test');
const assert=require('node:assert/strict');
const bind=require('../docs/map-touch.js');
const touch=(identifier,clientX,clientY)=>({identifier,clientX,clientY});
function fixture() {
  const surface=new EventTarget(), life=new EventTarget(), doc=new EventTarget();
  surface.getBoundingClientRect=()=>({left:10,top:20});
  let model={z:1,tx:0,ty:0};
  const taps=[];
  bind(surface,{read:()=>model,write:v=>{model=v;},tap:(x,y)=>taps.push([x,y]),clamp:z=>Math.min(3,Math.max(.4,z))},life,doc);
  function emit(type,...p){const e=new Event(type,{cancelable:true}); e.changedTouches={...p,length:p.length}; surface.dispatchEvent(e);return e.defaultPrevented;}
  return {emit,taps,model:()=>model,life,doc};
}
test('tap is local to the map and not a browser click',()=>{
  const f=fixture(), a=touch(1,111,135);
  assert(f.emit('touchstart',a));assert(f.emit('touchend',a));
  assert.deepEqual(f.taps,[[101,115]]);
});
test('one finger pans, does not open a station',()=>{
  const f=fixture();f.emit('touchstart',touch(1,30,40));
  assert(f.emit('touchmove',touch(1,54,30)));
  f.emit('touchend',touch(1,54,30));
  assert.deepEqual(f.model(),{z:1,tx:24,ty:-10});assert.deepEqual(f.taps,[]);
});
test('pinch in and out retain point under the midpoint',()=>{
  const f=fixture(), a=touch(1,50,100),b=touch(2,90,100);f.emit('touchstart',a);f.emit('touchstart',b);
  assert(f.emit('touchmove',touch(1,30,100),touch(2,110,100)));
  assert.deepEqual(f.model(),{z:2,tx:-60,ty:-80});
  assert(f.emit('touchmove',touch(1,60,100),touch(2,80,100)));
  assert.deepEqual(f.model(),{z:.5,tx:30,ty:40});
  f.emit('touchend',a,b);assert.deepEqual(f.taps,[]);
});
test('releasing one finger rebases without a jump and allows continued pan',()=>{
  const f=fixture(),a=touch(1,40,90),b=touch(2,80,90);
  f.emit('touchstart',a,b);f.emit('touchmove',touch(1,20,90),touch(2,100,90));
  const before=f.model();f.emit('touchend',touch(2,100,90));
  assert.deepEqual(f.model(),before);
  f.emit('touchmove',touch(1,30,90));
  assert.deepEqual(f.model(),{...before,tx:before.tx+10});
  f.emit('touchend',touch(1,30,90));assert.deepEqual(f.taps,[]);
});
test('moving on lift, even without touchmove, is not a tap',()=>{
  const f=fixture();f.emit('touchstart',touch(3,60,60));f.emit('touchend',touch(3,90,80));
  assert.deepEqual(f.taps,[]);
});
test('reset after cancellation, pagehide and gesture guard',()=>{
  const f=fixture(),a=touch(2,48,42);
  f.emit('touchstart',a);assert(f.emit('touchcancel',a));assert.equal(f.emit('touchend',a),false);
  f.emit('touchstart',a); f.life.dispatchEvent(new Event('pagehide'));
  assert.equal(f.emit('touchmove',a),false);assert.equal(f.emit('touchend',a),false);
  assert(f.emit('gesturestart'));assert(f.emit('gesturechange'));assert(f.emit('gestureend'));
  f.emit('touchstart',a);f.emit('touchend',a);assert.deepEqual(f.taps,[[38,22]]);
});
test('zoom is clamped at both bounds and three fingers never tap',()=>{
  const f=fixture(),a=touch(1,30,40),b=touch(2,40,40),c=touch(3,50,40);
  f.emit('touchstart',a,b,c);f.emit('touchmove',touch(2,300,40));assert.equal(f.model().z,3);
  f.emit('touchmove',touch(2,30,40));assert.equal(f.model().z,.4);
  f.emit('touchend',a,b,c);assert.deepEqual(f.taps,[]);
});
