'use strict';
(function(root) {
  function bindMapTouch(surface, api, lifecycle = root, doc = root.document) {
    const fingers = new Map();
    const opts = {passive:false};
    let origin = null, dragged = false, multi = false;
    function cancelDefault(event) { if (event.cancelable) event.preventDefault(); }
    function reset() { fingers.clear(); origin=null; dragged=false; multi=false; }
    function locate(touch, box) { return {x:touch.clientX-box.left, y:touch.clientY-box.top}; }
    function pair() {
      const [a,b]=fingers.values();
      return b ? {x:(a.x+b.x)/2, y:(a.y+b.y)/2, gap:Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))} : a;
    }
    function rebase() { origin=fingers.size ? {...api.read(), ...pair()} : null; }
    surface.addEventListener('touchstart', event => {
      cancelDefault(event);
      if (!fingers.size) { dragged=false; multi=false; api.start?.(); }
      const box=surface.getBoundingClientRect();
      for (const t of Array.from(event.changedTouches)) fingers.set(t.identifier,locate(t,box));
      if (fingers.size>1) multi=true;
      rebase();
    }, opts);
    surface.addEventListener('touchmove', event => {
      if (!fingers.size || !origin) return;
      cancelDefault(event);
      const box=surface.getBoundingClientRect();
      for (const t of Array.from(event.changedTouches)) if (fingers.has(t.identifier)) fingers.set(t.identifier,locate(t,box));
      const next=pair(), dx=next.x-origin.x, dy=next.y-origin.y;
      if (fingers.size===1) {
        if (!dragged && !multi && Math.hypot(dx,dy)<6) return;
        dragged=true;
        api.write({z:origin.z,tx:origin.tx+dx,ty:origin.ty+dy});
      } else {
        const z=api.clamp(origin.z*next.gap/origin.gap), factor=z/origin.z;
        api.write({z,tx:next.x+(origin.tx-origin.x)*factor,ty:next.y+(origin.ty-origin.y)*factor});
      }
    }, opts);
    surface.addEventListener('touchend', event => {
      if (!fingers.size) return;
      cancelDefault(event);
      const end=Array.from(event.changedTouches).find(t=>fingers.has(t.identifier));
      if (!end) return;
      for (const t of Array.from(event.changedTouches)) fingers.delete(t.identifier);
      if (fingers.size) { rebase(); return; }
      const {x,y}=locate(end,surface.getBoundingClientRect());
      const tap=!multi&&!dragged&&origin&&Math.hypot(x-origin.x,y-origin.y)<6;
      reset();
      if(tap) api.tap(x,y);
    }, opts);
    surface.addEventListener('touchcancel', event => { cancelDefault(event); reset(); }, opts);
    // Safari can send its own gesture events in addition to the touch stream.
    for(const type of ['gesturestart','gesturechange','gestureend']) surface.addEventListener(type,cancelDefault,opts);
    lifecycle?.addEventListener('blur',reset);
    lifecycle?.addEventListener('pagehide',reset);
    doc?.addEventListener('visibilitychange',()=>{if(doc.hidden)reset();});
    return {reset};
  }
  if (typeof module==='object') module.exports=bindMapTouch;
  else root.bindMapTouch=bindMapTouch;
})(typeof window==='undefined'?null:window);
