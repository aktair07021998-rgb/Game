(()=>{'use strict';
let previous=null,dx=0,dy=0,dz=0,lastMotion=0,plans=0,selected=0;const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function observe(lon,lat,zoom,moving,now=performance.now()){if(previous&&moving){const x=((lon-previous.lon+540)%360)-180,y=previous.lat-lat,z=Math.log2(zoom/previous.zoom);if(Math.abs(x)+Math.abs(y)+Math.abs(z)>1e-8){dx=dx*.65+x*.35;dy=dy*.65+y*.35;dz=dz*.65+z*.35;lastMotion=now;}}previous={lon,lat,zoom};if(now-lastMotion>2000){dx=dy=dz=0;}}
function plan({z,x0,x1,y0,y1,budget,visible,saveData=false}){plans++;if(saveData||budget<=0)return [];const n=2**z,mx=(x0+x1)/2,my=(y0+y1)/2,mag=Math.hypot(dx,dy),ux=mag?dx/mag:0,uy=mag?dy/mag:0;const out=new Map();function add(zz,x,y,score){const nn=2**zz;if(x<0||x>=nn||y<0||y>=nn)return;const key=zz+'/'+x+'/'+y;if(!visible.has(key)&&!out.has(key))out.set(key,{key,z:zz,x,y,score});}
for(let y=y0-1;y<=y1+1;y++)for(let x=x0-1;x<=x1+1;x++){if(x>=x0&&x<=x1&&y>=y0&&y<=y1)continue;const vx=x-mx,vy=y-my;add(z,x,y,(vx*ux+vy*uy)*3-Math.hypot(vx,vy));}
if(dz>.015&&z<11){const xx=Math.floor(mx*2+1),yy=Math.floor(my*2+1);for(let y=yy-1;y<=yy+1;y++)for(let x=xx-1;x<=xx+1;x++)add(z+1,x,y,2-Math.hypot(x-xx,y-yy));}
if(dz<-.015&&z>2)add(z-1,Math.floor(mx/2),Math.floor(my/2),5);
const result=[...out.values()].sort((a,b)=>b.score-a.score).slice(0,Math.min(budget,8));selected+=result.length;return result;}
function reset(){previous=null;dx=dy=dz=lastMotion=0;}
window.MapPreload={observe,plan,reset,stats:()=>({plans,selected,dx,dy,dz})};window.GameSystem?.register('Preload Core 2.0',window.MapPreload.stats);
})();