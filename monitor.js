(function(){
'use strict';
const by=id=>document.getElementById(id),panel=by('dev-panel'),badge=by('dev-fps'),enabled=by('dev-enabled');
let screen=null,raf=0,timer=0,base=0,frames=0,draws=0,busy=0,last=null,peak=0,total=0,count=0,slow=0,fps=null,renderFPS=null,busyRate=null,info={},logs=[],previousFocus=null;
const components=new Map();
const fmt=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';
function event(name,detail=''){logs.push({time:new Date().toLocaleTimeString('uk-UA'),name,detail:String(detail).slice(0,180)});if(logs.length>60)logs.shift();}
function status(name,state,detail=''){const old=components.get(name);if(old&&old.state===state&&old.detail===detail)return;components.set(name,{state,detail});event(name,state+(detail?' · '+detail:''));}
function bytes(n){return Number.isFinite(n)?(n/1048576).toFixed(2)+' МіБ':'—';}
function record(ms,meta){window.GameSystem?.record(ms);last=ms;peak=Math.max(peak,ms);total+=ms;count++;if(ms>33.3)slow++;draws++;busy+=ms;info=meta;}
function reset(){window.GameSystem?.reset();last=null;peak=total=count=slow=draws=busy=frames=0;fps=renderFPS=busyRate=null;base=0;event('Моніторинг','Заміри скинуто');refresh();}
function val(id,value){by('dev-'+id+'-value').textContent=value;}
function rows(container,items){const frag=document.createDocumentFragment();for(const [a,b] of items){const row=document.createElement('div'),left=document.createElement('span'),right=document.createElement('span');left.textContent=a;right.textContent=b;row.append(left,right);frag.append(row);}container.replaceChildren(frag);}
function refresh(){badge.textContent=fps===null?'— FPS':Math.round(fps)+' FPS';if(panel.hidden)return;const sys=window.GameSystem,b=sys?.benchmark();if(sys){components.set('System Core',{state:'Активний',detail:Object.keys(sys.snapshot()).length+' джерел метрик'});components.set('Diagnostics Core',{state:'Активний',detail:sys.diagnostics().length+' подій помилок'});}if(b)components.set('Benchmark Core',{state:'Активний',detail:b.count+' кадрів · P95 '+fmt(b.p95)+' мс'});const startupStats=window.MapStartup?.stats();if(startupStats)components.set('Startup Core',{state:'Активний',detail:'Геометрія '+fmt(startupStats.geometryReady)+' мс · перший кадр '+fmt(startupStats.firstMapFrame)+' мс · рельєф '+fmt(startupStats.terrainReady)+' мс'});const comp=window.MapCompression?.stats(),pack=window.ResourcePacks?.stats();if(comp)components.set('Compression Core',{state:'Активний',detail:comp.count+' текстур · '+bytes(comp.bytes)});if(pack)components.set('Resource Pack Manager',{state:pack.status,detail:pack.done+'/'+pack.total});const a=window.MapAssets?.stats(),c=window.TerrainCache?.stats();if(a){components.set('Scheduler Core',{state:'Активний',detail:a.active+' активних · '+a.queued+' черга · '+a.completed+' завершено'});components.set('Memory Core',{state:'Активний',detail:bytes(a.ramBytes)+' / '+bytes(a.ramLimit)});components.set('Performance Core',{state:'Активний',detail:fmt(a.meanMs)+' мс/задачу · '+a.failed+' помилок'});}if(c)components.set('Cache Core 2.0',{state:'Активний',detail:c.hits+' влучань · '+c.misses+' промахів · '+c.evictions+' видалено'});
 val('fps',fps===null?'—':fmt(fps,0));val('render-fps',renderFPS===null?'—':fmt(renderFPS,1));val('last',last===null?'—':fmt(last)+' мс');val('mean',count?fmt(total/count)+' мс':'—');val('peak',count?fmt(peak)+' мс':'—');val('busy',busyRate===null?'—':fmt(busyRate,0)+' мс/с');val('slow',String(slow));val('memory',bytes(info.bytes));val('heap',bytes(performance.memory?.usedJSHeapSize));val('canvas',info.canvas||'—');val('mode',info.mode||'—');val('labels',info.labels===undefined?'—':String(info.labels));val('countries',info.countries===undefined?'—':String(info.countries));val('startup',startup===null?'—':fmt(startup)+' мс');
 rows(by('dev-components'),[...components].map(([n,s])=>[n,s.state+(s.detail?' · '+s.detail:'')]));rows(by('dev-log'),logs.length?logs.slice().reverse().map(l=>[l.time+' · '+l.name,l.detail]):[['Журнал порожній','']]);
}
let startup=null;
function wants(){return screen==='new'&&(!panel.hidden||enabled.checked)&&!document.hidden;}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0;base=0;frames=draws=busy=0;fps=renderFPS=busyRate=null;}
function tick(t){raf=0;if(!wants()){stop();refresh();return;}if(!base){base=t;frames=draws=busy=0;}else{frames++;const elapsed=t-base;if(elapsed>=1000){fps=frames*1000/elapsed;renderFPS=draws*1000/elapsed;busyRate=busy*1000/elapsed;base=t;frames=draws=busy=0;refresh();}}raf=requestAnimationFrame(tick);}
function sync(){badge.hidden=!enabled.checked;if(wants()){if(!raf)raf=requestAnimationFrame(tick);}else stop();if(!panel.hidden&&!document.hidden){if(!timer)timer=setInterval(refresh,1000);}else if(timer){clearInterval(timer);timer=0;}refresh();}
function open(){previousFocus=document.activeElement;panel.hidden=false;panel.querySelector('h2').focus();sync();}
function close(){panel.hidden=true;sync();previousFocus?.focus();}
by('dev-open-menu').onclick=open;badge.onclick=open;by('dev-close').onclick=close;by('dev-reset').onclick=reset;by('dev-clear').onclick=()=>{logs=[];refresh();};enabled.onchange=sync;
window.addEventListener('game:screen',e=>{screen=e.detail;if(startup===null){startup=performance.now();status('Навігація','Готово');}status('Ігровий екран',screen==='new'?'Активний':'Неактивний');sync();});
document.addEventListener('visibilitychange',sync);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)close();});
window.addEventListener('error',e=>event('Помилка JS',e.message||'Помилка ресурсу'));window.addEventListener('unhandledrejection',e=>event('Promise',e.reason?.message||String(e.reason)));
window.GameMonitor={record,status,event, snapshot:()=>({...info,last,peak,count,fps,renderFPS,busyRate}),reset};
status('Моніторинг','Готово');status('Карта суші','Очікує');status('Політичний шар','Очікує');status('Глобус','Очікує');status('Картки держав','Очікують');
})();