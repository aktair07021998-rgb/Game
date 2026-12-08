(()=>{'use strict';
let deferred=0,coarseRequests=0,fullRequests=0,frames=0;
function plan(jobs,moving,hasCoverage){frames++;if(!moving){fullRequests+=jobs.length;return jobs;}const unique=new Map();for(const j of jobs){if(hasCoverage(j)){deferred++;continue;}const z=Math.max(2,j.z-2),scale=2**(j.z-z),x=Math.floor(j.x/scale),y=Math.floor(j.y/scale),key=z+'/'+x+'/'+y;unique.set(key,{key,z,x,y});}const result=[...unique.values()].slice(0,4);coarseRequests+=result.length;return result;}
window.MapStreaming={plan,stats:()=>({deferred,coarseRequests,fullRequests,frames})};window.GameSystem?.register('Streaming Core 2.0',window.MapStreaming.stats);
})();