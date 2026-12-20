'use strict';
window.drawAtlasBase = (function(){
 const D=window.ATLAS_BASE;
 if(!D)return ()=>{};
 const make=(key,polygons)=>{
  const path=new Path2D();
  const add=points=>{
    if(points.length<2)return;
    path.moveTo(...points[0]); for(const point of points.slice(1))path.lineTo(...point);
    if(polygons)path.closePath();
  };
  for(const entry of D[key]){
    if(key==='bounds'||!polygons) add(entry);else for(const ring of entry)add(ring);
  }
  return path;
 };
 const bound=make('bounds',true), park=make('park',true), water=make('water',true), blocks=make('building',true);
 const major=make('road',false),minor=make('minorRoad',false),river=make('river',false);
 window.drawAtlasBuildings=(c,z)=>{
  if(z>2.1){c.fillStyle='#e7e0d9';c.fill(blocks,'evenodd');c.strokeStyle='#c9beb0';c.lineWidth=.5/z;c.stroke(blocks);}
 };
 return (c,z)=>{
  c.save();
  c.fillStyle='#f7f5ee';c.fill(bound);
  c.fillStyle='#deebd5';c.fill(park);
  c.fillStyle='#bfddea';c.fill(water,'evenodd');
  c.strokeStyle='#bddbe9';c.lineWidth=(z<1?1.6:2.5)/z;c.stroke(river);
  c.lineCap='round';c.lineJoin='round';
  if(z>.52){c.strokeStyle='#e6e1d8';c.lineWidth=.72/z;c.stroke(minor);}
  c.strokeStyle='#d5ccbd';c.lineWidth=(z>.6?2.45:1.55)/z;c.stroke(major);
  c.strokeStyle='#fffefa';c.lineWidth=(z>.6?1.65:1.05)/z;c.stroke(major);
  if(z>2.1){c.fillStyle='#e7e0d9';c.fill(blocks,'evenodd');c.strokeStyle='#c9beb0';c.lineWidth=.5/z;c.stroke(blocks);}
  c.restore();
 };
})();
window.labelAtlasBase = function(c,z,tx,ty,w,h,labels){
 if (z<2.1||!window.ATLAS_BASE)return;
 c.save();c.font='600 10px system-ui';c.fillStyle='#655e55';c.textAlign='center';c.textBaseline='middle';
 const seen=[];
 for(const [name,px,py] of window.ATLAS_BASE.labels){
  const x=px*z+tx,y=py*z+ty;if(x<20||y<20||x>w-20||y>h-20||seen.some(([a,b])=>Math.abs(a-x)<100&&Math.abs(b-y)<25))continue;
  const a=c.measureText(name).width+8;
  if(labels&&!labels.place([[x-a/2,y-7]],a,14,1))continue;
  seen.push([x,y]);c.strokeStyle='#ffffffd9';c.lineWidth=2.2;c.strokeText(name,x,y);c.fillText(name,x,y);
 }
 c.restore();
};
