(function(){'use strict';
const MAX_ZOOM=256;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrap=x=>((x+180)%360+360)%360-180;
const fit=(w,h)=>Math.min(w/360,h/180);
const strength=(z,mode)=>mode*(1-smooth(1,3,z));
const flatLat=(lat,s,h)=>{const limit=Math.max(0,90-h/(2*s));return clamp(lat,-limit,limit);};
const radius=(w,h,g)=>lerp(Math.hypot(w,h)*.55,Math.min(w,h)*.43,g);
function limitCamera(c,w,h,mode){const z=clamp(c.z,1,MAX_ZOOM),g=strength(z,mode);return {z,lon:wrap(c.lon),lat:clamp(c.lat,lerp(flatLat(-90,fit(w,h)*z,h),-85,g),lerp(flatLat(90,fit(w,h)*z,h),85,g))};}
function visibleCopies(cx,s,w){const span=360*s,first=Math.ceil((-cx-span)/span),last=Math.floor((w-cx)/span);const out=[];for(let i=first;i<=last;i++)out.push(i);return out;}
function scaleBar(w,s,lat){const kmPerPx=111.195*Math.cos(lat*Math.PI/180)/s,target=Math.min(80,w*.22)*kmPerPx;if(!Number.isFinite(target)||target<=0)return null;const p=10**Math.floor(Math.log10(target));const km=[5,2,1].map(n=>n*p).find(n=>n<=target)||p/2;return {km,px:km/kmPerPx};}

function detailVisible(z,g){return z>=3&&g<=.0001;}
function bboxVisible(b,s,cx,cy,w,h){return cx+b[2]*s>=-2&&cx+b[0]*s<=w+2&&cy+b[3]*s>=-2&&cy+b[1]*s<=h+2;}
function politicalVisible(z,g){return z>=3&&g<=.0001;}
function labelStyle(z,area){const min=labelZoom(area),end=clamp(35*Math.sqrt(Math.max(1000,area)/100000),22,64),fadeStart=end*.68;return {size:clamp(10+5.8*Math.log2(Math.max(1,z/min)),10,24),alpha:1-smooth(fadeStart,end,z)};}
function labelZoom(area){return area>=1000000?3:area>=250000?3.5:area>=70000?4.5:area>=20000?6:8;}
function intersects(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}
function pointInRing(x,y,r){let inside=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const ax=r[i],ay=r[i+1],bx=r[j],by=r[j+1];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;}return inside;}
function pointInPolygon(x,y,p){return pointInRing(x,y,p[0])&&!p.slice(1).some(r=>pointInRing(x,y,r));}
function prepareCountries(records){return records.map(record=>({...record,polygons:record.polygons.map(rings=>{let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(let i=0;i<rings[0].length;i+=2){minX=Math.min(minX,rings[0][i]);maxX=Math.max(maxX,rings[0][i]);minY=Math.min(minY,rings[0][i+1]);maxY=Math.max(maxY,rings[0][i+1]);}return {rings,minX,minY,maxX,maxY};})}));}
function findCountry(records,x,y){for(const record of records)for(const p of record.polygons){if(x>=p.minX&&x<=p.maxX&&y>=p.minY&&y<=p.maxY&&pointInPolygon(x,y,p.rings))return record;}return null;}
function labelOffsets(z){return z>=6?[[0,0],[0,-14],[0,14],[-22,0],[22,0],[-24,-14],[24,-14],[-24,14],[24,14]]:[[0,0],[0,-13],[0,13]];}
function qualitySize(w,h,dpr,moving){
 const profile=window.MapQuality?.profile(),cap=moving?(profile?.moving??360):(profile?.still??800), factor=Math.min(moving?1:dpr,cap/Math.max(w,h));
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
const by=id=>document.getElementById(id),mon=window.GameMonitor;
const field=by('map-field'),canvas=by('world-canvas'),message=by('map-message'),view=by('map-view'),ctx=canvas.getContext('2d',{alpha:false}),fingers=new Map();
let active=false,loading=false,land=null,w=0,h=0,dpr=1,c={z:1,lon:0,lat:0},raf=0,mode=false,weight=0,animation=null,texture=null,buffer=null,refineTimer=0,motionUntil=0,needsRefine=false,political=null,politicalLoading=false,politicalRetryAt=0,labelHits=[],selectedCountry=null,tap=null,detail=null,detailLoading=false,detailRetryAt=0;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
let globalTerrain=null,globalTerrainLoading=false,globalTerrainRetry=0;
function requestGlobalTerrain(){if(!terrainLayers.relief||!land||globalTerrain||globalTerrainLoading||performance.now()<globalTerrainRetry||!window.TerrainTiles?.available)return;globalTerrainLoading=true;mon?.status('Глобальний рельєф','Завантаження');window.TerrainTiles.worldTexture().then(img=>{globalTerrain=img;window.MapStartup?.mark('terrainReady');texture=null;if(mode||weight>0)initTexture();mon?.status('Глобальний рельєф','Готово','2048×1024');mon?.status('Природні зони',window.WorldBiomes?.ready()?'Готово':'Недоступно',window.WorldBiomes?.ready()?'NASA Earth Observatory · Blue Marble':'Резервна палітра висот');const st=window.TerrainCache?.stats();if(st)mon?.status('Terrain Cache','Активний',st.hits+' кеш · '+st.misses+' промахів');schedule();}).catch(e=>{globalTerrainRetry=performance.now()+30000;mon?.status('Глобальний рельєф','Помилка',e.message);}).finally(()=>globalTerrainLoading=false);}
function paintOcean(k,W,H){const g=k.createLinearGradient(0,0,0,H);g.addColorStop(0,'#1c3949');g.addColorStop(.48,'#163746');g.addColorStop(1,'#122c3e');k.fillStyle=g;k.fillRect(0,0,W,H);}
function initTexture(){
 if(texture)return true;
 try{
  const tc=document.createElement('canvas');tc.width=2048;tc.height=1024;const tctx=tc.getContext('2d',{willReadFrequently:true});
  paintOcean(tctx,2048,1024);tctx.scale(2048/360,2048/360);tctx.fillStyle='#779083';tctx.fill(land,'evenodd');if(globalTerrain&&terrainLayers.relief){tctx.save();tctx.clip(land,'evenodd');tctx.drawImage(globalTerrain,0,0,360,180);tctx.restore();}tctx.strokeStyle='#a1b5a4';tctx.lineWidth=.25;tctx.stroke(land);
  texture=tctx.getImageData(0,0,2048,1024);mon?.status('Глобус','Готово','2048×1024');return true;
 }catch(e){mon?.status('Глобус','Помилка',e.message);console.warn('Globe texture:',e);by('map-mode').textContent='Помилка глобуса';return false;}
}
function currentG(){return strength(c.z,weight);}
function reset(){window.MapPreload?.reset();window.MapCamera?.reset();clearRefine();motionUntil=0;stopAnimation();c={z:1,lon:0,lat:0};schedule();}
function size(){if(!active)return;const r=field.getBoundingClientRect();if(!r.width||!r.height)return;w=r.width;h=r.height;dpr=Math.min(window.devicePixelRatio||1,2);const cw=Math.round(w*dpr),ch=Math.round(h*dpr);for(const target of [canvas]){if(target.width!==cw)target.width=cw;if(target.height!==ch)target.height=ch;}if(!animation)c=limitCamera(c,w,h,mode?1:0);schedule();}
function schedule(){if(active&&!document.hidden)raf=window.MapRender?window.MapRender.schedule(raf,draw):raf||requestAnimationFrame(draw);}
async function loadDetail(){
 if(detail||detailLoading||performance.now()<detailRetryAt)return;
 detailLoading=true;const start=performance.now();mon?.status('Детальна географія','Завантаження');
 try{
  const files=await Promise.all(['detail-land.json','detail-borders.json','detail-countries.json'].map(async name=>{const r=await fetch('./'+name+'?v=0.0.16');if(!r.ok)throw Error(name+' HTTP '+r.status);const raw=await r.text();return {data:JSON.parse(raw),bytes:new Blob([raw]).size};}));
  const [a,b,country]=files.map(f=>f.data);if(!Array.isArray(a.entries)||!Array.isArray(b.entries)||!Array.isArray(country.countries))throw Error('Invalid detail data');
  detail={land:a.entries,borders:b.entries,countries:prepareCountries(country.countries)};
  mon?.status('Детальна географія','Готово',Math.round(files.reduce((n,f)=>n+f.bytes,0)/1024)+' КіБ · '+Math.round(performance.now()-start)+' мс');schedule();
 }catch(e){detailRetryAt=performance.now()+5000;mon?.status('Детальна географія','Помилка',e.message);console.warn('Detail layer:',e);}
 finally{detailLoading=false;}
}
function drawDetail(entries,s,cx,cy,fill){
 for(const i of visibleCopies(cx,s,w)){
  const x=cx+i*360*s;ctx.save();ctx.translate(x,cy);ctx.scale(s,s);
  for(const entry of (window.MapGeometry?.query(entries,s,x,cy,w,h)||entries)){if(!bboxVisible(entry.b,s,x,cy,w,h))continue;if(!entry.path)entry.path=new Path2D(entry.p);
   if(fill){ctx.fill(entry.path,'evenodd');ctx.lineWidth=.65/s;ctx.stroke(entry.path);}
   else{ctx.lineWidth=.72/s;ctx.setLineDash(entry.d?[3/s,3/s]:[]);ctx.stroke(entry.path);}
  }ctx.restore();
 }
}
function useDetail(){return detail&&detailVisible(c.z,currentG());}
mon?.status('Детальна географія','Очікує','від 3×');
function flatDraw(){const s=fit(w,h)*c.z,lat=flatLat(c.lat,s,h),cx=w/2-(c.lon+180)*s,cy=h/2-(90-lat)*s;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#142c3c';ctx.fillRect(0,0,w,h);paintOcean(ctx,w,h);ctx.save();ctx.beginPath();ctx.rect(w/2-180*s,h/2-(90-lat)*s,360*s,180*s);ctx.clip();ctx.fillStyle='#779083';ctx.strokeStyle='#a1b5a4';ctx.lineJoin='round';ctx.lineCap='round';if(useDetail()){drawDetail(detail.land,s,cx,cy,true);}else for(const i of visibleCopies(cx,s,w)){ctx.save();ctx.translate(cx+i*360*s,cy);ctx.scale(s,s);ctx.fill(land,'evenodd');ctx.lineWidth=.65/s;ctx.stroke(land);ctx.restore();}ctx.restore();}
async function loadPolitical(){
 if(political||politicalLoading||performance.now()<politicalRetryAt)return;
 politicalLoading=true;mon?.status('Політичний шар','Завантаження');const started=performance.now();
 try{const response=await fetch('./countries.json?v=0.0.13');if(!response.ok)throw Error('HTTP '+response.status);const raw=await response.text(),data=JSON.parse(raw);if(typeof data.path!=='string'||!Array.isArray(data.labels)||!Array.isArray(data.countries))throw Error('Invalid political data');political={path:new Path2D(data.path),labels:data.labels,countries:prepareCountries(data.countries)};mon?.status('Політичний шар','Готово',Math.round(new Blob([raw]).size/1024)+' КіБ · '+Math.round(performance.now()-started)+' мс');mon?.status('Картки держав','Готово',String(political.countries.length));schedule();}
 catch(e){politicalRetryAt=performance.now()+5000;mon?.status('Політичний шар','Помилка',e.message);console.warn('Political layer:',e);}
 finally{politicalLoading=false;}
}
function mapTransform(){const s=fit(w,h)*c.z,lat=flatLat(c.lat,s,h);return {s,cx:w/2-(c.lon+180)*s,cy:h/2-(90-lat)*s};}
function closeCountry(){selectedCountry=null;by('country-card').hidden=true;}
function showCountry(id){const p=political?.countries.find(r=>r.id===id);if(!p)return;selectedCountry=p.id;by('country-name').textContent=p.name;by('country-id').textContent=p.id;by('hud-close').click();by('country-card').hidden=false;}
function selectAt(p){if(!political||!politicalVisible(c.z,currentG()))return;const label=labelHits.find(b=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h);if(label){showCountry(label.id);return;}const {s,cx,cy}=mapTransform(),y=(p.y-cy)/s,x=(((p.x-cx)/s)%360+360)%360;const hit=findCountry(useDetail()?detail.countries:political.countries,x,y);if(hit)showCountry(hit.id);else closeCountry();}
function drawPolitical(){
 labelHits=[];
 if(!political){loadPolitical();return;}
 const {s,cx,cy}=mapTransform();
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.beginPath();ctx.rect(0,Math.max(0,cy),w,Math.max(0,Math.min(h,cy+180*s)-Math.max(0,cy)));ctx.clip();
 ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='rgba(28,48,44,.68)';
 if(terrainLayers.borders&&useDetail()){drawDetail(detail.borders,s,cx,cy,false);}else if(terrainLayers.borders)for(const i of visibleCopies(cx,s,w)){ctx.save();ctx.translate(cx+i*360*s,cy);ctx.scale(s,s);ctx.lineWidth=.72/s;ctx.stroke(political.path);ctx.restore();}
 ctx.font='400 10px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#203a34';ctx.strokeStyle='rgba(174,194,177,.85)';ctx.lineWidth=2;const used=[];
 const blocks=[{x:w-68,y:Math.max(0,h-260),w:68,h:260},{x:0,y:0,w,h:25},{x:0,y:h-25,w:190,h:25}];
 const labels=political.labels.filter(p=>c.z>=labelZoom(p.area));
 // Small countries get first placement at regional zoom; the large countries still use free space.
 if(c.z>=6)labels.sort((a,b)=>a.area-b.area);
 for(const p of labels){
  const x0=cx+p.x*s,y0=cy+p.y*s;if(y0<0||y0>h)continue;
  const style=labelStyle(c.z,p.area);if(style.alpha<=.025)continue;ctx.globalAlpha=style.alpha;ctx.font='500 '+style.size.toFixed(2)+'px system-ui, sans-serif';ctx.lineWidth=Math.max(2,style.size*.15);const tw=ctx.measureText(p.name).width,th=style.size+5;
  for(let i=-1;i<=1;i++){const anchor=x0+i*360*s;if(anchor<0||anchor>w)continue;
   for(const [ox,oy] of labelOffsets(c.z)){const dx=ox*style.size/10,dy=oy*style.size/10,x=anchor+dx,y=y0+dy,box={x:x-tw/2-3,y:y-th/2,w:tw+6,h:th,id:p.code};
    if(box.x<3||box.x+box.w>w-3||box.y<3||box.y+box.h>h-3||used.some(b=>intersects(b,box))||blocks.some(b=>intersects(b,box)))continue;
    if(dx||dy){ctx.save();ctx.strokeStyle='rgba(36,59,53,.65)';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(anchor,y0);ctx.lineTo(x,y);ctx.stroke();ctx.restore();}
    ctx.strokeText(p.name,x,y);ctx.fillText(p.name,x,y);used.push(box);if(style.alpha>.2)labelHits.push(box);break;
   }
  }
 }
 ctx.restore();
}
function globeDraw(g,moving){
 const {bw,bh}=qualitySize(w,h,dpr,moving);
 if(!buffer||buffer.canvas.width!==bw||buffer.canvas.height!==bh){
  const off=document.createElement('canvas');off.width=bw;off.height=bh;const oc=off.getContext('2d',{alpha:false});buffer={canvas:off,ctx:oc,image:oc.createImageData(bw,bh)};window.MapRender?.invalidateGlobe();
 }
 const key=[bw,bh,w,h,c.z,c.lon,c.lat,g,moving].join(':');if(!window.MapRender||window.MapRender.globeNeedsRender(texture,key)){renderGlobe(buffer.image.data,bw,bh,texture.data,texture.width,texture.height,w,h,c,g,!moving);buffer.ctx.putImageData(buffer.image,0,0);window.MapRender?.globeRendered(texture,key);}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(buffer.canvas,0,0,w,h);
}
function clearRefine(){if(refineTimer){clearTimeout(refineTimer);refineTimer=0;}}
function motion(){motionUntil=performance.now()+140;clearRefine();}
function refineLater(){clearRefine();if(active&&!document.hidden&&needsRefine&&!animation&&!fingers.size)refineTimer=setTimeout(()=>{refineTimer=0;schedule();},Math.max(0,motionUntil-performance.now())+15);}
function setRenderValue(el,prop,value){if(window.MapRender)window.MapRender.set(el,prop,value);else if(el[prop]!==value)el[prop]=value;}
function draw(now){
 raf=0;if(!active||!ctx||!w||!h||!land)return;const t=performance.now();
 if(animation){const p=clamp((now-animation.start)/animation.duration,0,1),e=smooth(0,1,p);weight=lerp(animation.from,animation.to,e);c.z=lerp(animation.zoomFrom,animation.zoomTo,e);if(p===1){animation=null;c=limitCamera(c,w,h,mode?1:0);}}
 requestGlobalTerrain();const g=currentG();if(!politicalVisible(c.z,g)){labelHits=[];if(selectedCountry)closeCountry();}const moving=Boolean(animation||fingers.size||performance.now()<motionUntil);if(g>.0001&&texture){globeDraw(g,moving);needsRefine=moving;}else{if(c.z>=2&&!detail)loadDetail();flatDraw();window.MapStartup?.mark('firstMapFrame');drawGlobalTerrain();terrainDraw();drawMeshTerrain(moving);drawTerrainOverlays();drawOblasts();if(politicalVisible(c.z,g))drawPolitical();needsRefine=moving;if(!moving)clearRefine();}
 const ruler=by('map-scale');const bar=g<=.0001?scaleBar(w,fit(w,h)*c.z,flatLat(c.lat,fit(w,h)*c.z,h)):null;ruler.hidden=!bar;if(bar){by('map-scale-line').style.width=bar.px+'px';by('map-scale-text').textContent=bar.km>=1?bar.km+' км':Math.round(bar.km*1000)+' м';}setRenderValue(by('map-plus'),'disabled',c.z>=MAX_ZOOM-1e-6);setRenderValue(by('map-minus'),'disabled',c.z<=1+1e-6);setRenderValue(by('map-zoom'),'textContent',c.z.toFixed(1)+'×');by('map-mode').textContent=g>.96?'Глобус':g>.0001?'Перехід':mode?'Глобус · карта':'Карта';const ms=performance.now()-t;window.MapQuality?.record(ms,moving);by('map-paint').textContent=ms.toFixed(1)+' мс';mon?.record(ms,{bytes:canvas.width*canvas.height*4+(texture?.data.byteLength||0)+(buffer?buffer.image.data.byteLength+buffer.canvas.width*buffer.canvas.height*4:0),canvas:canvas.width+'×'+canvas.height,mode:by('map-mode').textContent+' · '+c.z.toFixed(1)+'×'+(useDetail()?' · 1:50m':' · 1:110m'),labels:labelHits.length,countries:political?.countries.length||0});message.hidden=true;if(animation)schedule();else if(needsRefine&&!fingers.size)refineLater();
}
async function load(){if(land||loading)return;if(!ctx||typeof Path2D==='undefined'){mon?.status('Карта суші','Помилка','Canvas недоступний');message.textContent='Canvas недоступний';return;}loading=true;mon?.status('Карта суші','Завантаження');const started=performance.now();view.disabled=true;message.hidden=false;message.textContent='Завантаження карти…';try{const raw=window.MapStartup?await window.MapStartup.take('./land.json?v=0.0.8'):await fetch('./land.json?v=0.0.8').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.text();}),data=JSON.parse(raw);if(typeof data.path!=='string'||!data.path.length)throw Error('Invalid map');land=new Path2D(data.path);window.MapStartup?.mark('geometryReady');mon?.status('Карта суші','Готово',Math.round(new Blob([raw]).size/1024)+' КіБ · '+Math.round(performance.now()-started)+' мс');view.disabled=false;schedule();}catch(e){mon?.status('Карта суші','Помилка',e.message);message.textContent='Не вдалося завантажити карту. Відкрий гру повторно.';}finally{loading=false;}}
function toggle(){
 if(!land)return;closeCountry();clearRefine();motionUntil=0;if(!mode&&!initTexture())return;
 mode=!mode;view.setAttribute('aria-pressed',String(mode));view.setAttribute('aria-label',mode?'Повернути плоску карту':'Увімкнути вигляд глобуса');view.title=mode?'Плоска карта':'Глобус';by('map-view-text').textContent=mode?'Карта':'Глобус';
 const zoomTo=mode?1:c.z;
 if(reduced.matches){weight=mode?1:0;c.z=zoomTo;animation=null;c=limitCamera(c,w,h,weight);}else animation={from:weight,to:mode?1:0,zoomFrom:c.z,zoomTo,start:performance.now(),duration:380};schedule();
}
function stopAnimation(){if(animation){weight=animation.to;animation=null;}}
function activate(id){active=id==='new';tap=null;if(!active)closeCountry();fingers.clear();clearRefine();motionUntil=0;if(active){size();load();schedule();}else if(raf){cancelAnimationFrame(raf);raf=0;}}
function point(e){const r=field.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
function middle(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function pan(dx,dy){stopAnimation();const g=currentG(),degrees=lerp(1/(fit(w,h)*c.z),180/(Math.PI*radius(w,h,g)),g);c=limitCamera({z:c.z,lon:c.lon-dx*degrees,lat:c.lat+dy*degrees},w,h,mode?1:0);}
function zoom(a,b,f){if(!w||!h||!Number.isFinite(f)||f<=0)return;stopAnimation();const old=c.z,z=clamp(old*f,1,MAX_ZOOM),s0=fit(w,h)*old,s1=fit(w,h)*z,g=currentG(),anchor=1-g;const lon=c.lon+((a.x-w/2)/s0-(b.x-w/2)/s1)*anchor;const lat=c.lat+(-(a.y-h/2)/s0+(b.y-h/2)/s1)*anchor;c=limitCamera({z,lon,lat},w,h,mode?1:0);if(g>.01)pan((b.x-a.x)*g,(b.y-a.y)*g);schedule();}
field.addEventListener('pointerdown',e=>{if(!active||!w||fingers.size>=2)return;clearRefine();const p=point(e);tap=fingers.size===0?{id:e.pointerId,x:p.x,y:p.y,t:performance.now()}:null;fingers.set(e.pointerId,p);try{field.setPointerCapture(e.pointerId);}catch(_){}});
field.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;const next=point(e);if(tap&&Math.hypot(next.x-tap.x,next.y-tap.y)>8)tap=null;motion();const before=[...fingers.values()];fingers.set(e.pointerId,next);const after=[...fingers.values()];if(after.length===1){pan(after[0].x-before[0].x,after[0].y-before[0].y);schedule();}else{const d=dist(...before);if(d>1)zoom(middle(...before),middle(...after),dist(...after)/d);}});
for(const e of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(e,event=>{if(e==='pointerup'&&tap&&tap.id===event.pointerId&&performance.now()-tap.t<450&&fingers.size===1){const p=point(event);if(Math.hypot(p.x-tap.x,p.y-tap.y)<=8)selectAt(p);}tap=null;if(fingers.delete(event.pointerId)&&!fingers.size&&needsRefine){motion();refineLater();}});
field.addEventListener('wheel',e=>{if(!w)return;e.preventDefault();motion();const p=point(e);zoom(p,p,(window.MapCamera?.wheel(e.deltaY,e.deltaMode,h)??Math.exp(-e.deltaY*.0015)));},{passive:false});
function center(f){motion();const p={x:w/2,y:h/2};zoom(p,p,f);}
by('country-close').onclick=closeCountry;document.querySelectorAll('[data-hud]').forEach(b=>b.addEventListener('click',closeCountry));view.onclick=toggle;by('map-plus').onclick=()=>center(1.6);by('map-minus').onclick=()=>center(1/1.6);by('map-reset').onclick=reset;


const terrainLayers={relief:true,forest:true,rivers:true,grid:false,borders:true,oblasts:true};


const REGIONS={BGR:{name:'Болгарія',lon:25.3,lat:42.7,z:48,left:22,top:44.5,spanX:7,spanY:3.5},UKR:{name:'Україна',lon:31.2,lat:49.0,z:19,left:21.5,top:52.6,spanX:19,spanY:8.5}};const regionalCache=new Map(),regionalPending=new Set(),regionalRetry=new Map(),regionalStatus=new Map();let oblasts=null,oblastLoading=false,oblastFailed=false;
function geoCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function loadGeoImage(url){return new Promise((resolve,reject)=>{const img=new Image();img.crossOrigin='anonymous';const timer=setTimeout(()=>{img.onload=null;img.onerror=null;reject(Error('Timeout'));},25000);img.onload=()=>{clearTimeout(timer);resolve(img);};img.onerror=()=>{clearTimeout(timer);reject(Error('Image unavailable'));};img.src=url;});}
async function buildRealTerrain(bg,regionId){
 const bounds=REGIONS[regionId],{left,top,spanX,spanY}=bounds,W=regionId==='UKR'?1600:1400,H=regionId==='UKR'?716:700;
 const out={...bounds,bg,relief:geoCanvas(W,H),forest:geoCanvas(W,H),rivers:geoCanvas(W,H)};
 const mask=new Path2D();for(const poly of bg.polygons)for(const ring of poly.rings){for(let i=0;i<ring.length;i+=2){const x=(ring[i]-180-left)/spanX*W,y=(top-(90-ring[i+1]))/spanY*H;i?mask.lineTo(x,y):mask.moveTo(x,y);}mask.closePath();}
 const clip=c=>{const k=c.getContext('2d');const m=geoCanvas(W,H),q=m.getContext('2d');q.fillStyle='#fff';q.fill(mask,'evenodd');k.globalCompositeOperation='destination-in';k.drawImage(m,0,0);k.globalCompositeOperation='source-over';};
 async function elevation(){
  const z=regionId==='UKR'?7:8,N=2**z*256,px=lon=>(lon+180)/360*N,py=lat=>(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*N;
  const x0=Math.floor(px(left)/256),x1=Math.floor(px(left+spanX)/256),y0=Math.floor(py(top)/256),y1=Math.floor(py(top-spanY)/256),mosaic=geoCanvas((x1-x0+1)*256,(y1-y0+1)*256),k=mosaic.getContext('2d',{willReadFrequently:true});
  const jobs=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)jobs.push([x,y]);
  for(let i=0;i<jobs.length;i+=6)await Promise.all(jobs.slice(i,i+6).map(async ([x,y])=>{const img=await loadGeoImage('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+z+'/'+x+'/'+y+'.png');k.drawImage(img,(x-x0)*256,(y-y0)*256);}));
  const mw=mosaic.width,mh=mosaic.height,raw=k.getImageData(0,0,mw,mh).data,dem=new Float32Array(W*H);
  const h=(x,y)=>{const i=(Math.max(0,Math.min(mh-1,y))*mw+Math.max(0,Math.min(mw-1,x)))*4;return raw[i]*256+raw[i+1]+raw[i+2]/256-32768;};
  for(let y=0;y<H;y++){const v=py(top-y/H*spanY)-y0*256-.5,b=Math.floor(v),t=v-b;for(let x=0;x<W;x++){const u=px(left+x/W*spanX)-x0*256-.5,a=Math.floor(u),f=u-a;dem[y*W+x]=lerp(lerp(h(a,b),h(a+1,b),f),lerp(h(a,b+1),h(a+1,b+1),f),t);}}
  const c=out.relief.getContext('2d'),im=c.createImageData(W,H),palette=[[0,[174,185,142]],[200,[158,173,124]],[600,[153,159,115]],[1200,[162,148,118]],[2000,[159,147,133]],[2600,[193,187,172]],[3000,[222,218,206]]];
  const sample=(x,y)=>dem[Math.max(0,Math.min(H-1,y))*W+Math.max(0,Math.min(W-1,x))];
  for(let y=0;y<H;y++){const mx=spanX/W*111195*Math.cos((top-y/H*spanY)*Math.PI/180),my=spanY/H*111195;for(let x=0;x<W;x++){const i=y*W+x,e=dem[i],dx=(sample(x+1,y)-sample(x-1,y))/(2*mx),dy=(sample(x,y+1)-sample(x,y-1))/(2*my),bx=(sample(x+4,y)-sample(x-4,y))/(8*mx),by=(sample(x,y+4)-sample(x,y-4))/(8*my);
  const nx=-dx*7.5,ny=-dy*7.5,bnx=-bx*5,bny=-by*5,light=(nx*-.55+ny*-.55+.628)/Math.hypot(nx,ny,1),broad=(bnx*-.55+bny*-.55+.628)/Math.hypot(bnx,bny,1);
  const surrounding=(sample(x-5,y)+sample(x+5,y)+sample(x,y-5)+sample(x,y+5))*.25,occlusion=clamp((surrounding-e)/90,0,1)*18,ridge=clamp((e-surrounding)/120,0,1)*9;
  const shade=clamp((light-.628)*95+(broad-.628)*48-occlusion+ridge,-85,55),grain=((Math.imul(i+1,2654435761)>>>24)/255-.5)*5;
  let j=1;while(j<palette.length-1&&e>palette[j][0])j++;const a=palette[j-1],b=palette[j],t=clamp((e-a[0])/(b[0]-a[0]),0,1);for(let n=0;n<3;n++)im.data[i*4+n]=lerp(a[1][n],b[1][n],t)+shade+grain;im.data[i*4+3]=255;}}
  c.putImageData(im,0,0);clip(out.relief);out.dem=dem;
 }
 async function cover(){
  const url='https://services.terrascope.be/wms/v2?'+new URLSearchParams({SERVICE:'WMS',VERSION:'1.1.1',REQUEST:'GetMap',LAYERS:'esa-worldcover-map-10m-2021-v2_map',STYLES:'',SRS:'EPSG:4326',BBOX:[left,top-spanY,left+spanX,top].join(','),WIDTH:String(W),HEIGHT:String(H),FORMAT:'image/png',TRANSPARENT:'TRUE'});
  const img=await loadGeoImage(url),c=out.forest.getContext('2d',{willReadFrequently:true});c.drawImage(img,0,0,W,H);const im=c.getImageData(0,0,W,H),water=out.rivers.getContext('2d'),wi=water.createImageData(W,H);
  const treeMask=new Uint8Array(W*H),waterMask=new Uint8Array(W*H);
  for(let p=0;p<W*H;p++){const i=p*4,r=im.data[i],g=im.data[i+1],b=im.data[i+2],a=im.data[i+3];treeMask[p]=a>0&&r<40&&g>35&&g<130&&b<40?1:0;waterMask[p]=a>0&&r<40&&g>45&&g<125&&b>140?1:0;}
  const at=(m,x,y)=>m[Math.max(0,Math.min(H-1,y))*W+Math.max(0,Math.min(W-1,x))];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=y*W+x,i=p*4,tree=treeMask[p],wet=waterMask[p];const grain=((Math.imul(p+1,2654435761)>>>24)/255-.5)*12;
  const canopy=((Math.imul((Math.floor(x/3)+1)^Math.imul(Math.floor(y/3)+1,374761393),1274126177)>>>24)/255-.5)*17;
  const edge=(at(treeMask,x-2,y-2)-at(treeMask,x+2,y+2))*13,shade=grain+canopy+edge;
  im.data[i]=48+shade;im.data[i+1]=85+shade;im.data[i+2]=52+shade;im.data[i+3]=tree?190:0;
  if(wet){const bank=(at(waterMask,x-1,y-1)-at(waterMask,x+1,y+1))*17;wi.data[i]=57+bank+grain*.25;wi.data[i+1]=116+bank+grain*.25;wi.data[i+2]=151+bank+grain*.25;wi.data[i+3]=245;}}
  c.putImageData(im,0,0);water.putImageData(wi,0,0);clip(out.forest);clip(out.rivers);
 }
 async function riverVectors(){const response=await fetch('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_rivers_lake_centerlines.geojson');if(!response.ok)throw Error('River HTTP '+response.status);const data=await response.json(),c=out.rivers.getContext('2d');c.save();c.clip(mask,'evenodd');c.strokeStyle='#4b91b6';c.lineJoin='round';c.lineCap='round';for(const f of data.features){const g=f.geometry;if(!g)continue;const lines=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];for(const line of lines){if(!line.some(([x,y])=>x>=left-1&&x<=left+spanX+1&&y>=top-spanY-1&&y<=top+1))continue;c.beginPath();line.forEach(([lon,lat],i)=>{const x=(lon-left)/spanX*W,y=(top-lat)/spanY*H;i?c.lineTo(x,y):c.moveTo(x,y);});c.strokeStyle='rgba(43,70,69,.65)';c.lineWidth=2.8;c.stroke();c.strokeStyle='#528ca9';c.lineWidth=1.7;c.stroke();c.strokeStyle='rgba(170,208,215,.48)';c.lineWidth=.55;c.stroke();}}c.restore();}
 const results=await Promise.allSettled([elevation(),cover()]);const riverResult=await Promise.allSettled([riverVectors()]);out.results=[...results,...riverResult];return out;
}
function regionVisible(id){const b=REGIONS[id],{s,cx,cy}=mapTransform();return bboxVisible([b.left+180,90-b.top,b.left+180+b.spanX,90-b.top+b.spanY],s,cx,cy,w,h);}
function requestTerrain(bg,id){if(regionalPending.has(id)||performance.now()<(regionalRetry.get(id)||0))return;regionalPending.add(id);regionalStatus.set(id,'Завантаження');updateTerrainStatus();buildRealTerrain(bg,id).then(t=>{regionalCache.set(id,t);const names=['висоти','ліси / водойми','річки'],ok=names.filter((_,i)=>t.results[i].status==='fulfilled'),bad=names.filter((_,i)=>t.results[i].status==='rejected');regionalStatus.set(id,bad.length?'Частково: '+(ok.join(', ')||'немає даних'):'Готово');mon?.status('Географія · '+REGIONS[id].name,bad.length?'Частково':'Готово',ok.join(', '));updateTerrainStatus();schedule();}).catch(e=>{regionalRetry.set(id,performance.now()+15000);regionalStatus.set(id,'Помилка');updateTerrainStatus();}).finally(()=>regionalPending.delete(id));}
function updateTerrainStatus(){by('terrain-source-status').textContent=Object.keys(REGIONS).map(id=>REGIONS[id].name+': '+(regionalStatus.get(id)||'очікує')).join(' · ');}
async function loadOblasts(){if(oblasts||oblastLoading||oblastFailed)return;oblastLoading=true;try{const r=await fetch('https://www.geoboundaries.org/api/current/gbOpen/UKR/ADM1/');if(!r.ok)throw Error('ADM1 metadata');const m=await r.json();const g=await fetch(m.simplifiedGeometryGeoJSON||m.gjDownloadURL);if(!g.ok)throw Error('ADM1 GeoJSON');const data=await g.json();if(!Array.isArray(data.features)||data.features.length<24)throw Error('Incomplete ADM1');oblasts=data.features.map(f=>{const p=new Path2D(),polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[];for(const poly of polys)for(const ring of poly){ring.forEach(([lon,lat],i)=>i?p.lineTo(lon+180,90-lat):p.moveTo(lon+180,90-lat));p.closePath();}return {path:p,name:f.properties.shapeName};});by('oblast-status').textContent='Адміністративні одиниці: '+oblasts.length; schedule();}catch(e){oblastFailed=true;by('oblast-status').textContent='Межі областей недоступні';}finally{oblastLoading=false;}}
function drawOblasts(){if(c.z<12||!regionVisible('UKR')||!terrainLayers.oblasts)return;if(!oblasts){loadOblasts();return;}const {s,cx,cy}=mapTransform();ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.translate(cx,cy);ctx.scale(s,s);ctx.strokeStyle='rgba(48,58,50,.78)';ctx.lineWidth=1/s;for(const p of oblasts)ctx.stroke(p.path);ctx.restore();}
function terrainDraw(){if(c.z<12||!detail||performance.now()<motionUntil||fingers.size)return;for(const id of Object.keys(REGIONS)){if(!regionVisible(id))continue;const bg=detail.countries.find(r=>r.id===id);if(!bg)continue;if(!regionalCache.has(id)){if(terrainLayers.relief||terrainLayers.forest||terrainLayers.rivers)requestTerrain(bg,id);continue;}drawRegionTerrain(bg,regionalCache.get(id));}}
function drawTerrainOverlays(){if(c.z<12||!detail)return;for(const id of Object.keys(REGIONS)){const t=regionalCache.get(id);if(t&&regionVisible(id))drawRegionTerrain(t.bg,t,true);}}
function landMask(s,cx,cy){const detailed=useDetail(),source=detailed?detail.land:land;const build=()=>{const mask=new Path2D();for(const i of visibleCopies(cx,s,w)){const x=cx+i*360*s,m=new DOMMatrix([s,0,0,s,x,cy]);if(detailed){for(const e of (window.MapGeometry?.query(detail.land,s,x,cy,w,h)||detail.land)){if(!bboxVisible(e.b,s,x,cy,w,h))continue;if(!e.path)e.path=new Path2D(e.p);mask.addPath(e.path,m);}}else mask.addPath(land,m);}return mask;};return window.MapGeometry?window.MapGeometry.mask(source,[s,cx,cy,w,h].join(':'),build):build();}
function drawGlobalTerrain(){if(!globalTerrain||!terrainLayers.relief)return;const {s,cx,cy}=mapTransform();ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clip(landMask(s,cx,cy),'evenodd');for(const i of visibleCopies(cx,s,w))ctx.drawImage(globalTerrain,cx+i*360*s,cy,360*s,180*s);ctx.restore();}
function drawMeshTerrain(moving=false){if(window.MapLoading?.stats().phase==='loading')return;if(!terrainLayers.relief||!window.TerrainTiles?.available)return;const {s,cx,cy}=mapTransform();ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clip(landMask(s,cx,cy),'evenodd');window.TerrainTiles.draw(ctx,{s,cx,cy,w,h,zoom:c.z,lon:c.lon,lat:c.lat,moving,hasGlobal:Boolean(globalTerrain),onReady:schedule});ctx.restore();}
function drawRegionTerrain(bg,t,overlays=false){const {s,cx,cy}=mapTransform(),x=cx+(t.left+180)*s,y=cy+(90-t.top)*s;ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clip(landMask(s,cx,cy),'evenodd');for(const name of (overlays?['forest','rivers']:['relief']))if(terrainLayers[name]&&(name!=='relief'||!window.TerrainTiles?.available||!globalTerrain))ctx.drawImage(t[name],x,y,t.spanX*s,t.spanY*s);const p=new Path2D();for(const poly of bg.polygons)for(const ring of poly.rings){for(let i=0;i<ring.length;i+=2){const a=cx+ring[i]*s,b=cy+ring[i+1]*s;i?p.lineTo(a,b):p.moveTo(a,b);}p.closePath();}if(terrainLayers.grid){ctx.save();ctx.clip(p,'evenodd');ctx.strokeStyle='rgba(235,240,215,.3)';ctx.lineWidth=.6;const step=.1*s;ctx.beginPath();for(let i=x;i<x+t.spanX*s;i+=step){ctx.moveTo(i,y);ctx.lineTo(i,y+t.spanY*s);}for(let j=y;j<y+t.spanY*s;j+=step){ctx.moveTo(x,j);ctx.lineTo(x+t.spanX*s,j);}ctx.stroke();ctx.restore();}ctx.restore();}
document.querySelectorAll('[data-terrain]').forEach(el=>el.addEventListener('change',()=>{terrainLayers[el.dataset.terrain]=el.checked;if(el.dataset.terrain==='relief'){texture=null;if(mode||weight>0)initTexture();}schedule();}));

window.addEventListener('map:prepared',schedule);window.addEventListener('game:screen',e=>activate(e.detail));window.addEventListener('resize',size);if(window.ResizeObserver)new ResizeObserver(size).observe(field);
document.addEventListener('visibilitychange',()=>{fingers.clear();clearRefine();if(document.hidden){if(raf){cancelAnimationFrame(raf);raf=0;}}else if(active){size();schedule();}});
})();