/* Shared camera and emplacement coordinates; presentation only. */
(()=>{
 const W=1080,H=480,fov=56;
 const baseEye={x:-2.78,y:2.73,z:0};
 let manual=null,look=1,heading=0,tilt=0,drag=null,phase='',mode='';
 const bound=(v,l,h)=>Math.max(l,Math.min(h,v));
 const by=id=>document.getElementById(id);
 const active=()=>manual??'wall';
 const camPitch=eye=>-.21-Math.max(0,Math.min(1,(eye.x+2.76)/1.02))*.15+tilt;
 function show(){
  const wall=active()==='wall';
  document.body.dataset.view=active();
  by('wallView').setAttribute('aria-pressed',String(wall));
  by('overviewView').setAttribute('aria-pressed',String(!wall));
  by('wallLook').hidden=!wall;
  by('wallDirection').textContent=['左侧','正前','右侧'][look];
  by('viewEngine').textContent=mode==='three'?'3D 模型':'兼容画面';
  by('wallLeft').disabled=heading<=-.61;by('wallRight').disabled=heading>=.61;
 }
 function choose(view){manual=view;show();}
 function turn(n){if(active()!=='wall')return;heading=bound(heading+n*.30,-.62,.62);look=heading<-.1?0:heading>.1?2:1;show();}
 function sync(next,renderer){
  if(next!==phase||renderer!==mode){

   phase=next;mode=renderer;show();
  }
 }
 const cameraFrame=()=>{
  const eye=window.NightwatchRampart?.eye??baseEye,pitch=camPitch(eye),cs=Math.cos(heading),sn=Math.sin(heading),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const toCamera=(x,y,z)=>{
   const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z,forward=dx*cs+dz*sn;
   return [-dx*sn+dz*cs,dy*cp-forward*sp,forward*cp+dy*sp];
  };
  return {toCamera};
 };
 const perspective=([side,up,depth])=>{
  const f=(H/2)/Math.tan(fov*Math.PI/360),d=Math.max(.13,depth);
  return [W/2+side*f/d,H/2-up*f/d];
 };
 const project=(x,y,z)=>perspective(cameraFrame().toCamera(x,y,z));
 // Near row: runic staff sockets and bow embrasures. Further pieces occupy back rows.
 const mount=(i,shield=false)=>{
  const rank=Math.floor(i/3),col=i%3;
  if(shield) return {x:-.70-rank*.30,y:1.48,z:[-.49,.49,-2.20][col]};
  return {x:-.62-rank*.57,y:1.57+rank*.06,z:[-1.45,1.33,2.24][col]+(rank%2?.18:0)};
 };
 function watchEast(){
  const eye=window.NightwatchRampart?.eye??baseEye;
  // Reframe the playable valley while leaving the player's position and control unchanged.
  heading=bound(Math.atan2(.72-eye.z,7.7-eye.x),-.44,.44);
  tilt=.035;look=heading<-.1?0:heading>.1?2:1;show();
 }
 const charge=(w,s)=>s.phase==='battle'?w?.charge??0:0;
 by('wallView').onclick=()=>choose('wall');by('overviewView').onclick=()=>choose('overview');
 by('wallLeft').onclick=()=>turn(-1);by('wallRight').onclick=()=>turn(1);
 by('wallDirection').onclick=()=>{look=1;heading=0;tilt=0;show();};
 const surface=by('battlefield');
 surface.addEventListener('pointerdown',e=>{
  if(active()!=='wall'||e.button!==0||!by('bottomBag').hidden||!by('overlay').classList.contains('hidden'))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};surface.setPointerCapture(e.pointerId);
 });
 surface.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  heading=bound(heading-(e.clientX-drag.x)*.0032,-.62,.62);
  tilt=bound(tilt+(e.clientY-drag.y)*.0027,-.28,.27);
  drag.x=e.clientX;drag.y=e.clientY;look=heading<-.1?0:heading>.1?2:1;show();
 });
 surface.addEventListener('lostpointercapture',()=>{drag=null;});
 document.addEventListener('keydown',e=>{
  if(active()!=='wall'||e.altKey||e.ctrlKey||e.metaKey||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)||!['q','r','Q','R'].includes(e.key))return;
  if(document.getElementById('overlay')?.classList.contains('hidden')===false)return;
  if(!by('bottomBag').hidden)return;
  turn(e.key.toLowerCase()==='q'?-1:1);
 });
 // A single in-world marker for the item in hand, not a label on every prop.
 function guide(c,t){
  const target=window.NightwatchRampart?.target();
  if(!target||!by('bottomBag').hidden||active()!=='wall')return;
  const v=cameraFrame().toCamera(target.x,target.y+.76,target.z);
  const [rawX,rawY]=perspective(v), x=bound(rawX,45,W-45),y=bound(rawY,47,H-95);
  const edge=x!==rawX||y!==rawY||v[2]<.13,ready=target.d<=1.65;
  c.save();c.translate(x,y);c.globalAlpha=.78+Math.sin(t*4)*.16;
  c.fillStyle='#201c20e6';c.strokeStyle=ready?'#fbe3ae':'#dab477';c.lineWidth=1.6;
  c.beginPath();c.moveTo(0,-9);c.lineTo(8,0);c.lineTo(0,9);c.lineTo(-8,0);c.closePath();c.fill();c.stroke();
  if(!edge){c.beginPath();c.moveTo(0,12);c.lineTo(0,30);c.stroke();}
  c.restore();
 }
 window.NightwatchView={guide,active,sync,project,perspective,cameraFrame,mount,charge,watchEast,get eye(){return window.NightwatchRampart?.eye??baseEye},get pitch(){return camPitch(window.NightwatchRampart?.eye??baseEye)},fov,yaw:()=>heading};
})();
