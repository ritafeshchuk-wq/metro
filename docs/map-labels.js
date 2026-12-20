'use strict';
(function(root) {
 function newSpace(w,h,insets={}) {
  const tiles=new Map(),cell=48;
  const left=Math.max(5,insets.left??5),top=Math.max(5,insets.top??5);
  const right=Math.min(w-5,insets.right??w),bottom=Math.min(h-5,insets.bottom??h);
  function buckets(x,y,a,b, fn) {
   for(let i=Math.floor(x/cell);i<=Math.floor((x+a)/cell);i++)
    for(let j=Math.floor(y/cell);j<=Math.floor((y+b)/cell);j++)
     if(fn(i+':'+j))return true;
   return false;
  }
  function block(x,y,a,b,pad=2) {
   if(x+a+pad<left||y+b+pad<top||x-pad>right||y-pad>bottom)return;
   const box=[x-pad,y-pad,a+2*pad,b+2*pad];
   buckets(...box,k=>{if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push(box);});
  }
  function fits(x,y,a,b) {
   if(x<left||y<top||x+a>right||y+b>bottom)return false;
   return !buckets(x,y,a,b,k=>tiles.get(k)?.some(([u,v,f,g])=>x<u+f&&x+a>u&&y<v+g&&y+b>v));
  }
  function place(options,a,b,pad=2) {
   for(const [x,y] of options)if(fits(x,y,a,b)){block(x,y,a,b,pad);return [x,y];}
   return null;
  }
  return {block,fits,place};
 }
 function forMap(canvas,w,h){
  const rect=canvas.getBoundingClientRect(),vp=root.visualViewport;
  const screen=vp&&vp.scale>1.025?{
   left:vp.offsetLeft-rect.left+3,top:vp.offsetTop-rect.top+3,
   right:vp.offsetLeft+vp.width-rect.left-3,bottom:vp.offsetTop+vp.height-rect.top-3
  }:{};
  const space=newSpace(w,h,screen);
  for(const node of canvas.parentElement.querySelectorAll('.hint,.zoom button,.geo-credit,#station,.tour-menu,.water-menu')){
   if(node.hidden||!node.getClientRects().length)continue;
   const r=node.getBoundingClientRect();
   if(r.width&&r.height)space.block(r.left-rect.left,r.top-rect.top,r.width,r.height,4);
  }
  return space;
 }
 if(typeof module==='object')module.exports=newSpace;
 else root.newAtlasLabelSpace=forMap;
})(typeof window==='undefined'?null:window);
