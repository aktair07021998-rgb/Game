(()=>{'use strict';
const modules=new Map(),errors=[],samples=[];let total=0,count=0,peak=0;
function register(name,read){if(typeof read!=='function')throw TypeError('Expected metrics reader');modules.set(name,read);}
function snapshot(){const out={};for(const [name,read] of modules){try{out[name]=read();}catch(e){out[name]={error:String(e.message||e)};}}return out;}
function error(kind,message){errors.push({at:Date.now(),kind,message:String(message).slice(0,240)});if(errors.length>100)errors.shift();}
function record(ms){if(!Number.isFinite(ms)||ms<0)return;total+=ms;count++;peak=Math.max(peak,ms);samples.push(ms);if(samples.length>600)samples.shift();}
function benchmark(){const sorted=samples.slice().sort((a,b)=>a-b);return {count,mean:count?total/count:null,peak:count?peak:null,p95:sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:null,window:sorted.length};}
function reset(){samples.length=0;total=count=peak=0;}
window.addEventListener('error',e=>error('JS',e.message||'Resource error'));
window.addEventListener('unhandledrejection',e=>{if(e.reason?.name==='ResourceCancelled')return;error('Promise',e.reason?.message||e.reason);});
register('Asset Core',()=>window.MapAssets?.stats()||null);
register('Storage Core',()=>window.TerrainCache?.stats()||null);
register('Worker Core',()=>window.TerrainWorker?.stats()||null);
register('Benchmark Core',benchmark);
window.GameSystem={register,snapshot,error,diagnostics:()=>errors.slice(),record,benchmark,reset};
})();