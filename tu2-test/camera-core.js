(()=>{'use strict';
let level=null,changes=0,wheelEvents=0,fades=0;const births=new Map(),duration=180;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function lod(raw,min=2,max=11){if(level===null||level<min||level>max)level=clamp(Math.floor(raw),min,max);const before=level;while(level<max&&raw>=level+1.12)level++;while(level>min&&raw<level-.12)level--;if(level!==before)changes++;return level;}
function wheel(delta,mode,height){wheelEvents++;const px=delta*(mode===1?16:mode===2?height:1);return Math.exp(-clamp(px,-240,240)*.0015);}
function sweep(now=performance.now()){for(const [key,start] of births)if(now-start>=duration)births.delete(key);}
function arrived(key,now=performance.now()){sweep(now);births.delete(key);births.set(key,now);while(births.size>256)births.delete(births.keys().next().value);}
function alpha(key,now=performance.now()){sweep(now);const start=births.get(key);if(start===undefined)return 1;const x=clamp((now-start)/duration,0,1);if(x===1)births.delete(key);else fades++;return x*x*(3-2*x);}
function reset(){level=null;births.clear();}
window.MapCamera={lod,wheel,arrived,alpha,reset,stats:()=>{sweep();return {level,changes,wheelEvents,fades,activeFades:births.size};}};window.GameSystem?.register('Camera / Transition Core',window.MapCamera.stats);
})();