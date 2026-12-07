'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const files=['engine.js','render.js'].map(name=>fs.readFileSync(path.join(__dirname,name),'utf8'));
const element=()=>({style:{},dataset:{},focus(){},replaceChildren(){},append(){},innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){}},setAttribute(){},addEventListener(){},querySelectorAll(){return []}});
let drawCalls=0;const ctx=new Proxy({createLinearGradient(){return{addColorStop(){}}},createRadialGradient(){return{addColorStop(){}}}},{
 get(t,k){return k in t?t[k]:()=>{drawCalls++}},set(t,k,v){t[k]=v;return true}
});
const canvas=element();canvas.getContext=()=>ctx;
const els=new Map(),document={hidden:false,body:element(),createElement:()=>Object.assign(element(),{getContext:()=>ctx}),activeElement:{tagName:'BODY'},querySelector(x){if(x==='#battlefield')return canvas;if(!els.has(x))els.set(x,element());return els.get(x)},querySelectorAll(){return []},addEventListener(){}};
const storage={m:new Map(),getItem(k){return this.m.get(k)||null},setItem(k,v){this.m.set(k,v)}};
const g=new Function('document','window','localStorage','requestAnimationFrame','cancelAnimationFrame','setTimeout','clearTimeout','ResizeObserver',
 files.join('\n')+'\nwindow.__nightwatch.chooseFieldOrder=chooseFieldOrder;window.__nightwatch.testShot=shoot;window.__nightwatch.testImpact=projectileHit;return window.__nightwatch')(document,{},storage,()=>1,()=>{},()=>1,()=>{},class {observe(){}});
const expect=(condition,msg)=>assert(condition,msg);
expect(Object.keys(g.data.monsters).length===8,'8 monster types expected');
expect(g.data.recipes.length===15,'15 crafting recipes expected');
g.draw();expect(drawCalls>100,'canvas not painting');
let recipePass=0;
for(let i=0;i<g.data.recipes.length;i++){
 const [a,b,out,cost]=g.data.recipes[i];
 g.reset();const s=g.state;s.gold=200;s.items=[{id:10001,type:a,x:0,y:0,rot:0},{id:10002,type:b,x:null,y:null,rot:0}];
 g.chooseMaterial(10001);g.chooseMaterial(10002);g.craft();
 expect(s.items.length===1&&s.items[0].type===out,'invalid recipe '+a+' + '+b);
 expect(s.gold===200-cost,'craft coin deduction broken');recipePass++;
}
g.reset();g.state.gold=0;g.state.items=[{id:10001,type:'bow',x:0,y:0,rot:0},{id:10002,type:'bow',x:null,y:null,rot:0}];
g.chooseMaterial(10001);g.chooseMaterial(10002);g.craft();expect(g.state.items.length===2,'craft must not consume when lacking coins');
g.reset();g.setSeed(42);g.startWave();expect(g.state.phase==='battle','battle did not start');
g.step(.75);expect(g.state.monsters.length>0,'no monsters spawned');
const startX=g.state.monsters[0].x;g.state.turrets=[];g.step(.55);
expect(g.state.monsters[0].x<startX,'monster is not advancing toward gate');
g.draw();let i=0;while(g.state.phase==='battle'&&i++<2000)g.step(.05);
expect(g.state.phase==='reward','first wave failed to resolve');
expect(g.state.discovered.has('rat'),'codex did not record real encounter');
const oldWave=g.state.wave;g.reward('staff');expect(g.state.wave===oldWave+1&&g.state.phase==='prepare','reward transition failed');
const first='bow';g.reset();g.setSeed(712);g.startWave();g.state.turrets=[];i=0;while(g.state.phase==='battle'&&i++<2000)g.step(.06);
expect(g.state.gate<g.state.maxGate,'leaks did not harm gate');
const boss=g.makeWave(5);expect(boss.some(x=>x.type==='boss'&&x.lane===1),'boss must spawn every fifth wave');
const build=g.build();expect(build.weapons.length===2,'starting weapons mismatch');
function play(seed,active){
 g.reset();g.setSeed(seed);let cleared=0;
 for(let n=0;n<10;n++){
 if(active){
 for(const it of g.state.items){if(it.x!==null||it.type!=='staff')continue;
 let placed=false;for(let y=0;y<4&&!placed;y++)for(let x=0;x<5&&!placed;x++)placed=g.equipById(it.id,x,y)}
 }
 g.startWave();let ct=0;while(g.state.phase==='battle'&&ct++<2500)g.step(.05);
 if(g.state.phase==='gameover')break;
 expect(g.state.phase==='reward','wave stalled');cleared++;g.reward(active?'staff':'whet')
 }return cleared
}
let base=0,active=0;
for(let seed=1;seed<=10;seed++){base+=play(seed*719+33,false);active+=play(seed*719+33,true)}
expect(active>base+10,'reward equipment must meaningfully extend survival');
console.log('PASS: '+recipePass+' synthesized recipes; coin safety; animated field; reward & codex; boss scheduling; turret attacks.');
console.log('BALANCE: baseline average '+(base/10).toFixed(1)+' waves; actively adding weapons '+(active/10).toFixed(1)+' waves over 10 seeds.');

function applyField(order){
 g.reset();g.startWave();g.step(1.71);
 const s=g.state;
 expect(s.fieldOpen&&s.spawnIndex===2,'command should open after the two scouts');
 g.chooseFieldOrder(order);
 return s;
}
const charge=applyField('charge');
g.chooseFieldOrder('guard');
expect(charge.fieldOrder==='charge'&&charge.blocksLeft===0,'only one command per wave');
g.testShot(charge.turrets[0],charge.monsters[0]);
assert.equal(charge.shots.at(-1).damage,charge.turrets[0].damage*1.3);
const guard=applyField('guard');
guard.turrets=[];guard.shots=[];guard.monsters.forEach(m=>m.x=180);
g.step(.002);
expect(guard.gate===24&&guard.blocksLeft===0,'two leaks must be blocked');
g.step(2);guard.monsters[0].x=180;g.step(.002);
expect(guard.gate===23&&guard.totalLeaks===1,'third leak must deal normal damage');
const second=g.makeWave(2);
expect(second.length===8&&second.filter(x=>x.type==='bat').length===4,'wave 2 mix incorrect');
console.log('PASS: choice available after two scouts, +30% outgoing damage, exactly two blocked leaks, four bats in wave 2.');


g.reset();g.startWave();g.step(.55);
const sa=g.state, rat=sa.monsters[0], staff=sa.turrets.find(w=>w.type==='staff');
g.testShot(staff,rat);const shot=sa.shots.at(-1);
g.testImpact(shot,rat);
expect(sa.lastStrike.source==='星火法杖'&&sa.lastStrike.amount===12&&sa.lastStrike.lane===rat.lane&&sa.lastStrike.kind==='arcane','attack readout must match real staff hit');
expect(rat.hp===rat.maxHp-12&&staff.lastAim.y===rat.y&&sa.combatMarks.includes(sa.lastStrike),'hit damage, aim, and animation cue must agree');
expect(guard.lastDefense.kind==='leak'&&guard.lastDefense.amount===1,'third leak must generate real gate-loss cue');
const gd=applyField('guard');gd.turrets=[];gd.shots=[];gd.monsters[0].x=180;
g.step(.002);
expect(gd.lastDefense.kind==='block'&&gd.lastDefense.amount===0&&gd.gate===24,'blocked leak cue must not report damage');
console.log('PASS: staff reports real lane and 12 damage, guard and leak report actual gate loss.');
console.log('BOUNDARY: real browser visual checks and human replay desire require separate validation.');
