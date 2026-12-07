(function(){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrap=x=>((x+180)%360+360)%360-180;
const fit=(w,h)=>Math.min(w/360,h/180);
const strength=(z,mode)=>mode*(1-smooth(1,3,z));
const flatLat=(lat,s,h)=>{const limit=Math.max(0,90-h/(2*s));return clamp(lat,-limit,limit);};
const radius=(w,h,g)=>lerp(Math.hypot(w,h)*.55,Math.min(w,h)*.43,g);
function limitCamera(c,w,h,mode){const g=strength(c.z,mode);return {z:clamp(c.z,1,16),lon:wrap(c.lon),lat:clamp(c.lat,lerp(flatLat(-90,fit(w,h)*c.z,h),-85,g),lerp(flatLat(90,fit(w,h)*c.z,h),85,g))};}

function renderGlobe(out,tw,th,source,sw,sh,w,h,c,g){
 const pi=Math.PI,scale=fit(w,h)*c.z*180/pi,rad=radius(w,h,g);
 const centerLat=lerp(flatLat(c.lat,fit(w,h)*c.z,h),c.lat,g)*pi/180,lon0=c.lon*pi/180,sl=Math.sin(centerLat),cl=Math.cos(centerLat);
 const blend=smooth(0,.24,g),bgR=lerp(20,9,g),bgG=lerp(44,17,g),bgB=lerp(60,27,g);
 for(let iy=0;iy<th;iy++){
  const dy=h/2-(iy+.5)*h/th,py=dy/rad,fy=dy/scale,flatY=centerLat+fy;
  for(let ix=0;ix<tw;ix++){
   const dx=(ix+.5)*w/tw-w/2,px=dx/rad,fx=dx/scale,rho=Math.hypot(px,py);
   const flatMask=Math.abs(fx)<=pi&&Math.abs(flatY)<=pi/2?1:0;
   const rim=1-smooth(1-2/rad,1,rho),mask=lerp(flatMask,rim,blend),i=(iy*tw+ix)*4;
   if(mask<=.00001){out[i]=bgR;out[i+1]=bgG;out[i+2]=bgB;out[i+3]=255;continue;}
   const qx=px/Math.max(1,rho),qy=py/Math.max(1,rho),z=Math.sqrt(Math.max(0,1-qx*qx-qy*qy));
   const glat=Math.asin(clamp(z*sl+qy*cl,-1,1)),glon=Math.atan2(qx,z*cl-qy*sl);
   const lon=lon0+lerp(fx,glon,g),lat=lerp(flatY,glat,g),u=((lon/(2*pi)+.5)%1+1)%1,v=clamp(.5-lat/pi,0,1);
   const si=(Math.min(sh-1,Math.floor(v*sh))*sw+Math.min(sw-1,Math.floor(u*sw)))*4;
   const light=lerp(1,.76+.24*z+.045*(-qx+qy),g);
   out[i]=lerp(bgR,source[si]*light,mask);out[i+1]=lerp(bgG,source[si+1]*light,mask);out[i+2]=lerp(bgB,source[si+2]*light,mask);out[i+3]=255;
  }
 }
}
const by=id=>document.getElementById(id);
const field=by('map-field'),canvas=by('world-canvas'),message=by('map-message'),view=by('map-view'),ctx=canvas.getContext('2d',{alpha:false}),fingers=new Map();
let active=false,loading=false,land=null,w=0,h=0,dpr=1,c={z:1,lon:0,lat:0},raf=0,mode=false,weight=0,animation=null,texture=null,buffer=null;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
function initTexture(){
 if(texture)return true;
 try{
  const tc=document.createElement('canvas');tc.width=1024;tc.height=512;const tctx=tc.getContext('2d',{willReadFrequently:true});
  tctx.fillStyle='#142c3c';tctx.fillRect(0,0,1024,512);tctx.scale(1024/360,1024/360);tctx.fillStyle='#779083';tctx.fill(land,'evenodd');tctx.strokeStyle='#a1b5a4';tctx.lineWidth=.25;tctx.stroke(land);
  texture=tctx.getImageData(0,0,1024,512);return true;
 }catch(e){console.warn('Globe texture:',e);by('map-mode').textContent='Помилка глобуса';return false;}
}
function currentG(){return strength(c.z,weight);}
function reset(){stopAnimation();c={z:1,lon:0,lat:0};schedule();}
function size(){if(!active)return;const r=field.getBoundingClientRect();if(!r.width||!r.height)return;w=r.width;h=r.height;dpr=Math.min(window.devicePixelRatio||1,2);const cw=Math.round(w*dpr),ch=Math.round(h*dpr);for(const target of [canvas]){if(target.width!==cw)target.width=cw;if(target.height!==ch)target.height=ch;}if(!animation)c=limitCamera(c,w,h,mode?1:0);schedule();}
function schedule(){if(active&&!document.hidden&&!raf)raf=requestAnimationFrame(draw);}
function flatDraw(){const s=fit(w,h)*c.z,lat=flatLat(c.lat,s,h),cx=w/2-(c.lon+180)*s,cy=h/2-(90-lat)*s;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#142c3c';ctx.fillRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(w/2-180*s,h/2-(90-lat)*s,360*s,180*s);ctx.clip();ctx.fillStyle='#779083';ctx.strokeStyle='#a1b5a4';for(let i=-1;i<=1;i++){ctx.save();ctx.translate(cx+i*360*s,cy);ctx.scale(s,s);ctx.fill(land,'evenodd');ctx.lineWidth=.65/s;ctx.stroke(land);ctx.restore();}ctx.restore();}
function globeDraw(g){
 const factor=Math.min(1,360/Math.max(w,h)),bw=Math.max(1,Math.round(w*factor)),bh=Math.max(1,Math.round(h*factor));
 if(!buffer||buffer.canvas.width!==bw||buffer.canvas.height!==bh){
  const off=document.createElement('canvas');off.width=bw;off.height=bh;const oc=off.getContext('2d',{alpha:false});buffer={canvas:off,ctx:oc,image:oc.createImageData(bw,bh)};
 }
 renderGlobe(buffer.image.data,bw,bh,texture.data,texture.width,texture.height,w,h,c,g);
 buffer.ctx.putImageData(buffer.image,0,0);
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(buffer.canvas,0,0,w,h);
}
function draw(now){
 raf=0;if(!active||!ctx||!w||!h||!land)return;const t=performance.now();
 if(animation){const p=clamp((now-animation.start)/animation.duration,0,1),e=smooth(0,1,p);weight=lerp(animation.from,animation.to,e);c.z=lerp(animation.zoomFrom,animation.zoomTo,e);if(p===1){animation=null;c=limitCamera(c,w,h,mode?1:0);}}
 const g=currentG();if(g>.0001&&texture)globeDraw(g);else flatDraw();
 by('map-zoom').textContent=c.z.toFixed(1)+'×';by('map-mode').textContent=g>.96?'Глобус':g>.0001?'Перехід':mode?'Глобус · карта':'Карта';by('map-paint').textContent=(performance.now()-t).toFixed(1)+' мс';message.hidden=true;if(animation)schedule();
}
async function load(){if(land||loading)return;if(!ctx||typeof Path2D==='undefined'){message.textContent='Canvas недоступний';return;}loading=true;view.disabled=true;message.hidden=false;message.textContent='Завантаження карти…';try{const response=await fetch('./land.json?v=0.0.8');if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(typeof data.path!=='string'||!data.path.length)throw Error('Invalid map');land=new Path2D(data.path);view.disabled=false;schedule();}catch(e){message.textContent='Не вдалося завантажити карту. Відкрий гру повторно.';}finally{loading=false;}}
function toggle(){
 if(!land)return;if(!mode&&!initTexture())return;
 mode=!mode;view.setAttribute('aria-pressed',String(mode));view.setAttribute('aria-label',mode?'Повернути плоску карту':'Увімкнути вигляд глобуса');view.title=mode?'Плоска карта':'Глобус';by('map-view-text').textContent=mode?'Карта':'Глобус';
 const zoomTo=mode?1:c.z;
 if(reduced.matches){weight=mode?1:0;c.z=zoomTo;animation=null;c=limitCamera(c,w,h,weight);}else animation={from:weight,to:mode?1:0,zoomFrom:c.z,zoomTo,start:performance.now(),duration:380};schedule();
}
function stopAnimation(){if(animation){weight=animation.to;animation=null;}}
function activate(id){active=id==='new';fingers.clear();if(active){size();load();schedule();}else if(raf){cancelAnimationFrame(raf);raf=0;}}
function point(e){const r=field.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
function middle(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function pan(dx,dy){stopAnimation();const g=currentG(),degrees=lerp(1/(fit(w,h)*c.z),180/(Math.PI*radius(w,h,g)),g);c=limitCamera({z:c.z,lon:c.lon-dx*degrees,lat:c.lat+dy*degrees},w,h,mode?1:0);}
function zoom(a,b,f){if(!w||!h||!Number.isFinite(f)||f<=0)return;stopAnimation();const old=c.z,z=clamp(old*f,1,16),s0=fit(w,h)*old,s1=fit(w,h)*z,g=currentG(),anchor=1-g;const lon=c.lon+((a.x-w/2)/s0-(b.x-w/2)/s1)*anchor;const lat=c.lat+(-(a.y-h/2)/s0+(b.y-h/2)/s1)*anchor;c=limitCamera({z,lon,lat},w,h,mode?1:0);if(g>.01)pan((b.x-a.x)*g,(b.y-a.y)*g);schedule();}
field.addEventListener('pointerdown',e=>{if(!active||!w||fingers.size>=2)return;fingers.set(e.pointerId,point(e));try{field.setPointerCapture(e.pointerId);}catch(_){}});
field.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;const before=[...fingers.values()];fingers.set(e.pointerId,point(e));const after=[...fingers.values()];if(after.length===1){pan(after[0].x-before[0].x,after[0].y-before[0].y);schedule();}else{const d=dist(...before);if(d>1)zoom(middle(...before),middle(...after),dist(...after)/d);}});
for(const e of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(e,event=>fingers.delete(event.pointerId));
field.addEventListener('wheel',e=>{if(!w)return;e.preventDefault();const p=point(e);zoom(p,p,Math.exp(-e.deltaY*.0015));},{passive:false});
function center(f){const p={x:w/2,y:h/2};zoom(p,p,f);}
view.onclick=toggle;by('map-plus').onclick=()=>center(1.4);by('map-minus').onclick=()=>center(1/1.4);by('map-reset').onclick=reset;
window.addEventListener('game:screen',e=>activate(e.detail));window.addEventListener('resize',size);if(window.ResizeObserver)new ResizeObserver(size).observe(field);
document.addEventListener('visibilitychange',()=>{fingers.clear();if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0;}else if(active){size();schedule();}});
})();