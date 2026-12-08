(()=>{'use strict';
const profiles=[{name:'Економний',moving:260,still:600,prefetch:6},{name:'Збалансований',moving:360,still:800,prefetch:12},{name:'Високий',moving:480,still:1000,prefetch:20}];
let tier=1,ema=null,samples=0,slow=0,fast=0,lastChange=-Infinity,changes=0;
function record(ms,moving,now=performance.now()){if(!moving||!Number.isFinite(ms)||ms<0)return false;ema=ema===null?ms:ema*.9+ms*.1;samples++;slow=ema>28?slow+1:0;fast=ema<12?fast+1:0;if(now-lastChange<5000)return false;let next=tier;if(slow>=12&&tier>0)next--;else if(fast>=90&&tier<2)next++;if(next===tier)return false;tier=next;lastChange=now;changes++;slow=fast=0;return true;}
function profile(){return profiles[tier];}
window.MapQuality={record,profile,stats:()=>({tier,name:profile().name,ema,samples,changes,prefetch:profile().prefetch})};window.GameSystem?.register('Adaptive Quality Core',window.MapQuality.stats);
})();