from pathlib import Path
import re
dist=Path(__file__).resolve().parents[1]/'dist'
for city in ('moscow','new-york','beijing'):
    folder=dist/'cities'/city
    htmlpath=folder/'index.html';s=htmlpath.read_text()
    if 'map-labels.js' not in s:
        s=s.replace('landmarks.css?v=rail1','landmarks.css?v=water1').replace('landmark-data.js?v=rail1','landmark-data.js?v=air1').replace('landmarks.js?v=rail1','landmarks.js?v=water1').replace('basemap.js?v=1','basemap.js?v=water1').replace('map.js?v=controls2','map.js?v=water1')
        s=s.replace('<script src="/map-buttons.js?v=1">','<script src="/map-labels.js?v=1"></script><script src="water-data.js?v=1"></script><script src="/water.js?v=1"></script><script src="/map-buttons.js?v=water1">')
        htmlpath.write_text(s)
    f=folder/'map.js';s=f.read_text()
    if 'window.newAtlasLabelSpace' in s:continue
    localfilter="if(filter&&!s[5].includes(filter)){filter='';route.value='';markArea(null);}" if city!='new-york' else ''
    resetfilter="filter='';route.value='';" if city!='new-york' else ''
    s=s.replace('function draw(){',"""const water=window.MetroWater({ctx,info,hint:by('hint'),stops:P,
 clearStation:()=>card(null),openStation:s=>{"""+localfilter+"""card(s,true);},
 fitAll:pins=>{if(!pins.length)return;markArea(null);"""+resetfilter+"""const B=realBox(pins.map(p=>[null,p.x,p.y]));fit(B,Math.min(w,h)*.15);z=clamp(z);tx=w*.5-z*(B[0]+B[2])/2;ty=h*.5-z*(B[1]+B[3])/2;redraw();},
 center:p=>{z=clamp(Math.max(z,Math.min(w,h)/300,1.15));tx=w*.5-z*p.x;ty=h*.34-z*p.y;},redraw
});
function draw(){""",1)
    s=s.replace(' window.drawAtlasBase?.(ctx,z);',' window.drawAtlasBase?.(ctx,z);\n water.track(z);',1)
    a=s.index(" ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#657F92';")
    b=s.index(' const candidates=[];',a)
    s=s[:a]+""" const labelSpace=window.newAtlasLabelSpace(cv,w,h);
 landmarks.layout(z,tx,ty,w,h,labelSpace);
 water.layout(z,tx,ty,w,h,labelSpace);
 ctx.textAlign='left';
"""+s[b:]
    s=s.replace('  if(short&&s!==active)candidates.push([s,x,y]);','  labelSpace.block(x-r,y-r,2*r,2*r,1);\n  if(short&&s!==active)candidates.push([s,x,y]);',1)
    s=s.replace('const used=[],ordered=', 'const ordered=',1)
    a=s.index('   const opts=[[x+7,y-14]')
    b=s.index('ctx.fillStyle=',a)
    s=s[:a]+"""   const opts=[[x+8,y-17],[x-8-tw,y-17],[x+8,y+7],[x-8-tw,y+7],[x-tw/2,y-23],[x-tw/2,y+8]];
   const box=labelSpace.place(opts,tw,16,2);
   if(!box)continue;const [p,q]=box;"""+s[b:]
    s=s.replace(' landmarks.paint(z,tx,ty,w,h);',""" landmarks.paint(z,w,h,labelSpace);
 water.paint(z,labelSpace);
 window.labelAtlasBase?.(ctx,z,tx,ty,w,h,labelSpace);
 ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#657F92';
 for(const [n,x,y] of D.places){
  const u=x*z+tx,v=y*z+ty,a=ctx.measureText(n).width+8;
  if(labelSpace.place([[u-a/2,v-11]],a,15,2))ctx.fillText(n,u,v);
 }""",1)
    s=s.replace(' landmarks.reset();',' landmarks.reset();water.hideMenu();',1)
    s=s.replace('if(!landmarks.pick(x,y,dd))card(best);','if(!water.pick(x,y,dd)&&!landmarks.pick(x,y,dd))card(best);',1)
    s=s.replace("window.addMapPanButtons((x,y)=>{const step", "window.addMapPanButtons((x,y)=>{const step",1)
    s=s.replace('ty+=y*step;redraw();});','ty+=y*step;redraw();},redraw);',1)
    s=s.replace('resize();\n})();','''window.visualViewport?.addEventListener('resize',redraw);
window.visualViewport?.addEventListener('scroll',redraw);
resize();
})();''',1)
    f.write_text(s)
