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

const by=id=>document.getElementById(id);
const field=by('map-field'),canvas=by('world-canvas'),glCanvas=by('globe-canvas'),message=by('map-message'),view=by('map-view'),ctx=canvas.getContext('2d',{alpha:false}),fingers=new Map();
let active=false,loading=false,land=null,w=0,h=0,dpr=1,c={z:1,lon:0,lat:0},raf=0,gpu=null,mode=false,weight=0,animation=null;
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const vertex="attribute vec2 a_pos;void main(){gl_Position=vec4(a_pos,0.0,1.0);}",fragment="#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform vec2 u_size;\nuniform vec2 u_center;\nuniform float u_radius;\nuniform float u_scale;\nuniform float u_g;\nuniform sampler2D u_map;\nconst float PI=3.14159265359;\nvoid main(){\n vec2 d=gl_FragCoord.xy-u_size*0.5;\n vec2 p=d/u_radius;\n float rho=length(p);\n vec2 q=p/max(1.0,rho);\n float z=sqrt(max(0.0,1.0-dot(q,q)));\n float sl=sin(u_center.y),cl=cos(u_center.y);\n float glat=asin(clamp(z*sl+q.y*cl,-1.0,1.0));\n float glon=atan(q.x,z*cl-q.y*sl);\n vec2 flat=d/u_scale;\n float lon=u_center.x+mix(flat.x,glon,u_g);\n float lat=mix(u_center.y+flat.y,glat,u_g);\n vec2 uv=vec2(fract(lon/(2.0*PI)+0.5),clamp(0.5-lat/PI,0.0,1.0));\n vec3 base=texture2D(u_map,uv).rgb;\n float rim=1.0-smoothstep(1.0-1.6/u_radius,1.0,rho);\n float flatMask=step(abs(flat.x),PI)*step(abs(u_center.y+flat.y),PI*0.5);\n float mask=mix(flatMask,rim,smoothstep(0.0,0.24,u_g));\n float light=0.76+0.24*z+0.09*dot(q,vec2(-0.5,0.5));\n vec3 color=base*mix(1.0,light,u_g);\n vec3 background=mix(vec3(0.0784,0.1725,0.2353),vec3(0.035,0.066,0.106),u_g);\n gl_FragColor=vec4(mix(background,color,mask),1.0);\n}";
function initGPU(){
 if(gpu)return true;
 let gl;
 try{
 gl=glCanvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:false,depth:false,stencil:false})||glCanvas.getContext('experimental-webgl',{alpha:false});
 if(!gl)throw Error('WebGL unavailable');
 function shader(type,src){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;}
 const program=gl.createProgram();const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const attr=gl.getAttribLocation(program,'a_pos');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
 const texCanvas=document.createElement('canvas'),tw=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));texCanvas.width=tw;texCanvas.height=tw/2;const tc=texCanvas.getContext('2d');tc.fillStyle='#142c3c';tc.fillRect(0,0,tw,tw/2);tc.scale(tw/360,tw/360);tc.fillStyle='#779083';tc.fill(land,'evenodd');tc.strokeStyle='#a1b5a4';tc.lineWidth=.25;tc.stroke(land);
 const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texCanvas);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 if(gl.getError()!==gl.NO_ERROR)throw Error('Texture failed');
 const u={};for(const n of ['size','center','radius','scale','g','map'])u[n]=gl.getUniformLocation(program,'u_'+n);gl.uniform1i(u.map,0);gpu={gl,program,u,buffer,texture};return true;
 }catch(e){console.warn('Globe fallback:',e);view.title='Глобус недоступний на цьому пристрої';return false;}
}
function currentG(){return strength(c.z,weight);}
function reset(){c={z:1,lon:0,lat:0};schedule();}
function size(){if(!active)return;const r=field.getBoundingClientRect();if(!r.width||!r.height)return;w=r.width;h=r.height;dpr=Math.min(window.devicePixelRatio||1,2);const cw=Math.round(w*dpr),ch=Math.round(h*dpr);for(const target of [canvas,glCanvas]){if(target.width!==cw)target.width=cw;if(target.height!==ch)target.height=ch;}if(!animation)c=limitCamera(c,w,h,mode?1:0);schedule();}
function schedule(){if(active&&!document.hidden&&!raf)raf=requestAnimationFrame(draw);}
function flatDraw(){const s=fit(w,h)*c.z,lat=flatLat(c.lat,s,h),cx=w/2-(c.lon+180)*s,cy=h/2-(90-lat)*s;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#142c3c';ctx.fillRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(w/2-180*s,h/2-(90-lat)*s,360*s,180*s);ctx.clip();ctx.fillStyle='#779083';ctx.strokeStyle='#a1b5a4';for(let i=-1;i<=1;i++){ctx.save();ctx.translate(cx+i*360*s,cy);ctx.scale(s,s);ctx.fill(land,'evenodd');ctx.lineWidth=.65/s;ctx.stroke(land);ctx.restore();}ctx.restore();}
function globeDraw(g){const {gl,u,program}=gpu;const scale=fit(w,h)*c.z;const lat=lerp(flatLat(c.lat,scale,h),c.lat,g);gl.viewport(0,0,glCanvas.width,glCanvas.height);gl.useProgram(program);gl.uniform2f(u.size,glCanvas.width,glCanvas.height);gl.uniform2f(u.center,c.lon*Math.PI/180,lat*Math.PI/180);gl.uniform1f(u.radius,radius(w,h,g)*dpr);gl.uniform1f(u.scale,scale*dpr*180/Math.PI);gl.uniform1f(u.g,g);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}
function draw(now){raf=0;if(!active||!ctx||!w||!h||!land)return;const t=performance.now();if(animation){const progress=clamp((now-animation.start)/animation.duration,0,1);weight=lerp(animation.from,animation.to,smooth(0,1,progress));if(progress===1){animation=null;c=limitCamera(c,w,h,mode?1:0);}}const g=currentG();if(g>0.0001&&gpu){globeDraw(g);glCanvas.hidden=false;canvas.style.visibility='hidden';}else{flatDraw();glCanvas.hidden=true;canvas.style.visibility='visible';}by('map-zoom').textContent=c.z.toFixed(1)+'×';by('map-mode').textContent=g>.96?'Глобус':g>.0001?'Перехід':mode?'Глобус · карта':'Карта';by('map-paint').textContent=(performance.now()-t).toFixed(1)+' мс';message.hidden=true;if(animation)schedule();}
async function load(){if(land||loading)return;if(!ctx||typeof Path2D==='undefined'){message.textContent='Canvas недоступний';return;}loading=true;view.disabled=true;message.hidden=false;message.textContent='Завантаження карти…';try{const response=await fetch('./land.json?v=0.0.8');if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(typeof data.path!=='string'||!data.path.length)throw Error('Invalid map');land=new Path2D(data.path);view.disabled=false;schedule();}catch(e){message.textContent='Не вдалося завантажити карту. Відкрий гру повторно.';}finally{loading=false;}}
function toggle(){if(!land)return;if(!mode&&!initGPU()){by('map-mode').textContent='Глобус недоступний';return;}mode=!mode;view.setAttribute('aria-pressed',String(mode));view.setAttribute('aria-label',mode?'Повернути плоску карту':'Увімкнути вигляд глобуса');view.title=mode?'Плоска карта':'Глобус';if(reduced.matches){weight=mode?1:0;animation=null;c=limitCamera(c,w,h,weight);}else animation={from:weight,to:mode?1:0,start:performance.now(),duration:330};schedule();}
glCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault();gpu=null;mode=false;weight=0;animation=null;glCanvas.hidden=true;canvas.style.visibility='visible';view.setAttribute('aria-pressed','false');view.setAttribute('aria-label','Увімкнути вигляд глобуса');schedule();});
function activate(id){active=id==='new';fingers.clear();if(active){size();load();schedule();}else if(raf){cancelAnimationFrame(raf);raf=0;}}
function point(e){const r=field.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
function middle(a,b){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function pan(dx,dy){const g=currentG(),degrees=lerp(1/(fit(w,h)*c.z),180/(Math.PI*radius(w,h,g)),g);c=limitCamera({z:c.z,lon:c.lon-dx*degrees,lat:c.lat+dy*degrees},w,h,mode?1:0);}
function zoom(a,b,f){if(!w||!h||!Number.isFinite(f)||f<=0)return;const old=c.z,z=clamp(old*f,1,16),s0=fit(w,h)*old,s1=fit(w,h)*z,g=currentG(),anchor=1-g;const lon=c.lon+((a.x-w/2)/s0-(b.x-w/2)/s1)*anchor;const lat=c.lat+(-(a.y-h/2)/s0+(b.y-h/2)/s1)*anchor;c=limitCamera({z,lon,lat},w,h,mode?1:0);if(g>.01)pan((b.x-a.x)*g,(b.y-a.y)*g);schedule();}
field.addEventListener('pointerdown',e=>{if(!active||!w||fingers.size>=2)return;fingers.set(e.pointerId,point(e));try{field.setPointerCapture(e.pointerId);}catch(_){}});
field.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;const before=[...fingers.values()];fingers.set(e.pointerId,point(e));const after=[...fingers.values()];if(after.length===1){pan(after[0].x-before[0].x,after[0].y-before[0].y);schedule();}else{const d=dist(...before);if(d>1)zoom(middle(...before),middle(...after),dist(...after)/d);}});
for(const e of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(e,event=>fingers.delete(event.pointerId));
field.addEventListener('wheel',e=>{if(!w)return;e.preventDefault();const p=point(e);zoom(p,p,Math.exp(-e.deltaY*.0015));},{passive:false});
function center(f){const p={x:w/2,y:h/2};zoom(p,p,f);}
view.onclick=toggle;by('map-plus').onclick=()=>center(1.4);by('map-minus').onclick=()=>center(1/1.4);by('map-reset').onclick=reset;
window.addEventListener('game:screen',e=>activate(e.detail));window.addEventListener('resize',size);if(window.ResizeObserver)new ResizeObserver(size).observe(field);
document.addEventListener('visibilitychange',()=>{fingers.clear();if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0;}else if(active){size();schedule();}});
})();