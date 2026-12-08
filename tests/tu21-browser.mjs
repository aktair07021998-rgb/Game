import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
try{
 for(const [device,viewport] of [['desktop',{width:1280,height:800}],['mobile-viewport',{width:390,height:844}]]){
 const context=await browser.newContext({viewport,deviceScaleFactor:1});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const pass of ['cold','warm']){
 await page.goto('http://127.0.0.1:8765/');
 const start=Date.now();await page.locator('[data-open="new"]').click();
 await page.waitForFunction(()=>document.getElementById('map-message').hidden&&document.getElementById('world-canvas').width>0);
 const firstMapMs=Date.now()-start;
 await page.waitForFunction(()=>window.MapLoading.stats().phase!=='loading',{},{timeout:25000});
 const loaderMs=Date.now()-start;
 const pack=await page.evaluate(async()=>{await MapAssets.loadManifest();return MapAssets.renderedEntries().length;});assert.equal(pack,80);
 for(let i=0;i<5;i++){await page.locator('#map-plus').click();await page.waitForTimeout(100);}
 await page.waitForTimeout(1100);assert.ok(parseFloat(await page.locator('#map-zoom').textContent())>3);
 await page.locator('#map-reset').click();await page.locator('#map-view').click();
 await page.waitForFunction(()=>document.getElementById('map-mode').textContent==='Глобус');
 await page.locator('#map-view').click();await page.waitForFunction(()=>document.getElementById('map-mode').textContent==='Карта');
 await page.waitForTimeout(1200);
 const before=await page.evaluate(()=>MapBenchmark.summary());assert.ok(before.count>0);
 await page.locator('#new [data-back]').click();await page.locator('#dev-open-menu').click();
 await page.locator('#dev-save-benchmark').click();
 const saved=await page.evaluate(()=>({history:MapBenchmark.history(),benchmark:MapBenchmark.summary(),monitor:GameMonitor.snapshot(),cores:GameSystem.snapshot(),errors:GameSystem.diagnostics(),startup:MapStartup.stats()}));
 assert.ok(saved.history.length>0);assert.equal(saved.benchmark.lastFPS,before.lastFPS);assert.equal(errors.length,0,errors.join('; '));
 results.push({device,pass,firstMapMs,loaderMs,pack,...saved,pageErrors:[...errors]});
 await page.screenshot({path:'reports/'+device+'-'+pass+'.png'});
 }
 await context.close();
 }
}finally{await fs.writeFile('reports/benchmark.json',JSON.stringify(results,null,2));await browser.close();}
