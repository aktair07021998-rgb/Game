(()=>{'use strict';
const start=performance.now(),marks={},requests=new Map();let warmStarted=false;const visits=[];let visit=null;
function mark(name){const t=performance.now()-start;if(!(name in marks))marks[name]=t;if(visit&&['geometryReady','firstMapFrame','terrainReady'].includes(name)&&!(name in visit))visit[name]=t-visit.opened;}
function response(url){let p=requests.get(url);if(!p){p=fetch(url).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.text();}).catch(e=>{requests.delete(url);throw e;});requests.set(url,p);}return p;}
function take(url){return response(url).then(raw=>{requests.delete(url);return raw;});}
function warm(){if(warmStarted||document.hidden||navigator.connection?.saveData)return;warmStarted=true;response('./land.json?v=0.0.8').catch(()=>{});window.MapAssets?.loadManifest();}
function idleWarm(){if(typeof requestIdleCallback==='function')requestIdleCallback(warm,{timeout:1500});else setTimeout(warm,100);}
window.addEventListener('game:screen',e=>{if(e.detail==='new'){visit={opened:performance.now()-start,kind:visits.length?'repeat':'first'};visits.push(visit);if(visits.length>20)visits.shift();mark('mapOpened');}else if(e.detail===null){mark('menuReady');idleWarm();}});
window.MapStartup={mark,take,warm,stats:()=>({...marks,visits:visits.map(v=>({...v})),elapsed:performance.now()-start})};window.GameSystem?.register('Startup Core',window.MapStartup.stats);
})();