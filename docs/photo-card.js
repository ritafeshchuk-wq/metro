'use strict';
window.addAtlasPhoto=function(p,card){
 const data=window.ATLAS_PHOTOS?.[p.id];
 if(!data)return;
 const map=document.getElementById('map');
 const figure=document.createElement('figure');figure.className='tour-photo';
 const img=document.createElement('img');img.alt=data.alt||p.name;img.decoding='async';img.src=data.file;
 const caption=document.createElement('figcaption');
 const label=document.createElement('span');label.className='tour-photo-alt';label.textContent=data.alt||p.name;
 caption.append(label);
 const credited=document.createElement('a');credited.href=data.source;credited.target='_blank';credited.rel='noopener noreferrer';
 credited.textContent=data.author||'Wikimedia Commons';
 if(data.licenseUrl){
  const license=document.createElement('a');license.href=data.licenseUrl;license.target='_blank';license.rel='noopener noreferrer';license.textContent=data.license;
  caption.append(credited,document.createTextNode(' · '),license);
 }else caption.append(credited,document.createTextNode(data.license?' · '+data.license:''));
 if(data.changes||data.modified)caption.append(document.createTextNode(' · '+(data.changes||data.modified)));
 img.addEventListener('error',()=>{figure.remove();map.classList.remove('photo-open');card.classList.remove('photo-station');});
 figure.append(img,caption);
 card.classList.add('photo-station');map.classList.add('photo-open');
 const spot=card.querySelector('.english');
 if(spot)spot.after(figure);else card.append(figure);
};
window.clearAtlasPhoto=function(card){
 card?.classList.remove('photo-station');
 document.getElementById('map')?.classList.remove('photo-open');
};
