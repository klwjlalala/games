const {test,expect}=require('@playwright/test');
test('Nightwatch completes the first wave and the new projectile actually leaves the staff and damages a rat',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1440,height:1000});
 await page.goto('http://127.0.0.1:4173/prototypes/nightwatch/');
 await expect.poll(()=>page.evaluate(()=>window.__nightwatch?.renderMode)).toBe('three');
 await page.evaluate(async()=>{
   const {AssetManager}=await import('/prototypes/nightwatch/rendering/AssetManager.js');
   const api=window.__nightwatch,original=AssetManager.prototype.create, trace={orbs:[]};
   window.testMagic=trace;
   AssetManager.prototype.create=function(id){const h=original.call(this,id);if(id==='arcane_orb')trace.orbs.push(h);if(id==='staff')trace.staff=h;return h;};
   api.reset();
   const bow=api.state.items.find(i=>i.type==='bow');bow.x=null;bow.y=null;
   if(!api.deployRampart(api.state.items.find(i=>i.type==='staff').id))throw new Error('test staff could not be deployed');
   api.draw();await trace.staff.ready;
 });
 await page.locator('#startWaveBtn').click();await page.locator('#pauseBtn').click();
 const fire=await page.evaluate(async()=>{
   const api=window.__nightwatch,tr=window.testMagic;
   for(let i=0;i<11000&&!api.state.shots.some(p=>p.element==='magic');i++)api.step(.001);
   const p=api.state.shots.find(p=>p.element==='magic'&&p.sourceType==='staff');
   if(!p)throw new Error('real staff projectile did not fire');
   const m=api.state.monsters.find(m=>m.id===p.target);
   api.draw();
   const handle=tr.orbs.at(-1);
   const originDistance=tr.staff.muzzle.clone().copy(handle.launch).distanceTo(tr.staff.motion.localToWorld(tr.staff.muzzle.clone()));
   const travelFromLaunch=handle.root.position.distanceTo(handle.launch);
   const dir=handle.root.position.clone().set(1,0,0).applyQuaternion(handle.root.quaternion);
   const toward=handle.root.position.clone().set((m.x-181)/65,handle.root.position.y,(m.y-209)/65-1).sub(handle.root.position).normalize();
   tr.shot={p,m,h:handle,hp:m.hp};
   await handle.ready;
   for(let i=0;i<255;i++){const p=tr.shot.p;if(!api.state.shots.includes(p))break;const dist=Math.hypot(p.targetX-p.x,p.targetY-p.y);if(dist<470)break;api.step(.001);}
   api.draw();
   return {originDistance,travelFromLaunch,orientation:dir.dot(toward),loaded:handle.loaded,type:m.type,bytes:api.assets.status.arcane_orb.bytes,phase:api.state.phase,stillFlying:api.state.shots.includes(p)};
 });
 expect(fire).toMatchObject({loaded:true,type:'rat',bytes:212760,phase:'battle',stillFlying:true});
 console.log(JSON.stringify({fire}));
 expect(fire.originDistance).toBeLessThan(1e-7);
 expect(fire.travelFromLaunch).toBeLessThan(.035);
 expect(fire.orientation).toBeGreaterThan(.99);
 await page.screenshot({path:info.outputPath('orb-flying.png'),fullPage:true});
 const hit=await page.evaluate(()=>{
   const api=window.__nightwatch,{p,m,h,hp}=window.testMagic.shot;
   for(let i=0;i<1500&&api.state.shots.includes(p);i++) api.step(.001);
   api.draw();return {damage:hp-m.hp,expected:p.damage,removed:h.disposed};
 });
 expect(hit.damage).toBeCloseTo(hit.expected,5);
 expect(hit.removed).toBe(true);
 await page.evaluate(()=>{const a=window.__nightwatch;a.reset();a.startWave();for(let i=0;i<1200&&a.state.phase==='battle';i++)a.step(.05);});
 await expect(page.locator('#modalBody [data-reward]')).toHaveCount(3);
 await page.locator('#modalBody [data-reward]').first().click();
 await expect(page.locator('#waveHeading')).toContainText('第 2 波');
 expect(errors).toEqual([]);
 console.log(JSON.stringify({fire,hit}));
});
