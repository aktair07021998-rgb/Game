(function(){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function fit(w,h){return Math.min(w/360,h/180);}
function constrain(c,w,h){const s=c.s;return {s,x:360*s<=w?(w-360*s)/2:clamp(c.x,w-360*s,0),y:180*s<=h?(h-180*s)/2:clamp(c.y,h-180*s,0)};}
function zoom(c,a,b,f,w,h){const min=fit(w,h),s=clamp(c.s*f,min,min*16),q=s/c.s;return constrain({s,x:b.x-(a.x-c.x)*q,y:b.y-(a.y-c.y)*q},w,h);}
function middle(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}

const field=document.getElementById('map-field'),canvas=document.getElementById('world-canvas'),message=document.getElementById('map-message'),ctx=canvas.getContext('2d',{alpha:false}),fingers=new Map();
let active=false,loading=false,land=null,w=0,h=0,dpr=1,c=null,raf=0;
function reset(){if(w&&h)c=constrain({s:fit(w,h),x:0,y:0},w,h);schedule();}
function size(){if(!active)return;const r=field.getBoundingClientRect();if(!r.width||!r.height)return;const ow=w,oh=h,oldFit=fit(w,h);w=r.width;h=r.height;dpr=Math.min(devicePixelRatio||1,2);const cw=Math.round(w*dpr),ch=Math.round(h*dpr);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}if(!c||!oldFit)reset();else if(w!==ow||h!==oh){const s=clamp(c.s/oldFit,1,16)*fit(w,h),q=s/c.s;c=constrain({s,x:w/2-(ow/2-c.x)*q,y:h/2-(oh/2-c.y)*q},w,h);}schedule();}
function schedule(){if(active&&!document.hidden&&!raf)raf=requestAnimationFrame(draw);}
function draw(){raf=0;if(!active||!ctx||!c||!land)return;const t=performance.now();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#142c3c';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(c.x,c.y);ctx.scale(c.s,c.s);ctx.fillStyle='#779083';ctx.fill(land,'evenodd');ctx.strokeStyle='#a1b5a4';ctx.lineWidth=.65/c.s;ctx.stroke(land);ctx.restore();document.getElementById('map-zoom').textContent=(c.s/fit(w,h)).toFixed(1)+'×';document.getElementById('map-paint').textContent=(performance.now()-t).toFixed(1)+' мс';message.hidden=true;}
async function load(){if(land||loading)return;if(!ctx||typeof Path2D==='undefined'){message.textContent='Canvas недоступний';return;}loading=true;message.hidden=false;message.textContent='Завантаження карти…';try{const response=await fetch('./land.json?v=0.0.8');if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(typeof data.path!=='string'||!data.path.length)throw Error('Invalid map');land=new Path2D(data.path);schedule();}catch(e){message.textContent='Не вдалося завантажити карту. Відкрий гру повторно.';}finally{loading=false;}}
function activate(id){active=id==='new';fingers.clear();if(active){size();load();schedule();}else if(raf){cancelAnimationFrame(raf);raf=0;}}
function point(e){const r=field.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
field.addEventListener('pointerdown',e=>{if(!active||!c||fingers.size>=2)return;fingers.set(e.pointerId,point(e));try{field.setPointerCapture(e.pointerId);}catch(_){}});
field.addEventListener('pointermove',e=>{if(!c||!fingers.has(e.pointerId))return;const before=[...fingers.values()];fingers.set(e.pointerId,point(e));const after=[...fingers.values()];if(after.length===1){c=constrain({s:c.s,x:c.x+after[0].x-before[0].x,y:c.y+after[0].y-before[0].y},w,h);}else{const d=dist(...before);if(d>1)c=zoom(c,middle(...before),middle(...after),dist(...after)/d,w,h);}schedule();});
for(const e of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(e,event=>fingers.delete(event.pointerId));
field.addEventListener('wheel',e=>{if(!c)return;e.preventDefault();const p=point(e);c=zoom(c,p,p,Math.exp(-e.deltaY*.0015),w,h);schedule();},{passive:false});
function center(f){if(!c)return;const p={x:w/2,y:h/2};c=zoom(c,p,p,f,w,h);schedule();}
document.getElementById('map-plus').onclick=()=>center(1.4);document.getElementById('map-minus').onclick=()=>center(1/1.4);document.getElementById('map-reset').onclick=reset;
window.addEventListener('game:screen',e=>activate(e.detail));window.addEventListener('resize',size);if(window.ResizeObserver)new ResizeObserver(size).observe(field);
document.addEventListener('visibilitychange',()=>{fingers.clear();if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0;}else if(active){size();schedule();}});
})();