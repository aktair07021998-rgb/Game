import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
try {
 for(const [name,url] of [['baseline','http://127.0.0.1:8765/baseline/'],['tu2','http://127.0.0.1:8765/candidate/']]){
  for(const [device,viewport] of [['desktop',{width:1280,height:800}],['mobile-viewport',{width:390,height:844}]]){
   const context=await browser.newContext({viewport,deviceScaleFactor:1});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   for(const pass of ['cold','warm']){
    await page.goto(url);const start=Date.now();await page.locator('[data-open="new"]').click();
    await page.waitForFunction(()=>document.getElementById('map-message').hidden && document.getElementById('world-canvas').width>0);
    const firstMapMs=Date.now()-start;
    for(let i=0;i<5;i++){await page.locator('#map-plus').click();await page.waitForTimeout(100);}
    await page.waitForTimeout(400);
    assert.ok(parseFloat(await page.locator('#map-zoom').textContent())>3);
    await page.locator('#map-reset').click();await page.locator('#map-view').click();
    await page.waitForFunction(()=>document.getElementById('map-mode').textContent==='Глобус');
    await page.locator('#map-view').click();await page.waitForFunction(()=>document.getElementById('map-mode').textContent==='Карта');
    const metrics=await page.evaluate(()=>({monitor:GameMonitor.snapshot(),system:window.GameSystem?.snapshot(),startup:window.MapStartup?.stats()}));
    results.push({name,device,pass,firstMapMs,metrics,errors:[...errors]});
    await page.screenshot({path:'reports/'+name+'-'+device+'-'+pass+'.png'});
    assert.equal(errors.length,0,errors.join('; '));
   }
   await context.close();
  }
 }
} finally {await fs.writeFile('reports/benchmark.json',JSON.stringify(results,null,2));await browser.close();}
