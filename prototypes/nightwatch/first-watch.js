/* A diegetic three-step first-watch guide. It observes the live simulation, never creates hits. */
(()=>{
 const by=s=>document.getElementById(s);
 const panel=by('firstWatch'),stage=by('watchStep'),text=by('watchHint'),action=by('watchAction');
 const toggle=by('watchGuideToggle'),bag=by('bottomBag');
 let on=true,stamp='',call='bag',last=null;
 try{on=localStorage.getItem('nightwatch-route')!=='off';}catch{}
 function display(value){
  on=value;toggle.textContent=value?'隐藏新手引导':'显示新手引导';toggle.setAttribute('aria-pressed',String(value));
  try{localStorage.setItem('nightwatch-route',value?'on':'off');}catch{}
  if(last)update(last);
 }
 toggle.onclick=()=>display(!on);
 action.onclick=()=>{
  const view=window.NightwatchView;
  if(call==='bag'&&last?.phase==='prepare')by('bagToggle').click();
  if(call==='ready'&&last?.phase==='prepare'){
   view?.watchEast?.();by('startWaveBtn').click();
  }
 };
 function update(s){
  last=s;
  const wall=window.NightwatchView?.active()==='wall',r=window.NightwatchRampart;
  if(!on||!wall||!bag.hidden||s.wave>1||s.phase==='gameover'||s.phase==='reward'){panel.hidden=true;return;}
  const wand=s.items.find(i=>i.type==='staff'&&i.x!==null);
  const target=r?.target();
  const east=r?.slots.find(slot=>slot.id==='arcane');
  const nearEast=east&&Math.hypot(east.x-r.eye.x,east.z-r.eye.z)<=1.65;
  const prep=s.phase==='prepare';
  const w=wand&&s.turrets?.find(x=>x.itemId===wand.id);
  const first=s.firstStaffHit;
  let id,heading,hint,btn='';
  if(prep&&!wand){
   if(target?.id==='arcane'){
    id='walk';heading='02 / 03　走到东垛';
    hint=target.d<=1.65?'到位了，按 E 把法杖装上奥术台。':'向右走到菱形标记，再靠近台座。';
   }else{
    id='bag';heading='01 / 03　取出星火法杖';
    hint='从底部背包取装备，把它带到东侧奥术台。';btn='打开背包找法杖';
   }
  }else if(prep){
   id='ready';heading='03 / 03　守住东侧山道';
   hint=nearEast?'可以花 5 金币升级，也可以直接开战，观察山道。':'法杖已部署。回东垛奥术台旁，就能看清施法和落点。';
   if(nearEast)btn='看向东侧并开始首波';
  }else if(first){
   if(s.elapsed-first.at>4.5){panel.hidden=true;return;}
   id='hit';heading='东垛首次命中';
   hint='星火法杖命中'+first.target+'，造成 '+first.amount+' 点伤害。';
  }else if(w){
   id='battle';heading='03 / 03　观察星火法杖';
   hint=w.fireCount?'沿紫色弹道看法术的落点。':'晶核亮起是蓄能，随后会向山道释放。';
  }else {panel.hidden=true;return;}
  panel.hidden=false;
  const state=id+'|'+hint+'|'+btn;if(stamp===state)return;stamp=state;
  call=id;panel.dataset.step=id;stage.textContent=heading;text.textContent=hint;action.hidden=!btn;if(btn)action.textContent=btn;
 }
 display(on);
 window.NightwatchOpening={update};
})();
