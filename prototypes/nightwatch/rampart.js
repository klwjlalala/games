/* Walkable wall: input, proximity, and bottom inventory. Combat rules stay in the engine. */
(()=>{
 const by=id=>document.getElementById(id),keys=new Set();
 for(const id of ['showGuide','openCraftBook','openBestiary'])by('drawerTools').append(by(id));
 const slots=[
  {id:'bow',name:'西垛 · 弓弩座',x:-.68,y:1.57,z:-2.38},
  {id:'gate',name:'城门 · 防护座',x:-.65,y:1.48,z:0},
  {id:'arcane',name:'东垛 · 奥术台',x:-.68,y:1.57,z:2.38}
 ];
 const eye={x:-2.76,y:2.73,z:0};
 let selected=null,last=0,drawer=false,keyState='',walkDistance=0,walkPulse=0;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const stats=()=>window.__nightwatch;
 const inWall=()=>window.NightwatchView?.active()==='wall';
 const isPrep=()=>stats()?.state.phase==='prepare';
 const limit=(v,a,b)=>Math.min(b,Math.max(a,v));
 function classify(type){
  const rule=stats()?.data.items[type];
  return !rule?null:rule.kind==='wall'?'gate':rule.kind==='weapon'?(rule.element==='magic'?'arcane':'bow'):null;
 }
 function near(){return slots.map(slot=>({...slot,d:Math.hypot(slot.x-eye.x,slot.z-eye.z)})).sort((a,b)=>a.d-b.d)[0];}
 function target(){
  const item=stats()?.state.items.find(i=>i.id===selected),slot=slots.find(s=>s.id===classify(item?.type));
  return slot?{...slot,d:Math.hypot(slot.x-eye.x,slot.z-eye.z)}:null;
 }
 function at(slot){
  return stats()?.state.items.find(x=>x.x!==null&&classify(x.type)===slot.id);
 }
 function mount(type,idx){
  const slot=slots.find(s=>s.id===classify(type));
  if(!slot)return window.NightwatchView?.mount(idx)??{x:0,y:0,z:0};
  return slot;
 }
 function mountAll(items){
  const counts={};
  return items.map(it=>{
   const m=mount(it.type,it.i??0),slot=m.id??it.type,n=counts[slot]??0;counts[slot]=n+1;
   return {...m,x:m.x-n*.58,z:m.z+(n%2?.28:0),y:m.y+n*.02};
  });
 }
 function step(dx,dz){
  if(!inWall()||drawer)return;
  const x=limit(eye.x+dx,-3.69,-1.74),z=limit(eye.z+dz,-3.48,3.48);
  const moved=Math.hypot(x-eye.x,z-eye.z);eye.x=x;eye.z=z;
  if(moved>.0001){
   walkDistance+=moved;walkPulse=1;
   window.NightwatchAudio?.step(performance.now()/1000);
  }
  refresh();
 }
 function message(t){by('wallMessage').textContent=t;}
 function arm(id){
  if(!isPrep())return;
  const it=stats().state.items.find(x=>x.id===id);
  if(!it||!classify(it.type))return;
  selected=id;openBag(false);
  const where=slots.find(s=>s.id===classify(it.type));
  message('已拿出 '+stats().data.items[it.type].name+'。'+(where.id==='arcane'?'沿墙往右走到奥术台。':where.id==='bow'?'沿墙往左走到弓弩座。':'走近城门防护座。')+'按 E 部署。');refresh();
 }
 function use(){
  if(!isPrep()||!inWall()||drawer)return;
  const loc=target()??near(),held=stats().state.items.find(x=>x.id===selected);
  if(loc.d>1.65){message('再靠近 '+loc.name+' 一点。');return;}
  if(held){
   if(classify(held.type)!==loc.id){message('这件装备不适合当前台座。');return;}
   if(stats().deployRampart(held.id)){
    message('已部署 '+stats().data.items[held.type].name+'。');window.NightwatchAudio?.deploy(false);selected=null;
   }else message('装备背包空间不足。展开背包调整格子后再试。');
  }else{
   const item=at(loc);
   if(!item){message('空台座。按 B，打开背包选择设施。');return;}
   const result=stats().upgradeRampart(item.id);if(result.ok)window.NightwatchAudio?.deploy(true);
   const rule=stats().data.items[item.type],next=rule.kind==='weapon'?' · 输出提升':' · 防护增强';
   message(result.ok?rule.name+'已升到 '+result.level+' 级'+next:result.reason);
  }
  keyState='';refresh();
 }
 function openBag(open=!drawer){
  drawer=open;keys.clear();by('bottomBag').hidden=!open;
  by('bagToggle').setAttribute('aria-expanded',String(open));
  by('bagToggle').textContent=open?'收起背包':'打开背包';
  if(open){buildRack();by('closeBag').focus();}else by('bagToggle').focus({preventScroll:true});
  refresh();
 }
 function buildRack(){
  const g=stats(),rack=by('deployRack');if(!g)return;
  rack.replaceChildren(...g.state.items.filter(i=>classify(i.type)).map(i=>{
   const d=g.data.items[i.type],b=document.createElement('button'),text=document.createElement('strong'),desc=document.createElement('small');
   b.type='button';b.className='deploy-card';b.disabled=!isPrep();text.textContent=d.name;
   b.setAttribute('aria-label','拿出 '+d.name);
   desc.textContent=(i.x!==null?'已部署':'待部署')+' · '+(i.wallLevel??1)+' 级 · '+slots.find(x=>x.id===classify(i.type)).name;
   b.append(text,desc);b.onclick=()=>arm(i.id);return b;
  }));
 }
 function refresh(){
  const g=stats();if(!g)return;
  const aimed=target(),loc=aimed??near(),item=at(loc),held=g.state.items.find(x=>x.id===selected),close=loc.d<=1.65,pre=isPrep(),wall=inWall();
  const stamp=[loc.id,close,item?.id,item?.wallLevel,selected,held?.type,pre,wall,g.state.gold,drawer].join('|');
  by('wallInteract').hidden=!wall||drawer;
  by('wallInteract').classList.toggle('has-target',!!aimed);
  by('bagToggle').classList.toggle('is-carrying',!!aimed);
  const d=by('stationDistance'),meters=loc.d.toFixed(1);
  if(d.textContent!==meters+' 米')d.textContent=meters+' 米';
  if(stamp===keyState)return;
  keyState=stamp;
  by('stationName').textContent=loc.name;
  by('stationState').textContent=item?g.data.items[item.type].name+' · '+(item.wallLevel??1)+' 级': '空台座';
  const b=by('stationAction');
  b.disabled=!wall||!pre||!close||drawer||(!!held&&classify(held.type)!==loc.id)||(!held&&(!item||(item.wallLevel??1)>=3));
  b.textContent=!pre?'交战中 · 锁定':!close?(aimed?'走近目标台座':'走近设施'):held?(classify(held.type)===loc.id?'部署装备 [E]':'台座不匹配'):item?((item.wallLevel??1)>=3?'已满级':('升级 '+((item.wallLevel??1)===1?5:8)+' 金币 [E]')):'背包选设施 [B]';
  if(drawer)buildRack();
 }
 function tick(t){
  const delta=last?Math.min(.05,Math.max(0,t-last)):0;last=t;
  if(inWall()&&!drawer){
   let x=Number(keys.has('w'))-Number(keys.has('s')),z=Number(keys.has('d'))-Number(keys.has('a'));
   const n=Math.hypot(x,z),yaw=window.NightwatchView.yaw();
   if(n){const v=2.55*delta/n;step((Math.cos(yaw)*x-Math.sin(yaw)*z)*v,(Math.sin(yaw)*x+Math.cos(yaw)*z)*v);}
  }
  walkPulse=Math.max(0,walkPulse-delta*4.6);
  eye.y=2.73+(reduced.matches?0:Math.sin(walkDistance*10.9)*.027*walkPulse);
  refresh();
 }
 window.addEventListener('blur',()=>keys.clear());
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return;
  const k=e.key.toLowerCase(),modal=by('overlay');
  if(!modal.classList.contains('hidden'))return;
  if(k==='b'){if(!e.repeat){e.preventDefault();openBag();}return;}
  if(k==='escape'){if(drawer){openBag(false);return;}if(selected!==null){selected=null;message('已把装备收回背包。');refresh();return;}}
  if(!inWall()||drawer)return;
  if(k==='e'||k==='f'){if(!e.repeat){e.preventDefault();use();}return;}
  if('wasd'.includes(k)&&k.length===1){keys.add(k);e.preventDefault();}
 });
 document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 const moves={left:[0,-.42],right:[0,.42],forward:[.36,0],back:[-.36,0]};
 for(const b of document.querySelectorAll('[data-walk]'))b.onclick=()=>step(...moves[b.dataset.walk]);
 by('bagToggle').onclick=()=>openBag();by('closeBag').onclick=()=>openBag(false);by('stationAction').onclick=use;
 window.NightwatchRampart={eye,slots,near,target,at,mount,mountAll,tick,refresh,reset(){eye.x=-2.76;eye.y=2.73;eye.z=0;walkDistance=0;walkPulse=0;selected=null;keys.clear();keyState='';}};
})();
