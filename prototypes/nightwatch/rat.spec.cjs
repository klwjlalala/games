const {test,expect}=require('@playwright/test');
test('verified Nightwatch rat loads in Chromium with 4 independently playable clips and fights in wave 1',async({page},info)=>{
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('http://127.0.0.1:4173/prototypes/nightwatch/');
  await expect.poll(()=>page.evaluate(()=>window.__nightwatch?.renderMode)).toBe('three');
  const result=await page.evaluate(async()=>{
    const {AssetManager,ASSETS_CONFIG}=await import('/prototypes/nightwatch/rendering/AssetManager.js');
    const m=new AssetManager(), got=await m.load('rat');
    const animations=[];
    for(const state of ['idle','walk','attack','die']){
      const h=m.create('rat');await h.ready;
      let before=[];
      h.model.traverse(n=>before.push([n,n.position.clone(),n.quaternion.clone(),n.scale.clone()]));
      const playing=h.animation.play(state);
      h.animation.update(.23);
      animations.push({state,playing,changed:before.filter(([n,p,q,s])=>p.distanceTo(n.position)>1e-5||q.angleTo(n.quaternion)>.0001||s.distanceTo(n.scale)>1e-5).length});
      h.dispose();
    }
    return {model:ASSETS_CONFIG.rat.modelPath, floor:got.model.bounds.min.y, dims:got.model.dims.toArray(), animations};
  });
  expect(result.model).toContain('/generated/rat/rat.glb');
  expect(Math.abs(result.floor)).toBeLessThan(1e-5);
  expect(Math.max(result.dims[0],result.dims[2])).toBeLessThanOrEqual(.45001);
  expect(result.animations.every(a=>a.playing&&a.changed>0)).toBe(true);
  await page.locator('#startWaveBtn').click();
  await expect.poll(()=>page.evaluate(()=>window.__nightwatch.state.monsters.some(m=>m.type==='rat')),{timeout:12000}).toBe(true);
  await page.screenshot({path:info.outputPath('rat-game.png')});
  await page.evaluate(()=>{const a=window.__nightwatch; for(let i=0;i<1200&&a.state.phase==='battle';i++)a.step(.05);});
  await expect(page.locator('#modalBody [data-reward]')).toHaveCount(3);
  expect(errors).toEqual([]);
  console.log(JSON.stringify(result));
});

test('one gate bite visual preserves damage, win/loss, normal rat death and reset',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:4173/prototypes/nightwatch/');
 await expect.poll(()=>page.evaluate(()=>window.__nightwatch?.renderMode)).toBe('three');
 await page.evaluate(()=>{const a=window.__nightwatch;a.startWave();a.state.waveQueue=[{type:'rat',lane:1,delay:0},{type:'rat',lane:1,delay:90}];a.state.turrets=[];a.step(.05);a.draw();});
 await expect.poll(()=>page.evaluate(()=>window.__nightwatch.assets.status.rat?.state),{timeout:20000}).toBe('loaded');
 const result=await page.evaluate(async()=>{
  const a=window.__nightwatch;
  function rat(phase){
    a.reset();a.startWave();
    let s=a.state;
    s.waveQueue=[{type:'rat',lane:1,delay:0},...(phase==='battle'?[{type:'rat',lane:1,delay:90}]:[])];
    s.turrets=[];if(phase==='gameover')s.gate=1;
    a.step(.01);a.draw();
    const m=s.monsters[0];
    return {s,m};
  }
  async function leak(phase){
    const {s,m}=rat(phase);
    await Promise.resolve();await Promise.resolve();
    const pre=s.gate,damage=Math.max(1,m.leak-s.currentBuild.guard);
    m.x=181.01;
    a.step(.05);a.draw();a.draw();
    const snap=a.assets.snapshot(),data={phase:s.phase,gate:s.gate,expectedGate:Math.max(0,pre-damage),leaks:s.totalLeaks,damage,kills:s.kills,bites:snap.gateBites,activeRats:snap.enemies.length,queued:s._ratLeaks.length};
    let t=performance.now()/1000;
    for(let i=0;i<18;i++)window.drawScene(t+i*.06);
    data.after=a.assets.snapshot().gateBites.length;
    return data;
  }
  const normal=await leak('battle'),last=await leak('reward'),fatal=await leak('gameover');
  const {s,m}=rat('reward');m.hp=0;a.step(.05);a.draw();
  const kill={bites:a.assets.snapshot().gateBites.length,kills:s.kills,gate:s.gate,leaks:s.totalLeaks};
  a.reset();a.draw();return {normal,last,fatal,kill,reset:a.assets.snapshot().gateBites.length,mode:a.renderMode};
 });
 for(const [entry,phase] of [[result.normal,'battle'],[result.last,'reward'],[result.fatal,'gameover']]){
   expect(entry).toMatchObject({phase,gate:entry.expectedGate,leaks:entry.damage,kills:0,activeRats:0,queued:0,after:0});
   expect(entry.bites).toHaveLength(1);expect(entry.bites[0]).toMatchObject({id:'rat',state:'attack'});
 }
 expect(result.kill).toMatchObject({bites:0,kills:1,leaks:0});
 expect(result.reset).toBe(0);expect(result.mode).toBe('three');expect(errors).toEqual([]);
});
