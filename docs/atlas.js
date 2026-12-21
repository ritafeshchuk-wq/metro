'use strict';
// Old shared hash links stay valid at both the Site and project Pages root.
if (document.querySelector('base')) {
 const cities=["moscow", "new-york", "beijing", "seoul", "london", "paris", "istanbul", "dubai"];
 const city=location.hash.slice(1);
 if(cities.includes(city)) location.replace(new URL('../'+city+'/index.html',document.baseURI).href);
}
