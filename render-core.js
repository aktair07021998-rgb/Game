(()=>{'use strict';
let scheduled=0,coalesced=0,frames=0,globeHits=0,globeMisses=0,domWrites=0,domSkips=0;
const values=new WeakMap();let globe=null;
function schedule(existing,callback){if(existing){coalesced++;return existing;}scheduled++;return requestAnimationFrame(now=>{frames++;callback(now);});}
function globeNeedsRender(source,key){if(globe&&globe.source===source&&globe.key===key){globeHits++;return false;}globeMisses++;return true;}
function globeRendered(source,key){globe={source,key};}
function invalidateGlobe(){globe=null;}
function set(el,prop,value){if(!el)return;let v=values.get(el);if(!v){v=new Map();values.set(el,v);}if(v.get(prop)===value&&el[prop]===value){domSkips++;return;}el[prop]=value;v.set(prop,value);domWrites++;}
window.MapRender={schedule,globeNeedsRender,globeRendered,invalidateGlobe,set,stats:()=>({scheduled,coalesced,frames,globeHits,globeMisses,domWrites,domSkips})};window.GameSystem?.register('Render Core',window.MapRender.stats);
})();