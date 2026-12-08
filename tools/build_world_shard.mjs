import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {shardPlan,validateIndex} from './world-pack-plan.mjs';
const [z,sx,sy,side=16]=process.argv.slice(2).map(Number);
const plan=shardPlan(z,sx,sy,side),root='assets/world/'+plan.id;
const hash=b=>createHash('sha256').update(b).digest('hex');
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage();await page.goto('http://127.0.0.1:8765/tools/pack-builder.html');await page.waitForFunction(()=>window.TerrainTiles?.available);
 if(!await page.evaluate(()=>window.WorldBiomes.load()))throw Error('Biome source unavailable; refusing inaccurate pack');
 const parts=[],tiles=[];let offset=0;
 for(const j of plan.tiles){
   let data,last;for(let attempt=0;attempt<3;attempt++){try{data=await page.evaluate(async({z,x,y})=>(await TerrainTiles.buildTile(z,x,y)).toDataURL('image/webp',.88).split(',')[1],j);break;}catch(e){last=e;await new Promise(r=>setTimeout(r,500*(attempt+1)));}}
   if(!data)throw last||Error('Tile failed '+j.key);
   const b=Buffer.from(data,'base64');if(b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP')throw Error('Invalid WebP '+j.key);
   tiles.push({key:j.key,offset,bytes:b.length,sha256:hash(b)});parts.push(b);offset+=b.length;
 }
 const body=Buffer.concat(parts),index={schema:'tu3-shard-v1',style:'biome1',id:plan.id,side:plan.side,bytes:body.length,sha256:hash(body),tiles};
 validateIndex(index);await fs.mkdir(root,{recursive:true});await fs.writeFile(root+'/tiles.bin.tmp',body);await fs.writeFile(root+'/index.json.tmp',JSON.stringify(index));await fs.rename(root+'/tiles.bin.tmp',root+'/tiles.bin');await fs.rename(root+'/index.json.tmp',root+'/index.json');console.log('Verified shard',plan.id,tiles.length,body.length);
} finally {await browser.close();}
