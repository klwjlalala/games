/* Shared camera and emplacement coordinates; presentation only. */
(()=>{
 const W=1080,H=480,fov=56;
 const baseEye={x:-2.78,y:2.73,z:0},choices=[-.22,0,.22];
 let manual=null,look=1,phase='',mode='';
 const by=id=>document.getElementById(id);
 const active=()=>manual??'wall';
 const camPitch=eye=>-.21-Math.max(0,Math.min(1,(eye.x+2.76)/1.02))*.15;
 function show(){
  const wall=active()==='wall';
  document.body.dataset.view=active();
  by('wallView').setAttribute('aria-pressed',String(wall));
  by('overviewView').setAttribute('aria-pressed',String(!wall));
  by('wallLook').hidden=!wall;
  by('wallDirection').textContent=['左侧','正前','右侧'][look];
  by('viewEngine').textContent=mode==='three'?'3D 模型':'兼容画面';
  by('wallLeft').disabled=look===0;by('wallRight').disabled=look===2;
 }
 function choose(view){manual=view;show();}
 function turn(n){if(active()!=='wall')return;look=Math.max(0,Math.min(2,look+n));show();}
 function sync(next,renderer){
  if(next!==phase||renderer!==mode){
   if(next==='battle'&&phase!=='battle'&&manual===null)look=1;
   phase=next;mode=renderer;show();
  }
 }
 const project=(x,y,z)=>{
  const eye=window.NightwatchRampart?.eye??baseEye,pitch=camPitch(eye),a=choices[look],dx=x-eye.x,dy=y-eye.y,dz=z-eye.z, cs=Math.cos(a),sn=Math.sin(a);
  const forward=dx*cs+dz*sn,side=-dx*sn+dz*cs;
  const depth=Math.max(.16,forward*Math.cos(pitch)+dy*Math.sin(pitch));
  const up=dy*Math.cos(pitch)-forward*Math.sin(pitch);
  const f=(H/2)/Math.tan(fov*Math.PI/360);
  return [W/2+side*f/depth,H/2-up*f/depth];
 };
 // Near row: runic staff sockets and bow embrasures. Further pieces occupy back rows.
 const mount=(i,shield=false)=>{
  const rank=Math.floor(i/3),col=i%3;
  if(shield) return {x:-.70-rank*.30,y:1.48,z:[-.49,.49,-2.20][col]};
  return {x:-.62-rank*.57,y:1.57+rank*.06,z:[-1.45,1.33,2.24][col]+(rank%2?.18:0)};
 };
 const charge=(w,s)=>{
  if(!w||w.element!=='magic'||s.phase!=='battle'||w.cool<=0||w.cool>.28)return 0;
  const ready=s.monsters.some(m=>!m._dead&&m.hp>0&&m.x-181<=w.range);
  return ready?Math.max(0,1-w.cool/.28):0;
 };
 by('wallView').onclick=()=>choose('wall');by('overviewView').onclick=()=>choose('overview');
 by('wallLeft').onclick=()=>turn(-1);by('wallRight').onclick=()=>turn(1);
 by('wallDirection').onclick=()=>{look=1;show();};
 document.addEventListener('keydown',e=>{
  if(active()!=='wall'||e.altKey||e.ctrlKey||e.metaKey||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)||!['q','r','Q','R'].includes(e.key))return;
  if(document.getElementById('overlay')?.classList.contains('hidden')===false)return;
  turn(e.key.toLowerCase()==='q'?-1:1);
 });
 window.NightwatchView={active,sync,project,mount,charge,get eye(){return window.NightwatchRampart?.eye??baseEye},get pitch(){return camPitch(window.NightwatchRampart?.eye??baseEye)},fov,yaw:()=>choices[look]};
})();
