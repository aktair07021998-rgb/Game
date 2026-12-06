'use strict';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function zoomCamera(camera,oldPoint,newPoint,factor){const z=clamp(camera.z*factor,.5,8),ratio=z/camera.z;return {x:newPoint.x-(oldPoint.x-camera.x)*ratio,y:newPoint.y-(oldPoint.y-camera.y)*ratio,z};}
function midpoint(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}

const byId=id=>document.getElementById(id);
const field=byId('field'),canvas=byId('canvas'),ctx=canvas.getContext('2d',{alpha:false});
let camera={x:0,y:0,z:1},width=0,height=0,dpr=1,raf=0,dirty=true,playing=false,frames=0,sampleStart=0,lastPaint=0;
const fingers=new Map();
function resize(){const r=field.getBoundingClientRect();if(!r.width||!r.height)return;const oldW=width,oldH=height;width=r.width;height=r.height;dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);if(!oldW||!oldH)camera={x:width/2,y:height/2,z:1};else{camera.x+=(width-oldW)/2;camera.y+=(height-oldH)/2;}dirty=true;}
function paint(){if(!ctx||!width||!height)return;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#182a38';ctx.fillRect(0,0,width,height);const step=64*camera.z;const startX=((camera.x%step)+step)%step,startY=((camera.y%step)+step)%step;ctx.beginPath();for(let x=startX;x<width;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,height);}for(let y=startY;y<height;y+=step){ctx.moveTo(0,y);ctx.lineTo(width,y);}ctx.strokeStyle='#314655';ctx.lineWidth=1;ctx.stroke();ctx.beginPath();ctx.moveTo(camera.x-12,camera.y);ctx.lineTo(camera.x+12,camera.y);ctx.moveTo(camera.x,camera.y-12);ctx.lineTo(camera.x,camera.y+12);ctx.strokeStyle='#d3e2ed';ctx.lineWidth=2;ctx.stroke();byId('zoom-value').textContent=camera.z.toFixed(2)+'×';dirty=false;}
function frame(t){raf=0;if(!playing||document.hidden)return;if(!sampleStart)sampleStart=t;frames++;if(dirty){const start=performance.now();paint();lastPaint=performance.now()-start;}if(t-sampleStart>=1000){byId('fps').textContent=Math.round(frames*1000/(t-sampleStart))+' FPS';byId('paint-time').textContent=lastPaint.toFixed(1)+' мс';frames=0;sampleStart=t;}raf=requestAnimationFrame(frame);}
function loop(){if(playing&&!document.hidden&&!raf){frames=0;sampleStart=0;raf=requestAnimationFrame(frame);}}
function local(e){const r=field.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
field.addEventListener('pointerdown',e=>{if(fingers.size>=2)return;fingers.set(e.pointerId,local(e));try{field.setPointerCapture(e.pointerId);}catch(_){}});
field.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;const before=[...fingers.values()];fingers.set(e.pointerId,local(e));const after=[...fingers.values()];if(after.length===1){camera.x+=after[0].x-before[0].x;camera.y+=after[0].y-before[0].y;}else if(after.length===2){const old=distance(...before),next=distance(...after);if(old>1&&next>1)camera=zoomCamera(camera,midpoint(...before),midpoint(...after),next/old);}dirty=true;});
for(const event of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(event,e=>fingers.delete(e.pointerId));
field.addEventListener('wheel',e=>{e.preventDefault();const p=local(e);camera=zoomCamera(camera,p,p,Math.exp(-e.deltaY*.0015));dirty=true;},{passive:false});
function centerZoom(f){const p={x:width/2,y:height/2};camera=zoomCamera(camera,p,p,f);dirty=true;}
byId('plus').onclick=()=>centerZoom(1.25);byId('minus').onclick=()=>centerZoom(.8);byId('reset').onclick=()=>{camera={x:width/2,y:height/2,z:1};dirty=true;};
byId('start').onclick=()=>{byId('menu').hidden=true;byId('game').hidden=false;playing=true;resize();loop();};
byId('back').onclick=()=>{playing=false;cancelAnimationFrame(raf);raf=0;fingers.clear();byId('game').hidden=true;byId('menu').hidden=false;};
window.addEventListener('resize',()=>{if(playing)resize();});if(window.ResizeObserver)new ResizeObserver(()=>{if(playing)resize();}).observe(field);
document.addEventListener('visibilitychange',()=>{fingers.clear();if(document.hidden){cancelAnimationFrame(raf);raf=0;}else loop();});
byId('status').textContent=ctx?'Готово':'Canvas недоступний';byId('start').disabled=!ctx;byId('timing').textContent='Ініціалізація: '+Math.round(performance.now())+' мс';
