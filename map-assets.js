(()=>{'use strict';
const stats={submitted:0,completed:0,failed:0,cancelled:0,deduplicated:0,active:0,queued:0,networkBytes:0,loadMs:0,ramHits:0,evicted:0};
const max=4,queue=[],inflight=new Map(),memory=new Map();let ramBytes=0;const deviceGB=navigator.deviceMemory||4,ramLimit=(deviceGB<=2?24:deviceGB<=4?48:96)*1048576;let pinned=new Set();
function protect(keys){pinned=new Set(keys);}
function victim(){for(const k of memory.keys())if(!pinned.has(k))return k;return memory.keys().next().value;}
let manifest=null,manifestJob=null;
function publish(){const m=window.GameMonitor;if(!m)return;m.status('Asset Core','Активний',stats.active+' активних · '+queue.length+' у черзі');m.status('Memory Core','Активний',(ramBytes/1048576).toFixed(1)+' / '+(ramLimit/1048576)+' МіБ');}
function pump(){while(stats.active<max&&queue.length){queue.sort((a,b)=>a.priority-b.priority||a.order-b.order);const j=queue.shift();stats.queued=queue.length;stats.active++;const start=performance.now();Promise.resolve().then(j.run).then(v=>{stats.completed++;j.resolve(v);},e=>{stats.failed++;j.reject(e);}).finally(()=>{stats.loadMs+=performance.now()-start;stats.active--;inflight.delete(j.key);publish();pump();});}publish();}
function submit(key,priority,run){const old=inflight.get(key);if(old){stats.deduplicated++;old.priority=Math.min(old.priority,priority);return old.promise;}let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});const j={key,priority,run,resolve,reject,promise,order:++stats.submitted};inflight.set(key,j);queue.push(j);stats.queued=queue.length;pump();return promise;}
function cancelQueued(predicate){for(let i=queue.length-1;i>=0;i--){const j=queue[i];if(!predicate(j))continue;queue.splice(i,1);inflight.delete(j.key);stats.cancelled++;const error=Error('Resource cancelled');error.name='ResourceCancelled';j.reject(error);}stats.queued=queue.length;}
function promote(key,priority){const j=inflight.get(key);if(j)j.priority=Math.min(j.priority,priority);}
function get(key){const v=memory.get(key);if(!v)return null;memory.delete(key);memory.set(key,v);stats.ramHits++;return v.value;}
function put(key,value,bytes){if(memory.has(key)){ramBytes-=memory.get(key).bytes;memory.delete(key);}memory.set(key,{value,bytes});ramBytes+=bytes;while(ramBytes>ramLimit&&memory.size>1){const k=victim();ramBytes-=memory.get(k).bytes;memory.delete(k);stats.evicted++;}publish();return value;}
async function loadManifest(){if(!manifestJob)manifestJob=fetch('./assets/terrain/manifest.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(m=>{manifest=['tu1-v1','tu1-v2','tu21-v1'].includes(m?.revision)?m:null;return manifest;}).catch(()=>null);return manifestJob;}
function renderedEntries(){return window.PackPolicy?.entries(manifest)??[];}
function renderedPath(key){const url=manifest?.rendered?.[key];return manifest?.style==='biome1'&&window.PackPolicy?.valid(key,url)?url:null;}
function renderedMeta(key){return manifest?.metadata?.[key]||null;}
function assetPath(key){return manifest?.tiles?.[key]||null;}
window.MapAssets={submit,cancelQueued,promote,protect,get,put,loadManifest,assetPath,renderedPath,renderedMeta,renderedEntries,stats:()=>({...stats,queued:queue.length,ramBytes,ramLimit,ramEntries:memory.size,protectedEntries:[...pinned].filter(k=>memory.has(k)).length,meanMs:stats.completed+stats.failed?stats.loadMs/(stats.completed+stats.failed):0}),addBytes:n=>stats.networkBytes+=n};
})();