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

function politicalVisible(z,g){return z>=3&&g<=.0001;}
function labelZoom(area){return area>=1000000?3:area>=250000?4:area>=70000?5.5:area>=20000?8:11;}
function intersects(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}
function qualitySize(w,h,dpr,moving){
 const cap=moving?360:800, factor=Math.min(moving?1:dpr,cap/Math.max(w,h));
 return {bw:Math.max(1,Math.round(w*factor)),bh:Math.max(1,Math.round(h*factor))};
}
function renderGlobe(out,tw,th,source,sw,sh,w,h,c,g,detail=false){
 const pi=Math.PI,scale=fit(w,h)*c.z*180/pi,rad=radius(w,h,g);
 const centerLat=lerp(flatLat(c.lat,fit(w,h)*c.z,h),c.lat,g)*pi/180,lon0=c.lon*pi/180,sl=Math.sin(centerLat),cl=Math.cos(centerLat);
 const blend=smooth(0,.24,g),bgR=lerp(20,9,g),bgG=lerp(44,17,g),bgB=lerp(60,27,g);
 const edge=Math.max(w/tw,h/th)*1.25/rad;
 const xValues=new Float64Array(tw),flatX=new Float64Array(tw);
 for(let ix=0;ix<tw;ix++){const dx=(ix+.5)*w/tw-w/2;xValues[ix]=dx/rad;flatX[ix]=dx/scale;}
 for(let iy=0;iy<th;iy++){
  const dy=h/2-(iy+.5)*h/th,py=dy/rad,fy=dy/scale,flatY=centerLat+fy,py2=py*py;
  for(let ix=0;ix<tw;ix++){
   const px=xValues[ix],fx=flatX[ix],rho=Math.sqrt(px*px+py2);
   const flatMask=Math.abs(fx)<=pi&&Math.abs(flatY)<=pi/2?1:0;
   const rim=1-smooth(1-edge,1,rho),mask=lerp(flatMask,rim,blend),i=(iy*tw+ix)*4;
   if(mask<=.00001){out[i]=bgR;out[i+1]=bgG;out[i+2]=bgB;out[i+3]=255;continue;}
   const qx=px/Math.max(1,rho),qy=py/Math.max(1,rho),z=Math.sqrt(Math.max(0,1-qx*qx-qy*qy));
   const glat=Math.asin(clamp(z*sl+qy*cl,-1,1)),glon=Math.atan2(qx,z*cl-qy*sl);
   const lon=lon0+lerp(fx,glon,g),lat=lerp(flatY,glat,g),rawU=lon/(2*pi)+.5,u=rawU-Math.floor(rawU),v=clamp(.5-lat/pi,0,1);
   const light=lerp(1,.76+.24*z+.045*(-qx+qy),g);
   if(detail){
    const sx=u*sw-.5,sy=clamp(v*sh-.5,0,sh-1),x0=Math.floor(sx),y0=Math.floor(sy),a=sx-x0,b=sy-y0;
    const left=(x0+sw)%sw,right=(left+1)%sw,bottom=Math.min(sh-1,y0+1);
    const i00=(y0*sw+left)*4,i10=(y0*sw+right)*4,i01=(bottom*sw+left)*4,i11=(bottom*sw+right)*4;
    for(let k=0;k<3;k++){const pixel=lerp(lerp(source[i00+k],source[i10+k],a),lerp(source[i01+k],source[i11+k],a),b)*light;out[i+k]=lerp(k===0?bgR:k===1?bgG:bgB,pixel,mask);}
   }else{
    const si=(Math.min(sh-1,Math.floor(v*sh))*sw+Math.min(sw-1,Math.floor(u*sw)))*4;
    out[i]=lerp(bgR,source[si]*light,mask);out[i+1]=lerp(bgG,source[si+1]*light,mask);out[i+2]=lerp(bgB,source[si+2]*light,mask);
   }
   out[i+3]=255;
  }
 }
}
const by=id=>document.getElementById(id);
const field=by('map-field'),canvas=by('world-canvas'),message=by('map-message'),view=by('map-view'),ctx=canvas.getContext('2d',{alpha:false}),fingers=new Map();
let active=false,loading=false,land=null,w=0,h=0,dpr=1,c={z:1,lon:0,lat:0},raf=0,mode=false,weight=0,animation=null,texture=null,buffer=null,refineTimer=0,motionUntil=0,needsRefine=false,political=null,politicalLoading=false,politicalRetryAt=0;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
function initTexture(){
 if(texture)return true;
 try{
  const tc=document.createElement('canvas');tc.width=2048;tc.height=1024;const tctx=tc.getContext('2d',{willReadFrequently:true});
  tctx.fillStyle='#142c3c';tctx.fillRect(0,0,2048,1024);tctx.scale(2048/360,2048/360);tctx.fillStyle='#779083';tctx.fill(land,'evenodd');tctx.strokeStyle='#a1b5a4';tctx.lineWidth=.25;tctx.stroke(land);
  texture=tctx.getImageData(0,0,2048,1024);return true;
 }catch(e){console.warn('Globe texture:',e);by('map-mode').textContent='Помилка глобуса';return false;}
}
function currentG(){return strength(c.z,weight);}
function reset(){clearRefine();motionUntil=0;stopAnimation();c={z:1,lon:0,lat:0};schedule();}
function size(){if(!active)return;const r=field.getBoundingClientRect();if(!r.width||!r.height)return;w=r.width;h=r.height;dpr=Math.min(window.devicePixelRatio||1,2);const cw=Math.round(w*dpr),ch=Math.round(h*dpr);for(const target of [canvas]){if(target.width!==cw)target.width=cw;if(target.height!==ch)target.height=ch;}if(!animation)c=limitCamera(c,w,h,mode?1:0);schedule();}
function schedule(){if(active&&!document.hidden&&!raf)raf=requestAnimationFrame(draw);}
function flatDraw(){const s=fit(w,h)*c.z,lat=flatLat(c.lat,s,h),cx=w/2-(c.lon+180)*s,cy=h/2-(90-lat)*s;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#142c3c';ctx.fillRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(w/2-180*s,h/2-(90-lat)*s,360*s,180*s);ctx.clip();ctx.fillStyle='#779083';ctx.strokeStyle='#a1b5a4';for(let i=-1;i<=1;i++){ctx.save();ctx.translate(cx+i*360*s,cy);ctx.scale(s,s);ctx.fill(land,'evenodd');ctx.lineWidth=.65/s;ctx.stroke(land);ctx.restore();}ctx.restore();}
async function loadPolitical(){
 if(political||politicalLoading||performance.now()<politicalRetryAt)return;
 politicalLoading=true;
 try{const response=await fetch('./countries.json?v=0.0.12');if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(typeof data.path!=='string'||!Array.isArray(data.labels))throw Error('Invalid political data');political={path:new Path2D(data.path),labels:data.labels};schedule();}
 catch(e){politicalRetryAt=performance.now()+5000;console.warn('Political layer:',e);}
 finally{politicalLoading=false;}
}
function drawPolitical(){
 if(!political){loadPolitical();return;}
 const s=fit(w,h)*c.z,lat=flatLat(c.lat,s,h),cx=w/2-(c.lon+180)*s,cy=h/2-(90-lat)*s;
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.beginPath();ctx.rect(0,Math.max(0,cy),w,Math.min(h,cy+180*s)-Math.max(0,cy));ctx.clip();
 ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='rgba(28,48,44,.68)';
 for(let i=-1;i<=1;i++){ctx.save();ctx.translate(cx+i*360*s,cy);ctx.scale(s,s);ctx.lineWidth=.72/s;ctx.stroke(political.path);ctx.restore();}
 ctx.font='400 10px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#203a34';ctx.strokeStyle='rgba(174,194,177,.85)';ctx.lineWidth=2;const used=[];
 for(const p of political.labels){
  if(c.z<labelZoom(p.area))continue;
  const x0=cx+p.x*s,y=cy+p.y*s;
  if(y<16||y>h-16)continue;
  const tw=ctx.measureText(p.name).width;
  for(let i=-1;i<=1;i++){const x=x0+i*360*s;
   const box={x:x-tw/2-5,y:y-8,w:tw+10,h:16};
   if(box.x<5||box.x+box.w>w-5||used.some(b=>intersects(b,box)))continue;
   if(intersects(box,{x:w-68,y:Math.max(0,h-260),w:68,h:260})||intersects(box,{x:0,y:0,w:w,h:25})||intersects(box,{x:0,y:h-25,w:190,h:25}))continue;
   if(p.area<1000000&&tw>s*Math.sqrt(p.area/12364)*1.45)continue;
   ctx.strokeText(p.name,x,y);ctx.fillText(p.name,x,y);used.push(box);
  }
 }
 ctx.restore();
}
function globeDraw(g,moving){
 const {bw,bh}=qualitySize(w,h,dpr,moving);
 if(!buffer||buffer.canvas.width!==bw||buffer.canvas.height!==bh){
  const off=document.createElement('canvas');off.width=bw;off.height=bh;const oc=off.getContext('2d',{alpha:false});buffer={canvas:off,ctx:oc,image:oc.createImageData(bw,bh)};
 }
 renderGlobe(buffer.image.data,bw,bh,texture.data,texture.width,texture.height,w,h,c,g,!moving);
 buffer.ctx.putImageData(buffer.image,0,0);
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(buffer.canvas,0,0,w,h);
}
function clearRefine(){if(refineTimer){clearTimeout(refineTimer);refineTimer=0;}}
function motion(){motionUntil=performance.now()+140;clearRefine();}
function refineLater(){clearRefine();if(active&&!document.hidden&&needsRefine&&!animation&&!fingers.size)refineTimer=setTimeout(()=>{refineTimer=0;schedule();},Math.max(0,motionUntil-performance.now())+15);}
function draw(now){
 raf=0;if(!active||!ctx||!w||!h||!land)return;const t=performance.now();
 if(animation){const p=clamp((now-animation.start)/animation.duration,0,1),e=smooth(0,1,p);weight=lerp(animation.from,animation.to,e);c.z=lerp(animation.zoomFrom,animation.zoomTo,e);if(p===1){animation=null;c=limitCamera(c,w,h,mode?1:0);}}
 const g=currentG(),moving=Boolean(animation||fingers.size||performance.now()<motionUntil);if(g>.0001&&texture){globeDraw(g,moving);needsRefine=moving;}else{flatDraw();if(politicalVisible(c.z,g))drawPolitical();needsRefine=false;clearRefine();}
 by('map-zoom').textContent=c.z.toFixed(1)+'×';by('map-mode').textContent=g>.96?'Глобус':g>.0001?'Перехід':mode?'Глобус · карта':'Карта';by('map-paint').textContent=(performance.now()-t).toFixed(1)+' мс';message.hidden=true;if(animation)schedule();else if(needsRefine&&!fingers.size)refineLater();
}
async function load(){if(land||loading)return;if(!ctx||typeof Path2D==='undefined'){message.textContent='Canvas недоступний';return;}loading=true;view.disabled=true;message.hidden=false;message.textContent='Завантаження карти…';try{const response=await fetch('./land.json?v=0.0.8');if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(typeof data.path!=='string'||!data.path.length)throw Error('Invalid map');land=new Path2D(data.path);view.disabled=false;schedule();}catch(e){message.textContent='Не вдалося завантажити карту. Відкрий гру повторно.';}finally{loading=false;}}
function toggle(){
 if(!land)return;clearRefine();motionUntil=0;if(!mode&&!initTexture())return;
 mode=!mode;view.setAttribute('aria-pressed',String(mode));view.setAttribute('aria-label',mode?'Повернути плоску карту':'Увімкнути вигляд глобуса');view.title=mode?'Плоска карта':'Глобус';by('map-view-text').textContent=mode?'Карта':'Глобус';
 const zoomTo=mode?1:c.z;
 if(reduced.matches){weight=mode?1:0;c.z=zoomTo;animation=null;c=limitCamera(c,w,h,weight);}else animation={from:weight,to:mode?1:0,zoomFrom:c.z,zoomTo,start:performance.now(),duration:380};schedule();
}
function stopAnimation(){if(animation){weight=animation.to;animation=null;}}
function activate(id){active=id==='new';fingers.clear();clearRefine();motionUntil=0;if(active){size();load();schedule();}else if(raf){cancelAnimationFrame(raf);raf=0;}}
function point(e){const r=field.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
function middle(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function pan(dx,dy){stopAnimation();const g=currentG(),degrees=lerp(1/(fit(w,h)*c.z),180/(Math.PI*radius(w,h,g)),g);c=limitCamera({z:c.z,lon:c.lon-dx*degrees,lat:c.lat+dy*degrees},w,h,mode?1:0);}
function zoom(a,b,f){if(!w||!h||!Number.isFinite(f)||f<=0)return;stopAnimation();const old=c.z,z=clamp(old*f,1,16),s0=fit(w,h)*old,s1=fit(w,h)*z,g=currentG(),anchor=1-g;const lon=c.lon+((a.x-w/2)/s0-(b.x-w/2)/s1)*anchor;const lat=c.lat+(-(a.y-h/2)/s0+(b.y-h/2)/s1)*anchor;c=limitCamera({z,lon,lat},w,h,mode?1:0);if(g>.01)pan((b.x-a.x)*g,(b.y-a.y)*g);schedule();}
field.addEventListener('pointerdown',e=>{if(!active||!w||fingers.size>=2)return;clearRefine();fingers.set(e.pointerId,point(e));try{field.setPointerCapture(e.pointerId);}catch(_){}});
field.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;motion();const before=[...fingers.values()];fingers.set(e.pointerId,point(e));const after=[...fingers.values()];if(after.length===1){pan(after[0].x-before[0].x,after[0].y-before[0].y);schedule();}else{const d=dist(...before);if(d>1)zoom(middle(...before),middle(...after),dist(...after)/d);}});
for(const e of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(e,event=>{if(fingers.delete(event.pointerId)&&!fingers.size&&needsRefine){motion();refineLater();}});
field.addEventListener('wheel',e=>{if(!w)return;e.preventDefault();motion();const p=point(e);zoom(p,p,Math.exp(-e.deltaY*.0015));},{passive:false});
function center(f){motion();const p={x:w/2,y:h/2};zoom(p,p,f);}
view.onclick=toggle;by('map-plus').onclick=()=>center(1.4);by('map-minus').onclick=()=>center(1/1.4);by('map-reset').onclick=reset;
window.addEventListener('game:screen',e=>activate(e.detail));window.addEventListener('resize',size);if(window.ResizeObserver)new ResizeObserver(size).observe(field);
document.addEventListener('visibilitychange',()=>{fingers.clear();clearRefine();if(document.hidden){if(raf){cancelAnimationFrame(raf);raf=0;}}else if(active){size();schedule();}});
})();