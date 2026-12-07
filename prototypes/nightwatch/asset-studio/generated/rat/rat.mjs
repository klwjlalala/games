export function buildRat(THREE) {
const T=THREE,P=Math.PI,U=P*2,V=(x,y,z)=>new T.Vector3(x,y,z);
const root=new T.Group(),clips=[],legs=[],tail=[],nodes=[];
root.name="Rat_Root";
let id=0,seed=150731;
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const colors=[
0x625448,0x493e35,0x746354,0x887563,0x50443b,
0x998370,0x805c4d,0x987362,0x563c34,0x634238,
0x694b44,0x291d19,0xd8c69b,0x514235,0xd68b20,
0xf4b742,0x100c09,0xffedca
];
const M=colors.map((color,i)=>new T.MeshStandardMaterial({
color,metalness:0,roughness:i>=14?.34:i===10?.48:.9,
emissive:i===14?0xa44d08:i===17?0xffdca0:0,
emissiveIntensity:i===14?.32:i===17?.25:0
}));
const fur=()=>[0,0,1,2,2,3][Math.floor(rnd()*6)];
function J(parent,name,x=0,y=0,z=0,animated=true){
const n=new T.Group();
n.name="Rat_"+name;
n.position.set(x,y,z);
parent.add(n);
if(animated)nodes.push(n);
return n;
}
function mesh(p,g,m){
const n=new T.Mesh(g,M[m]);
n.name="Rat_Mesh_"+(++id);
n.castShadow=n.receiveShadow=true;
p.add(n);
return n;
}
const spheres=[new T.SphereGeometry(1,12,8),new T.SphereGeometry(1,8,5)];
function E(p,m,x,y,z,a,b,c,rx=0,ry=0,rz=0,small=0){
const n=mesh(p,spheres[small],m);
n.position.set(x,y,z);
n.scale.set(a,b,c);
n.rotation.set(rx,ry,rz);
return n;
}
function geo(p,m,v,f){
const g=new T.BufferGeometry();
g.setAttribute("position",new T.Float32BufferAttribute(v,3));
g.setIndex(f);
g.computeVertexNormals();
g.computeBoundingSphere();
return mesh(p,g,m);
}
function rings(p,m,rows,n,make){
const v=[],f=[];
rows.forEach((r,i)=>{
for(let j=0;j<n;j++)v.push(...make(r,i,U*j/n));
});
for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){
const a=i*n+j,b=i*n+(j+1)%n,c=a+n,d=b+n;
f.push(a,b,c,b,d,c);
}
const k=v.length/3,end=(rows.length-1)*n;
for(const start of [0,end]){
const c=V(0,0,0);
for(let j=0;j<n;j++)c.add(V(...v.slice((start+j)*3,(start+j)*3+3)));
v.push(...c.multiplyScalar(1/n).toArray());
}
for(let j=0;j<n;j++){
const b=(j+1)%n;
f.push(k,b,j,k+1,end+j,end+b);
}
return geo(p,m,v,f);
}
function O(p,m,r,n=14){
return rings(p,m,r,n,([z,y,x,h],i,a)=>{
const k=1+.018*Math.sin(a*5+i*1.7);
return [Math.cos(a)*x*k,y+Math.sin(a)*h*k,z];
});
}
function S(p,m,pts,rs,n=6){
const q=pts.map(a=>V(...a));
let prev;
return rings(p,m,q,n,(c,i,a)=>{
const t=q[Math.min(i+1,q.length-1)].clone()
.sub(q[Math.max(i-1,0)]).normalize();
let b=prev?prev.clone():Math.abs(t.y)>.9?V(1,0,0):V(0,1,0);
b.addScaledVector(t,-b.dot(t));
if(b.lengthSq()<1e-8)b=V(1,0,0).cross(t);
if(b.lengthSq()<1e-8)b=V(0,0,1).cross(t);
b.normalize();prev=b;
const d=t.clone().cross(b),r=rs[i],x=Array.isArray(r)?r[0]:r,
y=Array.isArray(r)?r[1]:r;
return c.clone().addScaledVector(b,x*Math.cos(a))
.addScaledVector(d,y*Math.sin(a)).toArray();
});
}
function F(p,a,d,l,w,m=fur()){
const x=V(...a),v=V(...d).normalize();
S(p,m,[a,x.clone().addScaledVector(v,l*.46).toArray(),
x.clone().addScaledVector(v,l).toArray()],
[[w*.75,w],[w*.48,w*.67],.002],5);
}
const fall=J(root,"DeathPivot",0,.82,0);
const rig=J(fall,"Armature",0,-.82,0,false);
const torso=J(rig,"Torso",0,.87,-.12);
const body=J(torso,"Body");
O(body,0,[[-.94,.02,.12,.15],[-.8,.1,.42,.47],
[-.53,.18,.62,.68],[-.2,.21,.65,.74],[.14,.12,.6,.66],
[.43,.01,.51,.52],[.65,-.07,.36,.37],[.76,-.08,.2,.23]],18);
E(body,4,0,-.28,.04,.48,.32,.66);
for(let i=0;i<9;i++){
const t=i/8;
F(body,[(rnd()-.5)*.12,.53+Math.sin(P*t)*.36,.46-t*1.18],
[0,.65,-1],.16+rnd()*.09,.1);
}
for(const s of [-1,1])for(let j=0;j<3;j++)for(let i=0;i<7;i++){
const t=i/6,a=.23+j*.46,k=.82+.18*Math.sin(P*t);
F(body,[s*.6*Math.cos(a)*k,.12+.68*Math.sin(a)*k,.42-t*1.12],
[s*.25,-.18+j*.1,-1],.19+rnd()*.1,.075+rnd()*.035);
}
const head=J(torso,"Head",0,-.01,.6);
O(head,2,[[-.25,.03,.24,.28],[-.08,.07,.43,.4],
[.15,.06,.47,.42],[.36,.01,.39,.33],[.53,-.07,.29,.25],
[.72,-.13,.19,.16],[.8,-.13,.1,.1]],16);
O(head,5,[[.33,-.12,.24,.16],[.49,-.14,.31,.18],
[.66,-.15,.25,.15],[.8,-.13,.16,.11],[.84,-.12,.09,.07]]);
E(head,10,0,-.105,.823,.163,.106,.095,-.13);
E(head,7,0,-.052,.867,.096,.025,.027,0,0,0,1);
const jaw=J(head,"Jaw",0,-.2,.15),ears=[];
O(jaw,1,[[-.12,-.025,.18,.08],[.08,-.055,.29,.12],
[.28,-.055,.28,.11],[.46,-.025,.2,.085],[.57,.005,.1,.055]],12);
E(jaw,11,0,.028,.29,.235,.038,.27);
for(const s of [-1,1]){
const tag=s<0?"L":"R";
E(head,5,s*.14,-.18,.61,.18,.13,.23,0,s*.13);
E(head,0,s*.33,-.12,.12,.22,.25,.33,-.12,s*.22);
E(head,11,s*.083,-.13,.892,.046,.026,.017,0,s*.3,0,1);
for(let i=0;i<5;i++)F(head,[s*(.32+i*.018),.16-i*.085,.23-i*.045],
[s*.85,-.23,-.9],.21+rnd()*.06,.09,i%2?2:3);
for(let i=0;i<4;i++){
F(head,[s*(.07+i*.08),.37-i*.025,.18],[s*.22,.4,-1],.2,.07);
E(head,1,s*(.22+i%2*.025),-.13-Math.floor(i/2)*.065,
.66-i%2*.09,.013,.014,.013,0,0,0,1);
}
const eye=J(head,"Eye_"+tag,s*.325,.105,.365,false);
eye.rotation.y=s*.7;
E(eye,11,0,0,0,.164,.139,.08);
E(eye,8,0,-.025,.037,.141,.114,.062);
E(eye,14,0,0,.061,.119,.106,.058);
E(eye,15,-s*.012,0,.106,.071,.086,.021,0,0,0,1);
E(eye,16,-s*.012,.002,.125,.032,.071,.014,0,0,0,1);
E(eye,17,-.029,.039,.136,.022,.024,.009,0,0,0,1);
E(eye,3,-s*.016,.112,.045,.182,.073,.107,0,0,s*.32);
const ear=J(head,"Ear_"+tag,s*.335,.275,-.055);
ears.push(ear);
ear.rotation.set(-.17,s*.26,-s*.37);
const outline=[[-.12,0],[-.23,.15],[-.25,.34],[-.19,.51],
[-.06,.64],[.1,.7],[.24,.65],[.31,.53],[.3,.4],
[.19,.34],[.3,.25],[.25,.16],[.14,.14],[.13,.05],[.02,-.02]];
const n=outline.length,v=[],f=[],groups=[];
for(const [k,z] of [[.88,-.075],[1,.015],[.8,.07],[.48,-.005]])
for(const [x,y] of outline)v.push(s*x*k,.29+(y-.29)*k,z-.035*y);
const tri=(a,b,c)=>s>0?f.push(a,c,b):f.push(a,b,c);
for(let i=0;i<3;i++){
const start=f.length;
for(let j=0;j<n;j++){
const a=i*n+j,b=i*n+(j+1)%n;
tri(a,b,a+n);tri(b,b+n,a+n);
}
groups.push([start,f.length-start,i]);
}
v.push(0,.29,-.11,0,.29,-.055);
for(let k=0;k<2;k++){
const start=f.length;
for(let j=0;j<n;j++){
const b=(j+1)%n;
if(k)tri(n*4+1,n*3+j,n*3+b);
else tri(n*4,b,j);
}
groups.push([start,f.length-start,k?2:0]);
}
const em=geo(ear,2,v,f);
em.material=[M[2],M[7],M[9]];
groups.forEach(g=>em.geometry.addGroup(...g));
S(ear,6,[[-s*.09,.1,.04],[-s*.13,.24,.04],
[-s*.09,.36,.025],[s*.02,.42,.015],[s*.1,.39,.005]],
[.062,.054,.046,.033,.008],7);
E(ear,0,0,.035,-.015,.17,.14,.13);
S(head,12,[[s*.066,-.22,.745],[s*.067,-.32,.775],
[s*.063,-.43,.75],[s*.055,-.455,.72]],
[[.062,.053],[.056,.049],[.041,.037],[.03,.028]]);
for(let i=0;i<2;i++){
const x=s*(.25-i*.025),z=.4+i*.125;
S(head,12,[[x,-.205,z],[x*1.015,-.265,z+.012],
[x*.96,-.335,z+.035]],[.043,.03,.003]);
}
S(jaw,12,[[s*.21,.02,.32],[s*.2,.075,.34],
[s*.19,.11,.36]],[.035,.023,.003]);
for(const front of [true,false]){
const name=(front?"Front_":"Hind_")+tag,a=front?.35:.43,
b=front?.225:.255,y=front?.575:.655,z=front?.39:-.65;
const hip=J(rig,"Hip_"+name,s*(front?.39:.45),y,z);
const knee=J(hip,"Knee_"+name,0,-a,0);
const foot=J(knee,"Foot_"+name,0,-b,0);
E(hip,0,s*.025,-a*.37,front?-.025:-.065,
front?.205:.295,front?.285:.36,front?.24:.34,front?-.12:.22);
E(knee,2,0,-b*.34,.015,front?.125:.153,b*.72,.15);
E(foot,6,0,.005,.045,front?.147:.168,.09,front?.2:.22);
for(let i=0;i<3;i++)F(hip,[s*(front?.15:.23),-.035-i*.09,.075-i*.035],
[s*.2,-1,-.28],.16,.075);
for(let i=0;i<4;i++){
const u=i-1.5,x=u*(front?.075:.085),z=.18-Math.abs(u)*.027;
E(foot,7,x,-.016,z,.052,.061,.103,-.12,u*.11,0,1);
S(foot,13,[[x,.002,z+.065],[x+u*.007,-.02,z+.117],
[x+u*.012,-.058,z+.151],[x+u*.014,-.082,z+.164]],
[.04,.032,.019,.002]);
}
legs.push({s,front,a,b,y,z,hip,knee,foot});
}
}
function ik(l,dz=0,lift=0,dy=0){
const {a,b,front,hip,knee,foot}=l;
hip.position.y=l.y+dy;
const y=hip.position.y-.085-lift,z=(front?.13:.16)+dz;
const d=T.MathUtils.clamp(Math.hypot(y,z),Math.abs(a-b)+.0001,a+b-.0001);
const acos=x=>Math.acos(T.MathUtils.clamp(x,-1,1));
const s=front?-1:1,h=Math.atan2(-z,y)+s*acos((a*a+d*d-b*b)/(2*a*d));
const k=-s*(P-acos((a*a+b*b-d*d)/(2*a*b)));
hip.rotation.set(h,0,0);knee.rotation.set(k,0,0);foot.rotation.set(-h-k,0,0);
}
legs.forEach(l=>ik(l));
const tb=J(torso,"TailBase",0,-.05,-.85);
const pts=[[0,0,0],[.16,-.04,-.25],[.39,-.09,-.49],[.66,-.17,-.64],
[.91,-.28,-.65],[1.1,-.4,-.51],[1.13,-.5,-.29],
[1.02,-.57,-.08],[.84,-.62,.08],[.7,-.65,.23],[.66,-.67,.39]];
const rs=[.145,.132,.118,.105,.092,.08,.069,.058,.046,.032,.008];
let parent=tb;
for(let i=0;i<pts.length-1;i++){
const p=V(...pts[i]),d=V(...pts[i+1]).sub(p);
const offset=i?p.clone().sub(V(...pts[i-1])):V(0,0,0);
const n=J(parent,"Tail_"+i,...offset.toArray()),r=rs[i],q=rs[i+1];
const pos=t=>d.clone().multiplyScalar(t).toArray(),rad=t=>r+(q-r)*t;
S(n,6,[pos(0),pos(.22),pos(.72),pos(1)],[r,rad(.22)*1.025,rad(.72),q],9);
for(const t of [.12,.58])S(n,8,[pos(t-.018),pos(t),pos(t+.018)],
[rad(t)*1.013,rad(t)*1.032,rad(t)*1.005],9);
if(i<pts.length-2)E(n,6,...d.toArray(),q,q,q,0,0,0,1);
tail.push(n);parent=n;
}
root.updateMatrixWorld(true);
rig.position.y-=new T.Box3().setFromObject(root,true).min.y;
const rest=new Map(nodes.map(n=>[n,{p:n.position.clone(),q:n.quaternion.clone(),
e:n.rotation.clone(),s:n.scale.clone()}]));
function reset(){
nodes.forEach(n=>{const r=rest.get(n);
n.position.copy(r.p);n.quaternion.copy(r.q);n.scale.copy(r.s);});
}
function R(n,x=0,y=0,z=0){
const e=rest.get(n).e;
n.rotation.set(e.x+x,e.y+y,e.z+z);
}
function D(n,x=0,y=0,z=0){
n.position.copy(rest.get(n).p).add(V(x,y,z));
}
function wave(p,k){
R(tb,.025*Math.sin(p),k*.65*Math.sin(p+.3));
tail.forEach((n,i)=>R(n,.008*Math.sin(p-i*.43),
k*.24*(i+1)/tail.length*Math.sin(p-i*.58)));
}
function env(u,a){
for(let i=2;i<a.length;i+=2)if(u<=a[i]){
let t=(u-a[i-2])/(a[i]-a[i-2]);t=Math.max(0,t);t=t*t*(3-2*t);
return a[i-1]+(a[i+1]-a[i-1])*t;
}
return a[a.length-1];
}
function bake(name,dur,pose){
const count=Math.ceil(dur*36),times=[],tracks=[];
const buf=nodes.map(n=>({n,p:[],q:[],s:[]}));
for(let i=0;i<=count;i++){
const u=i/count;times.push(u*dur);reset();pose(u);
for(const b of buf){
const q=b.n.quaternion.clone(),k=b.q.length;
if(k&&q.dot(new T.Quaternion().fromArray(b.q,k-4))<0)
q.set(-q.x,-q.y,-q.z,-q.w);
b.p.push(...b.n.position.toArray());
b.q.push(...q.toArray());b.s.push(...b.n.scale.toArray());
}
}
for(const b of buf){
const r=rest.get(b.n);
for(const [key,prop,C] of [["p","position",T.VectorKeyframeTrack],
["q","quaternion",T.QuaternionKeyframeTrack],["s","scale",T.VectorKeyframeTrack]]){
const ref=r[key].toArray(),a=b[key];
if(a.some((v,i)=>Math.abs(v-ref[i%ref.length])>1e-6))
tracks.push(new C(b.n.name+"."+prop,times,a));
}
}
reset();clips.push(new T.AnimationClip("RatArmature|Rat_"+name,dur,tracks));
}
bake("Idle",2,u=>{
const p=U*u,b=Math.sin(p);
D(torso,0,.012*b);
body.scale.set(1+.018*b,1+.035*b,1+.008*b);
R(head,.025*b);R(jaw,.025*(1+b));
ears.forEach((n,i)=>R(n,.025*Math.sin(p+i),0,.045*(1-2*i)*Math.sin(p+i+1)));
wave(p,.045);
});
bake("Walk",.48,u=>{
const p=U*u,b=.024*Math.cos(2*p);
D(torso,0,b);R(torso,.035*Math.sin(2*p));
R(head,-.055*Math.sin(2*p),.035*Math.sin(p));
R(jaw,.055+.025*Math.sin(2*p));
ears.forEach((n,i)=>R(n,.09*Math.sin(p+.6+i*.4)));
for(const l of legs){
const c=(u+((l.front===(l.s<0))?0:.5))%1;
const stride=l.front?.17:.18,k=c<.57?c/.57:(c-.57)/.43;
const dz=c<.57?stride*(1-2*k):stride*(-1+2*k*k*(3-2*k));
ik(l,dz,c<.57?0:.15*Math.pow(Math.sin(P*k),1.35),b*.45);
}
wave(p,.11);
});
bake("Attack",.76,u=>{
const c=env(u,[0,0,.23,1,.4,0,1,0]);
const a=env(u,[0,0,.23,0,.43,1,.56,.82,.8,.12,1,0]);
const o=env(u,[0,0,.17,.14,.38,.72,.47,.82,.55,.025,.72,.1,1,0]);
D(torso,0,-.085*c+.045*a,.065*a-.035*c);
R(torso,-.08*c+.14*a);
body.scale.set(1+.035*c,1-.055*c,1+.035*a);
D(head,0,.035*c-.025*a,.19*a-.075*c);
R(head,-.2*c+.12*a);R(jaw,o);
ears.forEach((n,i)=>R(n,.32*c+.2*a,0,.11*a*(1-2*i)));
const lift=env(u,[0,0,.23,0,.36,.13,.43,.09,.52,0,1,0]);
const reach=env(u,[0,0,.23,-.04,.44,.14,.55,.14,.77,.03,1,0]);
legs.forEach(l=>l.front?ik(l,reach,lift,-.065*c):ik(l,0,0,-.085*c+.012*a));
R(tb,-.12*c,.1*a);
tail.forEach((n,i)=>R(n,0,.035*a*Math.sin(i*.6)));
});
bake("Death",1.08,u=>{
const a=env(u,[0,0,.14,-.1,.32,.38,.62,1,.76,.97,.9,1,1,1]);
const b=env(u,[0,0,.2,.15,.48,.85,.75,1,1,1]);
R(fall,.08*b,0,-1.48*a);
R(head,.18*b,-.13*b,.12*b);R(jaw,.25*b);
ears.forEach((n,i)=>R(n,(.38-i*.14)*b,0,(i?-.25:.16)*b));
body.scale.set(1+.025*b,1-.035*b,1);
legs.forEach(l=>{
R(l.hip,(l.front?-.32:.38)*b,.1*l.s*b,.3*l.s*b);
R(l.knee,(l.front?.48:-.48)*b);R(l.foot,.3*b);
});
R(tb,.12*b,-.1*b);
tail.forEach((n,i)=>R(n,-.025*b,-.055*b*i/tail.length));
root.updateMatrixWorld(true);
fall.position.y-=new T.Box3().setFromObject(root,true).min.y;
});
function batch(p){
const buckets=new Map();
for(const n of [...p.children]){
if(n.isGroup)batch(n);
else if(n.isMesh&&!Array.isArray(n.material)){
const k=n.material.uuid;
if(!buckets.has(k))buckets.set(k,[]);
buckets.get(k).push(n);
}
}
for(const list of buckets.values()){
if(list.length<2)continue;
const v=[],f=[],norm=[];
for(const n of list){
n.updateMatrix();
const g=n.geometry,a=g.attributes.position,b=g.attributes.normal,
k=v.length/3,nm=new T.Matrix3().getNormalMatrix(n.matrix);
for(let i=0;i<a.count;i++){
v.push(...V(0,0,0).fromBufferAttribute(a,i).applyMatrix4(n.matrix).toArray());
norm.push(...V(0,0,0).fromBufferAttribute(b,i).applyNormalMatrix(nm).toArray());
}
for(let i=0;i<g.index.count;i++)f.push(k+g.index.getX(i));
}
const g=new T.BufferGeometry();
g.setAttribute("position",new T.Float32BufferAttribute(v,3));
g.setAttribute("normal",new T.Float32BufferAttribute(norm,3));
g.setIndex(f);g.computeBoundingSphere();
mesh(p,g,M.indexOf(list[0].material));
list.forEach(n=>p.remove(n));
}
}
reset();batch(root);
root.animations=clips;
root.userData={assetId:"15",assetName:"Rat",displayName:"掠粮鼠",
forwardAxis:"+Z",upAxis:"+Y"};
root.updateMatrixWorld(true);
return {root,clips};
}
