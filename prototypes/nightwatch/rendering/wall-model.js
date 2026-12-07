/* The eastern curtain wall: art-built masonry, battlements and fixed emplacement pads. */
export function buildRampart(T,slots){
 const root=new T.Group();root.name='EasternCurtainWall';
 let seed=72391; const rng=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const palette=[0xacafa8,0x979f99,0xb4b0a2,0xa7a99c,0xbab6aa,0x9baba2];
 const dark=new T.MeshStandardMaterial({color:0x353e3b,roughness:.99});
 const iron=new T.MeshStandardMaterial({color:0x413a32,roughness:.66,metalness:.5});
 const brass=new T.MeshStandardMaterial({color:0xa58b53,roughness:.58,metalness:.36});
 const c=document.createElement('canvas');c.width=c.height=192;const ctx=c.getContext('2d');
 if(ctx){
  const data=ctx.createImageData(c.width,c.height);
  for(let i=0;i<data.data.length;i+=4){const g=Math.floor(176+rng()*53+rng()*22);data.data.set([g,g,g-5,255],i);}
  ctx.putImageData(data,0,0);
  for(let i=0;i<280;i++){let x=rng()*192,y=rng()*192;ctx.fillStyle=i%2?'#524f3e2e':'#eee7cd22';ctx.fillRect(x,y,1+rng()*10,.6+rng()*2);}
 }
 const map=ctx?new T.CanvasTexture(c):null;if(map){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1.75,1.75);}
 const stone=new T.MeshStandardMaterial({color:0xffffff,map,bumpMap:map,bumpScale:.027,roughness:.92});
 // The high-detail diffuse map is optional; keep the procedural texture on load failure.
 if(typeof Image!=='undefined'){
  const tex=new T.TextureLoader();
  tex.load('./assets/scenery/fort-limestone.webp',detail=>{
   detail.colorSpace=T.SRGBColorSpace;detail.anisotropy=6;
   detail.wrapS=detail.wrapT=T.RepeatWrapping;
   detail.repeat.set(1.33,1.33);stone.map=detail;stone.needsUpdate=true;
  },undefined,()=>{});
  tex.load('./assets/scenery/fort-limestone-normal.webp',normal=>{
   normal.anisotropy=6;normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.repeat.set(1.33,1.33);
   stone.bumpMap=null;stone.normalMap=normal;stone.normalScale.set(.53,.53);stone.needsUpdate=true;
  },undefined,()=>{});
 }
 const blockFace=new T.Shape();
 blockFace.moveTo(-.46,-.46);blockFace.lineTo(.46,-.46);blockFace.lineTo(.46,.46);blockFace.lineTo(-.46,.46);blockFace.closePath();
 const unit=new T.ExtrudeGeometry(blockFace,{depth:.92,steps:1,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:1,curveSegments:1});unit.center();
 const blocks=[];
 function block(x,y,z,w,h,d,color=palette[Math.floor(rng()*palette.length)]){
  if([x,y,z,w,h,d].every(Number.isFinite)&&Math.min(w,h,d)>0)blocks.push({x,y:y+h/2,z,w,h,d,color});
 }
 function mesh(geo,mat,x,y,z){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;root.add(m);return m;
 }
 function slab(x,y,z,w,h,d,mat){return mesh(new T.BoxGeometry(w,h,d),mat,x,y+h/2,z);}
 // Structural core, recessed from the visible masonry face.
 slab(-2.05,.01,0,3.12,1.45,9.20,dark);
 for(let row=0;row<5;row++){
  const y=.08+row*.286;const sh=row%2?.26:0;
  for(let i=-9;i<=8;i++){
   const z=i*.53+sh;if(Math.abs(z)>4.58||Math.abs(z)<.62+(row===4?-.2:0))continue;
   block(-.443-rng()*.028,y,z,.14+rng()*.06,.260,.515-rng()*.035);
  }
 }
 // Cobblestone deck, staggered seams and a stone rim at the drop.
 for(let r=0;r<7;r++)for(let i=-9;i<=9;i++){
  const z=i*.50+(r%2?.235:0),x=-3.55+r*.46;
  if(Math.abs(z)>4.58)continue;
  block(x,1.44+rng()*.009,z,.445,.125,.477);
 }
 for(let i=-9;i<=9;i++){
  const z=i*.48;
  block(-.47,1.53,z,.37,.20,.46);
  block(-.47,1.72,z,.42,.06,.48,0xafa58a);
  if(i%2===0&&Math.abs(z)>.50){block(-.48,1.78,z,.34,.25,.32);block(-.48,2.03,z,.39,.07,.37,0xaaa38a);}
 }
 // Two end returns frame the playable strip.
 for(const sign of [-1,1])for(let i=0;i<4;i++){
  block(-.83-i*.65,1.55,sign*4.37,.61,.40,.37);block(-.83-i*.65,1.95,sign*4.37,.66,.08,.42,0xa8a089);
 }
 // The cut-stone arch and iron-bound door are visible from tactical view.
 const shape=new T.Shape();shape.moveTo(-.60,0);shape.lineTo(.60,0);shape.lineTo(.60,.59);shape.absarc(0,.59,.60,0,Math.PI,false);shape.closePath();
 const door=mesh(new T.ShapeGeometry(shape,20),new T.MeshStandardMaterial({color:0x4c3229,roughness:.98}),-.462,0,0);door.rotation.y=Math.PI/2;
 for(const z of [-.66,.66])for(let i=0;i<3;i++)block(-.39,i*.214,z,.19,.195,.15,0xa39579);
 for(let i=0;i<=10;i++){const a=i*Math.PI/10;block(-.386,.58+.666*Math.sin(a),.666*Math.cos(a),.21,.087,.14,0xa4977f);}
 for(const y of [.22,.49])slab(-.427,y,0,.05,.042,1.18,iron);
 // Metal socket, edge bars and floor discs make mounts readable with or without an equipped unit.
 for(const slot of slots){
  block(slot.x,slot.y-.10,slot.z,.74,.10,.81,0xa59778);
  const foot=mesh(new T.CylinderGeometry(.35,.36,.035,12),iron,slot.x,slot.y-.002,slot.z);
  const ring=mesh(new T.TorusGeometry(.28,.016,6,24),brass,slot.x,slot.y+.025,slot.z);ring.rotation.x=-Math.PI/2;
  for(const z of [-.31,.31])slab(slot.x,slot.y-.005,slot.z+z,.67,.025,.046,brass);
 }
 const lamps=[],hangings=[];
 const cloth=new T.MeshStandardMaterial({color:0x6f3133,roughness:.93,side:T.DoubleSide});
 const trim=new T.MeshStandardMaterial({color:0xb9945b,roughness:.84,side:T.DoubleSide});
 for(const side of [-1,1]){
  const z=side*4.0;
  slab(-1.02,1.55,z,.13,1.26,.13,iron);
  const bar=mesh(new T.CylinderGeometry(.025,.025,.68,7),brass,-1.01,2.78,z);bar.rotation.x=Math.PI/2;
  const shape=new T.Shape();shape.moveTo(-.29,.41);shape.lineTo(.29,.41);shape.lineTo(.29,-.37);shape.lineTo(.04,-.52);shape.lineTo(-.29,-.44);shape.closePath();
  const flag=mesh(new T.ShapeGeometry(shape),cloth,-1.03,2.36,z);flag.rotation.y=Math.PI/2;flag.castShadow=false;hangings.push({flag,side});
  const insignia=new T.Mesh(new T.CircleGeometry(.094,4),trim);insignia.position.set(0,.05,.006);flag.add(insignia);
 }

 for(const z of [-3.64,-1.53,1.53,3.64]){
  slab(-.98,1.54,z,.18,.77,.18,iron);slab(-.98,2.27,z,.27,.12,.27,brass);
  const light=new T.PointLight(0xffa95f,7.5,5.8,2);light.position.set(-.94,2.47,z);root.add(light);
  const flame=mesh(new T.OctahedronGeometry(.092),new T.MeshBasicMaterial({color:0xffcb79}),-.96,2.45,z);
  lamps.push({flame,light,z});
 }
 // Watch turrets bookend the explorable wall; they sit outside its movement limits.
 for(const side of [-1,1]){
  const x=-.57,z=side*4.48;
  for(let j=0;j<8;j++){
   const radius=.82-j*.023;
   const edge=mesh(new T.CylinderGeometry(radius-.013,radius,.326,10),stone,x,.33+j*.350,z);
   edge.rotation.y=side*.03;
  }
  mesh(new T.CylinderGeometry(.79,.725,.16,10),stone,x,3.22,z);
  mesh(new T.CylinderGeometry(.82,.82,.065,10),stone,x,3.334,z);
  for(let j=0;j<10;j++){
   const angle=j*Math.PI/5,bx=x+Math.cos(angle)*.661,bz=z+Math.sin(angle)*.661;
   block(bx,3.36,bz,.34,.28,.34,0x78776c);
   block(bx,3.63,bz,.40,.076,.40,0xaaa084);
  }
 }
 const matBatch=new T.InstancedMesh(unit,stone,blocks.length); const o=new T.Object3D();
 blocks.forEach((b,i)=>{o.position.set(b.x,b.y,b.z);o.scale.set(b.w,b.h,b.d);o.updateMatrix();matBatch.setMatrixAt(i,o.matrix);matBatch.setColorAt(i,new T.Color(b.color));});
 matBatch.castShadow=matBatch.receiveShadow=true;matBatch.instanceMatrix.needsUpdate=true;root.add(matBatch);
 return {root,blockCount:blocks.length,update(t){for(const {flame,light,z} of lamps){const k=Math.sin(t*9.1+z)*.55+Math.sin(t*14.5-z)*.23;flame.scale.set(1,1.53+k*.26,1);light.intensity=7.5+k*1.4;}for(const {flag,side} of hangings)flag.rotation.y=Math.PI/2+Math.sin(t*1.7+side)*.13;}};
}
