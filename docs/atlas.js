'use strict';
// Old shared hash links stay valid. A map now lives in the top-level page.
if (location.pathname === '/' || location.pathname === '/index.html') {
  if (location.hash === '#new-york') location.replace(new URL('../new-york/index.html',document.baseURI).href);
  if (location.hash === '#beijing') location.replace(new URL('../beijing/index.html',document.baseURI).href);
}
