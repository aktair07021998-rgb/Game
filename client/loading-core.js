(function(root){
'use strict';
class LoadingCore {
  constructor({workerUrl,limit=4,onData,onError,onStatus,makeWorker=url=>new Worker(url),timeout=20000,delay=32}){this.workerUrl=workerUrl;this.limit=limit;this.onData=onData;this.onError=onError;this.onStatus=onStatus;this.makeWorker=makeWorker;this.timeout=timeout;this.delay=delay;this.slots=[];this.wanted=new Map();this.done=new Set();this.failed=new Set();this.timer=null;this.seq=0;this.metrics={completed:0,cached:0,prepared:0,network:0,cancelled:0,errors:0,lastMs:0};}
  setWanted(list){const next=new Map(list.map(item=>[item.id,item]));for(const id of this.failed)if(!next.has(id))this.failed.delete(id);this.wanted=next;this.schedule();}
  schedule(){if(this.timer!==null)return;this.timer=setTimeout(()=>{this.timer=null;this.pump();},this.delay);}
  busy(id){return this.slots.some(s=>s.job?.id===id);}
  snapshot(){return {...this.metrics,active:this.slots.filter(s=>s.job).length,queued:[...this.wanted.keys()].filter(id=>!this.done.has(id)&&!this.failed.has(id)&&!this.busy(id)).length};}
  notify(){this.onStatus?.(this.snapshot());}
  release(slot,replace=false){clearTimeout(slot.timer);slot.timer=null;slot.job=null;if(replace&&slot.worker){slot.worker.terminate();slot.worker=null;}}
  pump(){for(const slot of this.slots){if(slot.job&&!this.wanted.has(slot.job.id)){this.metrics.cancelled++;this.release(slot,true);}}
    for(const job of this.wanted.values()){if(this.done.has(job.id)||this.failed.has(job.id)||this.busy(job.id))continue;let slot=this.slots.find(s=>!s.job);if(!slot){if(this.slots.length>=this.limit)break;slot={worker:null,job:null,timer:null};this.slots.push(slot);}this.start(slot,job);}this.notify();}
  start(slot,job){const token=++this.seq;slot.job={...job,token,started:performance.now()};try{if(!slot.worker)slot.worker=this.makeWorker(this.workerUrl);slot.worker.onmessage=e=>{if(slot.job?.token!==token||e.data?.token!==token||e.data?.id!==job.id)return;this.finish(slot,e.data);};slot.worker.onerror=()=>{if(slot.job?.token===token)this.finish(slot,null,true);};slot.timer=setTimeout(()=>{if(slot.job?.token===token)this.finish(slot,null,true);},this.timeout);slot.worker.postMessage({...job,token});}catch(e){this.finish(slot,null,true);}}
  finish(slot,result,replace=false){const job=slot.job;if(!job)return;this.release(slot,replace);let accepted=false;try{accepted=!!result?.ok&&this.onData(job.id,result.provinces)!==false;}catch(e){accepted=false;}if(accepted){this.done.add(job.id);this.metrics.completed++;this.metrics.lastMs=Math.round(performance.now()-job.started);if(result.source==='cache')this.metrics.cached++;else if(result.source==='prepared')this.metrics.prepared++;else this.metrics.network++;}else{this.failed.add(job.id);this.metrics.errors++;this.onError?.(job.id);}this.notify();this.schedule();}
  destroy(){clearTimeout(this.timer);this.timer=null;for(const slot of this.slots)this.release(slot,true);this.slots=[];}
}
root.LoadingCore=LoadingCore;
})(globalThis);
