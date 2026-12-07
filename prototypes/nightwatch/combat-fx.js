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
   if(!reduced.matches){
    ctx.globalAlpha=(1-progress)*.83;
    ctx.beginPath();ctx.lineWidth=gate?3:2;ctx.strokeStyle=color;
    ctx.ellipse(x,y,radius*(1+progress*.85),radius*.53*(1+progress*.55),0,0,Math.PI*2);ctx.stroke();
   }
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
 window.NightwatchFX={marks,gate,flash};
})();
