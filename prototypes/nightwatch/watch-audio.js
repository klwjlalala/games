/* Synthesized soundscape: no external downloads and no gameplay dependencies. */
(()=>{
 const button=document.getElementById('watchSound');
 let ctx,mix,air,engaged=false,enabled=true;
 try{enabled=localStorage.getItem('nightwatch-sound')!=='off';}catch{}
 const show=()=>{button.textContent=enabled?'声音开':'声音关';button.setAttribute('aria-pressed',String(enabled));};
 function boot(){
  if(ctx)return ctx;
  const Audio=window.AudioContext??window.webkitAudioContext;
  if(!Audio)return;
  ctx=new Audio();mix=ctx.createGain();mix.gain.value=enabled?.45:0;mix.connect(ctx.destination);
  const n=ctx.sampleRate*3,buf=ctx.createBuffer(1,n,ctx.sampleRate),ds=buf.getChannelData(0);
  let level=0;for(let i=0;i<n;i++){level=(level+.021*(Math.random()*2-1))/1.0215;ds[i]=level*1.9;}
  const wind=ctx.createBufferSource(),lp=ctx.createBiquadFilter();wind.buffer=buf;wind.loop=true;
  lp.type='lowpass';lp.frequency.value=460;air=ctx.createGain();air.gain.value=.1;
  wind.connect(lp);lp.connect(air);air.connect(mix);wind.start();
  return ctx;
 }
 function set(on){enabled=on;show();try{localStorage.setItem('nightwatch-sound',on?'on':'off');}catch{}
  if(on){try{boot()?.resume().catch(()=>{});}catch{}}
  if(ctx&&ctx.state!=='closed')mix.gain.setTargetAtTime(on?.45:0,ctx.currentTime,.12);
 }
 function unlock(){
  if(!enabled)return;
  try{engaged=true;boot()?.resume().catch(()=>{});}catch{}
 }
 function tone(f0,f1,span,vol,type='sine',delay=0,pan=0){
  if(!enabled||!engaged||!ctx||ctx.state!=='running')return;
  const t=ctx.currentTime+delay,o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+span);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.021);g.gain.exponentialRampToValueAtTime(.0001,t+span);
  o.connect(g);
  if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=Math.max(-.85,Math.min(.85,pan));g.connect(p);p.connect(mix);}else g.connect(mix);
  o.start(t);o.stop(t+span+.025);
 }
 let seen=new Map(),known=new WeakSet(),phase='',stepAt=0;
 function step(t){
  if(t-stepAt<.30)return;stepAt=t;
  tone(117,52,.16,.055,'triangle');
 }
 function tick(s,isPaused){
  if(phase!==s.phase){
   seen.clear();phase=s.phase;
   if(phase==='battle'){tone(107,55,.65,.13,'triangle');tone(165,86,.57,.08,'sine',.12);}
   if(phase==='reward'){for(const [i,f] of [196,293.66,392].entries())tone(f,f,.36,.068,'sine',i*.107);}
  }
  if(isPaused||s.phase!=='battle'||document.hidden)return;
  for(const w of s.turrets){
   const prev=seen.get(w.itemId)??0;seen.set(w.itemId,w.fireCount);
   if(w.fireCount<=prev)continue;
   if(w.element==='magic'){tone(520,146,.26,.14,'triangle',0,.55);tone(975,365,.31,.085,'sine',.019,.55);}
   else tone(180,72,.125,.078,'triangle',0,-.53);
  }
  for(const m of s.combatMarks??[]){
   if(known.has(m))continue;known.add(m);
   if(m.kind==='arcane'){tone(190,66,.21,.13,'triangle');if(m.killed)tone(603,360,.22,.058,'sine');}
   if(m.kind==='leak'||m.kind==='block')tone(99,38,.32,.13,'triangle');
  }
 }
 button.onclick=()=>{unlock();set(!enabled);};
 document.addEventListener('pointerdown',e=>{if(e.target!==button)unlock();},{passive:true});
 document.addEventListener('keydown',e=>{if(e.isTrusted&&!e.repeat)unlock();},{passive:true});
 document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend().catch(()=>{});else if(engaged&&enabled)ctx.resume().catch(()=>{});});
 show();
 window.NightwatchAudio={tick,step,deploy:level=>{tone(246,185,.24,.075,'triangle');if(level)tone(370,495,.31,.07,'sine',.052);}};
})();
