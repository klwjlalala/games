const {test,expect}=require('@playwright/test');
const URL='http://127.0.0.1:4173/prototypes/nightwatch/';
test.use({launchOptions:{args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']}});
test('all 55 local GLBs parse, fit and have valid animation mappings',async({page},testInfo)=>{
 const errors=[],failed=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/assets/models/')&&r.status()>=400)failed.push(r.url()+':'+r.status());});await page.goto(URL);
 await expect.poll(()=>page.evaluate(()=>window.__nightwatch?.renderMode),{timeout:15000}).toBe('three');
 await page.evaluate(()=>window.__nightwatch.assets.preload());
 const result=await page.evaluate(()=>({snap:window.__nightwatch.assets.snapshot(),config:window.__nightwatch.assets.config}));
 expect(Object.keys(result.snap.status)).toHaveLength(55);expect(result.snap.errors).toEqual({});
 for(const [id,cfg] of Object.entries(result.config)){const stat=result.snap.status[id];expect(stat.state,id).toBe('loaded');expect(Math.abs(stat.bottom),id).toBeLessThan(.0001);expect(Math.max(stat.dimensions[0],stat.dimensions[2]),id).toBeLessThanOrEqual(cfg.tileFitRatio+.0001);for(const clip of Object.values(cfg.animations))if(clip)expect(stat.clips,id).toContain(clip);}
 await page.keyboard.press('F2');await expect(page.locator('.nw-debug')).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('asset-calibration.png'),fullPage:true});expect(errors).toEqual([]);expect(failed).toEqual([]);
});
test('live battle uses local models and preserves movement and pause',async({page},testInfo)=>{
 await page.goto(URL);await expect.poll(()=>page.evaluate(()=>window.__nightwatch?.renderMode)).toBe('three');
 await page.locator('#startWaveBtn').click();await expect.poll(()=>page.evaluate(()=>window.__nightwatch.state.monsters.length),{timeout:8000}).toBeGreaterThan(0);
 await expect.poll(()=>page.evaluate(()=>window.__nightwatch.assets.snapshot().enemies.some(x=>x.loaded)),{timeout:10000}).toBeTruthy();
 const x=await page.evaluate(()=>window.__nightwatch.state.monsters[0].x);await page.waitForTimeout(220);expect(await page.evaluate(()=>window.__nightwatch.state.monsters[0]?.x??0)).toBeLessThan(x);
 await page.screenshot({path:testInfo.outputPath('asset-live-battle.png'),fullPage:true});await page.locator('#pauseBtn').click();const paused=await page.evaluate(()=>window.__nightwatch.state.monsters[0]?.x);await page.waitForTimeout(200);expect(await page.evaluate(()=>window.__nightwatch.state.monsters[0]?.x)).toBe(paused);
});
test('missing model safely retains placeholder and core combat',async({page})=>{
 await page.route('**/assets/models/defenders/bow.glb',r=>r.abort());await page.goto(URL);
 await expect.poll(()=>page.evaluate(()=>window.__nightwatch?.assets?.status.bow?.state),{timeout:12000}).toBe('fallback');
 expect(await page.evaluate(()=>window.__nightwatch.renderMode)).toBe('three');
 await page.locator('#startWaveBtn').click();expect(await page.evaluate(()=>window.__nightwatch.state.phase)).toBe('battle');
});

const {readFileSync}=require('node:fs');
const {join}=require('node:path');
test('named node wins after normalization and legacy model keeps config fallback', async({page})=>{
 const orig=readFileSync(join(__dirname,'assets/models/defenders/staff.glb'));
 const jsize=orig.readUInt32LE(12);
 const gltf=JSON.parse(orig.subarray(20,20+jsize).toString());
 const id=gltf.nodes.length;
 gltf.nodes.push({name:'Muzzle',translation:[0.07,0.45,-0.08]});
 gltf.scenes[gltf.scene??0].nodes.push(id);
 const text=Buffer.from(JSON.stringify(gltf));
 const chunk=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)]);
 const h=Buffer.from(orig.subarray(0,20));
 h.writeUInt32LE(chunk.length,12);
 const fixture=Buffer.concat([h,chunk,orig.subarray(20+jsize)]);
 fixture.writeUInt32LE(fixture.length,8);
 const staffRoute='**/asset-studio/generated/staff/staff.glb';
 await page.route(staffRoute,r=>r.fulfill({body:fixture,contentType:'model/gltf-binary'}));
 await page.goto(URL);
 const result=await page.evaluate(async()=>{
  const {AssetManager}=await import('/prototypes/nightwatch/rendering/AssetManager.js');
  const a=new AssetManager();
  const v=await a.load('staff');
  if(!v)throw Error(JSON.stringify(a.errors));
  v.model.root.updateMatrixWorld(true);
  const marker=v.model.root.getObjectByName('Muzzle');
  const expected=marker.getWorldPosition(v.model.muzzle.clone());
  return {delta:expected.distanceTo(v.model.muzzle),named:expected.toArray(),actual:v.model.muzzle.toArray()};
 });
 expect(result.delta).toBeLessThan(0.000001);
 await page.unroute(staffRoute);
 await page.route(staffRoute,r=>r.fulfill({body:orig,contentType:'model/gltf-binary'}));
 const unchanged=await page.evaluate(async()=>{
  const {AssetManager,ASSETS_CONFIG}=await import('/prototypes/nightwatch/rendering/AssetManager.js');
  const item=await new AssetManager().load('staff');
  const b=item.model.bounds.max, c=ASSETS_CONFIG.staff.muzzleOffset;
  return item.model.muzzle.toArray().map((x,i)=>x-[b.x*c.x,b.y*c.y,b.z*c.z][i]);
 });
 expect(unchanged).toEqual([0,0,0]);
});
