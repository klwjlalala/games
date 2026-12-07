/* Shared, projection-independent combat cues for 3D and compatible rendering. */
(() => {
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 function marks(ctx,marks=[],project){
  ctx.save();
  for(const m of marks){
   const gate=m.kind==='leak'||m.kind==='block';
   const [x,y]=project(m.x,m.y,gate?20:22);
   const progress=1-Math.max(0,m.life/m.total),radius=gate?22:15;
   const color=m.kind==='leak'?'#ff967d':m.kind==='block'?'#ffe194':m.kind==='arcane'?'#b5c8ff':'#ffe4ac';
   if(!reduced.matches&&m.kind==='arcane'){
    const radius=m.killed?31:22,pr=progress;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const haze=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,radius*(.4+pr)));
    haze.addColorStop(0,'#fff4fa');haze.addColorStop(.24,'#ad80ff92');haze.addColorStop(1,'#633dd400');
    ctx.globalAlpha=(1-pr)**2*.78;ctx.fillStyle=haze;
    ctx.fillRect(x-radius*2,y-radius*2,radius*4,radius*4);
    ctx.fillStyle='#cfb5ff';
    for(let i=0;i<9;i++){const a=(i/9)*Math.PI*2+(m.targetId??0),d=(.18+pr)*radius*(.66+i%3*.23);
     ctx.beginPath();ctx.ellipse(x+Math.cos(a)*d,y+Math.sin(a)*d*.67,Math.max(.45,2.1*(1-pr)),.95,a,0,Math.PI*2);ctx.fill();
    }
    if(m.firstStaff&&pr<.94){
     ctx.globalAlpha=(1-pr)*.8;ctx.strokeStyle='#f8d8ff';ctx.lineWidth=1.5;
     ctx.beginPath();ctx.ellipse(x,y,8+pr*28,3+pr*11,0,0,Math.PI*2);ctx.stroke();
    }
    ctx.restore();
   }
   if(!reduced.matches){
    ctx.globalAlpha=(1-progress)*.83;
    ctx.beginPath();ctx.lineWidth=gate?3:2;ctx.strokeStyle=color;
    ctx.ellipse(x,y,radius*(1+progress*.85),radius*.53*(1+progress*.55),0,0,Math.PI*2);ctx.stroke();
   }
   if(window.NightwatchView?.active()==='wall'&&!gate)continue;
   const desc=m.kind==='block'?'挡下':gate?'城门 −'+m.amount:(m.killed?'击倒 −':'−')+m.amount;
   ctx.font='700 '+(gate?17:14)+'px system-ui, sans-serif';
   ctx.textAlign='center';ctx.lineWidth=3;ctx.globalAlpha=Math.min(1,(1-progress)*2.7);
   ctx.strokeStyle='#172022';ctx.fillStyle=color;
   const ty=y-19-(reduced.matches?0:progress*17);
   ctx.strokeText(desc,x,ty);ctx.fillText(desc,x,ty);
  }
  ctx.restore();
 }
 function gate(ctx,monsters,project,gateX){
  const lanes=new Map();
  for(const m of monsters){if(m._dead||m.x<=gateX||m.x>gateX+138)continue;
   const old=lanes.get(m.lane);if(!old||old.x>m.x)lanes.set(m.lane,m);}
  if(!lanes.size)return;
  ctx.save();
  for(const m of lanes.values()){
   const [x,y]=project(gateX+8,m.y,5);
   ctx.globalAlpha=.72;ctx.strokeStyle='#ef9d72';ctx.lineWidth=2.4;ctx.lineCap='round';
   ctx.beginPath();ctx.moveTo(x-10,y+4);ctx.lineTo(x,y-4);ctx.lineTo(x+10,y+4);ctx.stroke();
  }
  ctx.restore();
 }
 function flash(ctx,x,y,age,magic){
  if(reduced.matches)return;
  ctx.save();
  const r=5+age*8;ctx.globalAlpha=1-age;ctx.strokeStyle=magic?'#becdff':'#fff0be';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x+r,y);ctx.moveTo(x,y-r);ctx.lineTo(x,y+r);ctx.stroke();
  ctx.beginPath();ctx.fillStyle='#fff7df';ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 function spell(ctx,x,y,charge,release,t,scale=1){
  if(!Number.isFinite(x+y)||charge<=.025&&release<=.01)return;
  const r=(6+charge*18+release*24)*scale;
  ctx.save();ctx.translate(x,y);ctx.globalCompositeOperation='lighter';
  const g=ctx.createRadialGradient(0,0,0,0,0,r*2.3);
  g.addColorStop(0,'#f9e8ff');g.addColorStop(.18,'#b491ff');g.addColorStop(.45,'#7650df86');g.addColorStop(1,'#7542e100');
  ctx.globalAlpha=.25+charge*.44+release*.28;ctx.fillStyle=g;ctx.fillRect(-r*3,-r*3,r*6,r*6);
  if(!reduced.matches){
   ctx.globalAlpha=.25+charge*.54;ctx.strokeStyle='#dfbcff';ctx.lineWidth=Math.max(.8,1.55*scale);
   for(let k=0;k<3;k++){ctx.beginPath();ctx.ellipse(0,0,r*(1+k*.14),r*(.47+k*.12),t*(k%2?-1:1)*2+k*Math.PI/3,t*5+k,t*5+k+Math.PI*1.47);ctx.stroke();}
  }
  ctx.restore();
 }
 function bolt(ctx,a,b,travel,scale=1){
  if(!Number.isFinite(a[0]+a[1]+b[0]+b[1]))return;
  const w=Math.max(.9,scale*(1.2+3*(1-travel))),d=Math.hypot(a[0]-b[0],a[1]-b[1]);
  if(d>450)return;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
  const g=ctx.createLinearGradient(...a,...b);g.addColorStop(0,'#7953ff00');g.addColorStop(.63,'#9b7bffbc');g.addColorStop(1,'#ffefff');
  ctx.strokeStyle=g;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
  ctx.fillStyle='#f3daff';ctx.beginPath();ctx.arc(...b,w*.6,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 window.NightwatchFX={marks,gate,flash,spell,bolt};
})();
