(()=>{'use strict';
const key='game-benchmark-history-v2',limit=1800;let samples=[],history=[],start=0,base={},storageOK=true;
try{const raw=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(raw))history=raw.slice(-20);}catch(e){storageOK=false;}
function counters(){const a=window.MapAssets?.stats()||{},c=window.TerrainCache?.stats()||{};return {networkBytes:a.networkBytes||0,submitted:a.submitted||0,cancelled:a.cancelled||0,ramEvictions:a.evicted||0,cacheHits:c.hits||0,cacheMisses:c.misses||0};}
function reset(now=performance.now()){samples=[];start=now;base=counters();}
function sample(fps,renderFPS,busyRate,now=performance.now()){if(!Number.isFinite(fps)||fps<=0)return;samples.push({t:Math.round(now-start),fps,renderFPS,busyRate});if(samples.length>limit)samples.shift();}
function summary(){const v=samples.map(x=>x.fps).sort((a,b)=>a-b),current=counters(),delta={};for(const k of Object.keys(current))delta[k]=Math.max(0,current[k]-(base[k]||0));return {count:v.length,meanFPS:v.length?v.reduce((a,b)=>a+b,0)/v.length:null,minFPS:v.length?v[0]:null,p05FPS:v.length?v[Math.floor((v.length-1)*.05)]:null,maxFPS:v.length?v[v.length-1]:null,lastFPS:samples.at(-1)?.fps??null,delta,storageOK};}
function save(version,label,render,startup){const item={version,label,at:new Date().toISOString(),summary:summary(),render,startup};history.push(item);history=history.slice(-20);try{localStorage.setItem(key,JSON.stringify(history));}catch(e){storageOK=false;}return item;}
function clear(){history=[];try{localStorage.removeItem(key);}catch(e){storageOK=false;}}
window.MapBenchmark={reset,sample,summary,save,clear,history:()=>history.slice(),samples:()=>samples.slice()};reset();window.GameSystem?.register('Benchmark Core 2.0',summary);
})();