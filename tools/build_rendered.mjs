// Offline pack builder: uses the actual browser terrain renderer, not a second palette.
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root='assets/terrain',max=Number(process.argv[2]||2);
if(!Number.isInteger(max)||max<2||max>4)throw Error('Zoom must be 2–4');
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:8765/tools/pack-builder.html');
 await page.waitForFunction(()=>window.TerrainTiles?.available);
 const ready=await page.evaluate(()=>window.WorldBiomes.load());
 if(!ready)throw Error('Land cover unavailable; refusing to publish wrong palette');
 const tiles={},metadata={};
 for(let z=2;z<=max;z++)for(let y=0;y<2**z;y++)for(let x=0;x<2**z;x++){
  const key=z+'/'+x+'/'+y;
  const data=await page.evaluate(async({z,x,y})=>{const tile=await TerrainTiles.buildTile(z,x,y);return tile.toDataURL('image/webp',.88).split(',')[1];},{z,x,y});
  const file=root+'/render/'+key+'.webp';await fs.mkdir(file.slice(0,file.lastIndexOf('/')),{recursive:true});const bytes=Buffer.from(data,'base64');if(bytes.toString('ascii',8,12)!=='WEBP')throw Error('Expected WebP');await fs.writeFile(file,bytes);tiles[key]='./'+file;metadata[key]={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
 }
 await fs.writeFile(root+'/manifest.json',JSON.stringify({revision:'tu21-v1',style:'biome1',rendered:tiles,metadata,tiles:{} }));
 console.log('Built',Object.keys(tiles).length,'rendered tiles');
} finally {await browser.close();}
