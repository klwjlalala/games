/* V4: low-poly miniature battlefield. World-space mesh geometry, orthographic camera, face lighting. */
(()=>{'use strict';
const canvas=document.querySelector('#battlefield'),W=1080,H=480,PI=Math.PI,TAU=PI*2;
let c=canvas.getContext('2d');
const wallLayer=Object.assign(document.createElement('canvas'),{width:W,height:H});
const wallCtx=wallLayer.getContext('2d');let lastWall='';
const view=window.NightwatchView;let wall=false,frame=null,masonry=false;
const matte=new Image();matte.src='./assets/scenery/moonlit-pass.webp';
const quarry=new Image();quarry.src='./assets/scenery/fort-limestone.webp';
const silhouettes=Object.fromEntries(Object.entries({"staff":[114,260,5],"rat":[240,183,3]}).map(([kind,[w,h,n]])=>{
 const im=new Image();im.src='./assets/scenery/'+kind+'-turntable.webp';return [kind,{im,w,h,n}];
}));
const ratClips=Object.fromEntries(Object.entries({"walk":[106,86,7],"death":[106,86,6]}).map(([name,[w,h,n]])=>{
 const im=new Image();im.src='./assets/scenery/rat-'+name+'.webp';return [name,{im,w,h,n}];
}));
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
function animatedRat(name,x,z,angle,k,opacity=1,hit=0){
 const sp=ratClips[name];if(!sp.im.complete||!sp.im.naturalWidth)return false;
 const ground=toView([x,0,z]),head=toView([x,45,z]);
 if(ground[2]<.15||head[2]<.15)return true;
 const [px,py]=view.perspective(ground),[,cap]=view.perspective(head);
 const height=Math.min(260,Math.max(3,py-cap)),width=height*sp.w/sp.h;
 if(px+width/2<0||px-width/2>W)return true;
 const row=angle<-.30?0:angle>.30?2:1;
 const frame=reducedMotion.matches?(name==='death'?sp.n-1:0):Math.min(sp.n-1,Math.max(0,Math.floor(k*sp.n)));
 c.save();c.globalAlpha=opacity;c.translate(px,py);
 if(hit>.005)c.rotate(hit*.09);
 c.drawImage(sp.im,frame*sp.w,row*sp.h,sp.w,sp.h,-width/2,-height,width,height);
 c.restore();return true;
}
function renderModelFrame(kind,worldX,baseY,worldZ,topY,angle,{bob=0,roll=0}={}){
 const sprite=silhouettes[kind];if(!sprite?.im.complete||!sprite.im.naturalWidth)return false;
 const ground=toView([worldX,baseY,worldZ]),head=toView([worldX,topY,worldZ]);
 if(ground[2]<.16||head[2]<.16)return true;
 const [x,y]=view.perspective(ground),[,cap]=view.perspective(head);
 const height=Math.min(510,Math.max(4,y-cap)),width=height*sprite.w/sprite.h;
 const i=Math.round((Math.max(-1,Math.min(1,angle))*.5+.5)*(sprite.n-1));
 c.save();c.translate(x,y+bob);c.rotate(roll);
 c.drawImage(sprite.im,i*sprite.w,0,sprite.w,sprite.h,-width/2,-height,width,height);
 c.restore();return true;
}

const P=(x,y,z)=>wall?view.project((x-181)/65,y/65,(z-124)/80):[38+x*.89-(z-130)*.25,216+x*.018+z*.69-y*.91];
const Z=y=>44+(y-209)*1.23;
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>mul(a,1/(Math.hypot(...a)||1));
const overview=norm([.28,.76,1]),light=norm([.65,1,.65]);let camera=overview;let faces=[],ground=null,crowded=false;
const shades=new Map();function shade(color,k){let key=color+Math.round(k*20);if(shades.has(key))return shades.get(key);const n=parseInt(color.slice(1),16),a=[n>>16&255,n>>8&255,n&255].map(v=>Math.round(Math.min(255,v*k)));const v='rgb('+a.join(',')+')';shades.set(key,v);return v}
const NEAR=.13;
function toView(a){return frame.toCamera((a[0]-181)/65,a[1]/65,(a[2]-124)/80);}
function clip(vertices){
 const result=[];
 for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
  const a=vertices[j],b=vertices[i],nearA=a[2]>=NEAR,nearB=b[2]>=NEAR;
  if(nearA!==nearB){const t=(NEAR-a[2])/(b[2]-a[2]);result.push(a.map((value,j)=>j===2?NEAR:value+(b[j]-value)*t));}
  if(nearB)result.push(b);
 }
 return result;
}
function mesh(v,fs,color,two=false){
 const center=mul(v.reduce((a,b)=>add(a,b),[0,0,0]),1/v.length);
 for(const f of fs){
  const vs=f.map(i=>v[i]),mid=mul(vs.reduce((a,b)=>add(a,b),[0,0,0]),1/vs.length);
  let n=norm(cross(sub(vs[1],vs[0]),sub(vs[2],vs[0])));
  if(dot(n,sub(mid,center))<0)n=mul(n,-1);
  const eye=wall?[181+view.eye.x*65,view.eye.y*65,124+view.eye.z*80]:null;
  const facing=dot(n,eye?sub(eye,mid):camera);if(facing<-.01&&!two)continue;if(two&&facing<0)n=mul(n,-1);
  let k=.32+Math.max(0,dot(n,light))*.75+Math.max(0,n[1])*.12;
  if(wall){
   const d=toView(mid)[2],points=vs.map(toView);
   const drawTexture=masonry&&vs.length<=4&&d<6.3&&quarry.complete&&quarry.naturalWidth;
   if(drawTexture){
    const axes=[0,1,2].sort((a,b)=>Math.abs(n[a])-Math.abs(n[b])).slice(0,2);
    const vary=(.5+.5*Math.sin(center[0]*.687+center[1]*.552+center[2]*.939)),crop=.64+vary*.34;
    const flip=(Math.floor(vary*31)%2)?1:-1;
    for(let i=0;i<2;i++){
     const values=vs.map(a=>a[axes[i]]),lo=Math.min(...values),span=Math.max(.001,Math.max(...values)-lo);
     for(let j=0;j<vs.length;j++){const u=(values[j]-lo)/span;points[j].push(((i===0&&flip<0?1-u:u)*crop+(1-crop)*vary)*quarry.naturalWidth);}
    }
   }
   const clipped=clip(points);if(clipped.length<3)continue;
   if(mid[0]>-63&&mid[0]<158&&mid[1]>90){
    const lampZ=[-167,2,246,415].reduce((best,z)=>Math.abs(z-mid[2])<Math.abs(best-mid[2])?z:best,2);
    k+=.30/(1+((mid[0]-116)/66)**2+((mid[1]-151)/52)**2+((mid[2]-lampZ)/49)**2);
   }
   const screen=clipped.map(view.perspective);
   if(screen.every(v=>v[0]<0)||screen.every(v=>v[0]>W)||screen.every(v=>v[1]<0)||screen.every(v=>v[1]>H))continue;
   faces.push({v:screen,uv:drawTexture?clipped.map(v=>v.slice(3)):null,d:-d,color:shade(color,k),stone:masonry});
  }else faces.push({v:vs.map(a=>P(...a)),d:dot(mid,camera),color:shade(color,k)});
 }
}
let grainPattern=null;
// Texture coordinates are fixed to faces, not to the screen. Clip UVs along with near-plane geometry.
function fillStone(f){
 const uv=f.uv;if(!uv)return false;
 c.save();c.globalCompositeOperation='overlay';c.globalAlpha=.82;c.imageSmoothingEnabled=true;
 for(let i=1;i<f.v.length-1;i++){
  const [u,v]=uv[0],[u1,v1]=uv[i],[u2,v2]=uv[i+1],[x,y]=f.v[0],[x1,y1]=f.v[i],[x2,y2]=f.v[i+1];
  const du=u1-u,dv=v1-v,eu=u2-u,ev=v2-v,det=du*ev-eu*dv;
  if(Math.abs(det)<.001)continue;
  const a=((x1-x)*ev-(x2-x)*dv)/det,b=((y1-y)*ev-(y2-y)*dv)/det;
  const d=((x2-x)*du-(x1-x)*eu)/det,e=((y2-y)*du-(y1-y)*eu)/det;
  const shape=new Path2D();shape.moveTo(x,y);shape.lineTo(x1,y1);shape.lineTo(x2,y2);shape.closePath();c.save();c.clip(shape);
  c.transform(a,b,d,e,x-a*u-d*v,y-b*u-e*v);c.drawImage(quarry,0,0);c.restore();
 }
 c.restore();return true;
}
function flush(){
 faces.sort((a,b)=>a.d-b.d);
 for(const f of faces){
  c.beginPath();c.moveTo(...f.v[0]);for(let i=1;i<f.v.length;i++)c.lineTo(...f.v[i]);c.closePath();
  c.fillStyle=f.color;c.fill();
  if(f.stone&&fillStone(f)){c.strokeStyle='#17202c78';c.lineWidth=.75;c.stroke();}
  else if(f.stone){
   if(!grainPattern){
    const tile=document.createElement('canvas');tile.width=144;tile.height=144;
    const tc=tile.getContext('2d'),rand=seed(927);
    for(let i=0;i<2900;i++){tc.fillStyle=i%3===0?'#d5d3bd38':'#131a2760';tc.fillRect(rand()*144,rand()*144,.45+rand()*2.8,.55+rand()*.87);}
    for(let i=0;i<29;i++){const x=rand()*144,y=rand()*144;
     tc.strokeStyle=i%3?'#1a223048':'#ddd1b62e';tc.beginPath();tc.moveTo(x,y);tc.lineTo(x+4+rand()*8,y-2+rand()*4);tc.lineTo(x+8+rand()*11,y-5+rand()*10);tc.stroke();}
    grainPattern=c.createPattern(tile,'repeat');
   }
   c.fillStyle=grainPattern;c.globalAlpha=.52;c.fill();c.globalAlpha=1;
   c.strokeStyle='#302c2780';c.lineWidth=.65;c.stroke();
  }else{c.strokeStyle=f.color;c.lineWidth=.7;c.stroke();}
 }
 faces.length=0;
}
function stoneBlock(x,y,z,w,h,d,col){
 const m=Math.min(w,h,d)*.22,vs=[],fs=[];
 for(const [inset,yy] of [[m,y],[0,y+m],[0,y+h-m],[m,y+h]]){
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]])vs.push([x+a*(w/2-inset),yy,z+b*(d/2-inset)]);
 }
 fs.push([0,1,2,3],[12,15,14,13]);
 for(let i=0;i<3;i++)for(let j=0;j<4;j++)fs.push([i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j]);
 mesh(vs,fs,col);
}
function box(x,y,z,a,b,d,col){const v=[[x-a/2,y,z-d/2],[x+a/2,y,z-d/2],[x+a/2,y,z+d/2],[x-a/2,y,z+d/2],[x-a/2,y+b,z-d/2],[x+a/2,y+b,z-d/2],[x+a/2,y+b,z+d/2],[x-a/2,y+b,z+d/2]];mesh(v,[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]],col)}
function tube(a,b,r1,r2,col,n=7){const axis=norm(sub(b,a)),u=norm(cross(axis,Math.abs(axis[1])>.85?[1,0,0]:[0,1,0])),v=norm(cross(axis,u)),verts=[];for(let j=0;j<2;j++)for(let i=0;i<n;i++){const q=i*TAU/n;verts.push(add(j?b:a,add(mul(u,Math.cos(q)*(j?r2:r1)),mul(v,Math.sin(q)*(j?r2:r1)))))}const fs=[Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>i+n)];for(let i=0;i<n;i++)fs.push([i,(i+1)%n,(i+1)%n+n,i+n]);mesh(verts,fs,col)}
function ell(x,y,z,rx,ry,rz,col,n=8,rings=5){const v=[[x,y-ry,z]],fs=[];for(let j=1;j<rings;j++){const lat=-PI/2+j*PI/rings;for(let i=0;i<n;i++){const a=i*TAU/n;v.push([x+rx*Math.cos(lat)*Math.cos(a),y+ry*Math.sin(lat),z+rz*Math.cos(lat)*Math.sin(a)])}}v.push([x,y+ry,z]);for(let i=0;i<n;i++){fs.push([0,1+i,1+(i+1)%n]);for(let j=0;j<rings-2;j++){const a=1+j*n+i,b=1+j*n+(i+1)%n;fs.push([a,b,b+n,a+n])}fs.push([v.length-1,1+(rings-2)*n+i,1+(rings-2)*n+(i+1)%n])}mesh(v,fs,col)}
function poly(points,fill,stroke=null,w=1){c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}}
function ellipse(x,y,rx,ry,col){c.beginPath();c.ellipse(x,y,Math.max(.05,rx),Math.max(.05,ry),0,0,TAU);c.fillStyle=col;c.fill()}
function line(points,col,w=1){c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.lineWidth=w;c.strokeStyle=col;c.lineCap='round';c.stroke()}
function glow(x,y,r,color){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color+'b0');g.addColorStop(.22,color+'38');g.addColorStop(1,color+'00');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
function seed(n){return()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return(n>>>0)/4294967296}}
function landscape(){const random=seed(71);const sky=c.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#101b30');sky.addColorStop(.38,'#324552');sky.addColorStop(.7,'#807e72');sky.addColorStop(1,'#233a39');c.fillStyle=sky;c.fillRect(0,0,W,H);glow(806,85,170,'#dec5a4');ellipse(806,85,43,43,'#e7d8b7');c.save();c.beginPath();c.arc(806,85,42,0,TAU);c.clip();for(let i=0;i<42;i++)ellipse(771+random()*70,50+random()*70,2+random()*13,2+random()*5,'#9b9c9023');c.restore();for(let i=0;i<83;i++)ellipse(random()*W,random()*155,.5+random()*.7,.5+random()*.7,'#eddfba85');
 const peaks=[[0,169],[52,132],[120,150],[213,58],[278,151],[330,106],[396,176],[476,108],[555,147],[634,45],[701,128],[761,100],[823,174],[907,86],[985,144],[1080,105]];for(let j=0;j<3;j++){const ps=peaks.map(([x,y],i)=>[x,y*(1-j*.14)+j*45+(j?Math.sin(i*3)*16:0)]);poly([...ps,[W,300],[0,300]],['#536674','#3b515b','#263e45'][j]);for(let i=1;i<ps.length-1;i++){const [x,y]=ps[i];if(y<ps[i-1][1]&&y<ps[i+1][1])poly([[x,y],[x-13,y+38],[x+7,y+69],[ps[i-1][0],242+j*8]],['#a9b1a54b','#80968b35','#82968a22'][j])}}
 // Back forest and distant towers in soft silhouette.
 for(let j=0;j<2;j++)for(let i=0;i<68;i++){const x=i*16+random()*15,y=203+j*27+random()*15,h=13+random()*(26+j*22);for(let k=0;k<3;k++){const t=y-h+k*h*.2,b=t+h*.48,hw=h*(.16+k*.04);poly([[x,t],[x-hw,b],[x+hw,b]],j?'#203a3a':'#405955')}}
 for(const [x,y,s] of [[540,207,.65],[942,215,.77]]){poly([[x-30*s,y],[x-30*s,y-23*s],[x-12*s,y-33*s],[x,y-22*s],[x,y]],'#263e3d');poly([[x-4*s,y],[x-4*s,y-68*s],[x+7*s,y-84*s],[x+18*s,y-68*s],[x+18*s,y]],'#243a3b');c.fillStyle='#d3a36c';c.fillRect(x+5*s,y-54*s,3,6)}
 // The battlefield is grounded in a continuous dark forest floor.
 poly([P(-120,0,-30),P(1220,0,-30),P(1220,0,360),P(-120,0,360)],'#374f42','#687861',1.2);
 for(let i=0;i<185;i++){let x=-30+random()*1240,z=-20+random()*360;if([44,124,204].some(a=>Math.abs(a-z)<29))continue;const q=P(x,0,z);ellipse(...q,2+random()*6,.7+random()*2.4,['#213e3666','#62765a70','#9b9c6c33'][i%3]);}
 // Cast shadows anchor the fort to the terrain.
 for(let j=0;j<10;j++)ellipse(...P(91+j*7,0,122+j*3),100+j*3,79+j*1.4,'#1029230e');
 for(let lane=0;lane<3;lane++){const z=44+lane*80;const p=[P(140,.4,z-27),P(1120,.4,z-27),P(1120,.4,z+27),P(140,.4,z+27)];poly(p,['#656a56','#696a54','#706d55'][lane]);line([p[0],p[1]],'#a4a48a85',1);line([p[3],p[2]],'#2d4539',1.5);for(let i=0;i<132;i++){let x=195+random()*910,zz=z-24+random()*48;const q=P(x,1,zz);ellipse(...q,.9+random()*3,.35+random(),i%3===0?'#c0b58a48':'#253a3148')}}
 for(let i=0;i<120;i++){let x=180+random()*930,z=random()*275;if([44,124,204].some(a=>Math.abs(a-z)<31))continue;let p=P(x,0,z),h=3+random()*7;line([p,[p[0]-2,p[1]-h],[p[0]-4,p[1]-h-1]],'#91a07d75',1);if(i%7===0)ell(x,1,z,5+random()*6,3,5,'#697968',5,3)}
 for(let i=0;i<20;i++){let x=130+i*57,z=270+random()*25;ell(x,0,z,10+random()*12,6+random()*8,7+random()*3,'#516d5c',6,3)}for(let i=0;i<12;i++){let x=260+i*69,z=312+random()*40,h=25+random()*31;tube([x,0,z],[x,h*.65,z],3,2,'#514c38',5);for(let j=0;j<3;j++)tube([x,h*.3+j*h*.21,z],[x,h*.85+j*h*.18,z],13-j*3,0,'#345749',6)}flush();
 // Massive stone curtain wall, gate with iron bands and octagonal roof towers.
 const stone='#829187',dark='#4d6560',trim='#c1b79a';
 box(89,0,122,110,91,245,dark);for(let k=0;k<7;k++){const z=13+k*36;box(132,0,z,24,84,27,stone);box(137,78,z,37,10,30,trim);box(132,88,z,23,20,22,stone)}
 for(const z of [2,241]){tube([79,0,z],[79,125,z],42,35,stone,9);tube([79,118,z],[79,130,z],39,39,trim,9);for(let i=0;i<8;i++){let a=i*TAU/8;box(79+31*Math.cos(a),127,z+31*Math.sin(a),15,17,14,stone)}tube([79,145,z],[79,201,z],43,1,'#365568',9);tube([79,201,z],[79,214,z],2,0,'#c9b88d',5)}
 box(89,0,122,96,125,112,stone);box(90,115,122,110,12,124,trim);for(const z of [76,106,138,168])box(136,127,z,20,17,18,stone);tube([82,132,122],[82,200,122],55,1,'#385367',8);tube([82,200,122],[82,215,122],3,0,'#e1c48b',6);for(let j=0;j<6;j++)for(let k=0;k<5;k++){const z=30+k*43+(j%2)*8;if(Math.abs(z-122)<40)continue;box(146,6+j*14,z,3,11,32,j%2?'#889284':'#73847b')}
 // Face gate towards attackers (+X); arched wooden door framed by masonry.
 const gatePts=[[151,0,83],[151,57,83],[151,81,94],[151,98,122],[151,81,150],[151,57,161],[151,0,161]];mesh(gatePts,[[0,1,2,3,4,5,6]],'#2b3934',true);for(let k=0;k<7;k++){const z=89+k*10,hh=89-Math.abs(z-122)*.62;box(152,1,z,5,hh,8,k%2?'#92754e':'#725c45')}
 for(const y of [17,46,68])box(156,y,122,5,4,69,'#384c47');for(const z of [80,164])box(158,0,z,10,91,9,trim);for(let i=0;i<7;i++){let a=PI*i/6;box(154,60+Math.sin(a)*38,122+Math.cos(a)*41,12,8,12,stone)}
 for(const z of [65,180]){box(159,54,z,8,16,8,'#685d44');tube([164,69,z],[164,80,z],7,4,'#dfaa63',6);tube([164,80,z],[164,92,z],4,0,'#f1c580',6)}
 // Banners and watch windows on the front facades.
 for(const z of [28,216]){box(118,70,z,5,43,19,'#70484c');box(121,81,z,2,23,3,'#c6aa78');box(121,90,z,2,3,12,'#c6aa78')}
 flush();for(const z of [65,180]){let q=P(164,81,z);glow(...q,39,'#ffc783');ellipse(...q,3,6,'#f7d195')}
 // Foreground soft vignette and drifting fog are composited separately.
 const vg=c.createRadialGradient(560,235,160,560,235,630);vg.addColorStop(0,'#0a1c1a00');vg.addColorStop(.78,'#0a171b16');vg.addColorStop(1,'#0a171baf');c.fillStyle=vg;c.fillRect(0,0,W,H)
}
function monster(m,t){const x=m.x+7*Math.min(1,(m.hitPulse||0)/.22),z=Z(m.y),phase=t*9+(m.bodyTime||0),k=m.type==='boss'?1.46:m.type==='brute'?1.28:1.26;const lowDetail=crowded&&m.type!=='boss'&&m.type!=='brute';const bob=Math.sin(phase*2)*1.5;const p=(a,b,d)=>[x+a*k,(b+bob)*k,z+d*k],e=(a,b,d,rx,ry,rz,color,n=8)=>{let q=p(a,b,d);ell(...q,rx*k,ry*k,rz*k,color,lowDetail?Math.min(n,6):n,lowDetail?3:4)},l=(a,b,r1,r2,col)=>tube(p(...a),p(...b),r1*k,r2*k,col,lowDetail?5:6),b=(a,y,d,w,h,dep,col)=>box(...p(a,y,d),w*k,h*k,dep*k,col);const wing=(pts,col)=>mesh(pts.map(v=>p(...v)),[[0,1,2,3],[0,3,4]],col,true);const q=P(x,0,z);const footScale=wall?Math.min(1,3/Math.max(.13,toView([x,0,z])[2])):1;ellipse(...q,Math.max(3,m.r*1.15*footScale),Math.max(1.1,m.r*.27*footScale),'#101a219c');
 if(wall&&m.type==='rat'){
  const hit=Math.max(0,Math.min(1,(m.hitPulse||0)/.22));
  const oceanSide=(view.eye.z-(z-124)/80)/Math.max(2,(x-181)/65-view.eye.x),bounce=Math.abs(Math.sin(phase))*2.4;
  const gait=(((1240-m.x)/50+(m.bodyTime||0)*.083)%1+1)%1;
  if(animatedRat('walk',x,z,oceanSide,gait,1,hit)||renderModelFrame('rat',x,0,z,43,oceanSide*3,{bob:-bounce,roll:Math.sin(phase)*.048+.085*hit})){
   const q=P(x,50,z),life=m.hp/m.maxHp;
   if(life<1&&q[0]>10&&q[0]<W-10){
    c.fillStyle='#182833';c.fillRect(q[0]-9,q[1]-1,18,2.8);c.fillStyle='#e3be85';c.fillRect(q[0]-8,q[1],16*life,1.5);
   }
   return;
  }
 }

 const eyes=(a,y,d,sz=2)=>{e(a,y,d,sz,sz,sz,'#ffc67d',5);e(a,y,-d,sz,sz,sz,'#ffc67d',5)};
 const legs=(front,back,y,col,r)=>{for(const d of [-9,9])for(const xx of [front,back]){let f=Math.sin(phase+(d>0?PI:0)+(xx===front?0:PI))*7;l([xx,y,d],[xx+f,3,d+Math.sign(d)*2],r,r*.72,col);e(xx+f-2,3,d+Math.sign(d)*2,r*1.2,3,r*.9,col,6)}};
 if(m.type==='rat'){legs(-10,15,12,'#8c715d',3.4);e(2,16,0,23,12,13,'#a58b75');e(-20,15,0,13,9,10,'#be9d7d');l([-24,14,0],[-39,10,0],8,2,'#bc947c');for(const d of [-8,8])e(-17,25,d,6,8,3,'#c79983');eyes(-27,18,8,2.6);l([22,11,0],[35,8,6],2.4,2,'#ad8670');l([35,8,6],[49,15,13],2,1,'#ad8670')}
 else if(m.type==='bat'){let f=Math.sin(phase*1.4)*14;e(0,40,0,11,17,9,'#8e779d');e(-7,51,0,9,9,8,'#9e83a6');for(const d of [-1,1]){l([-8,56,d*4],[-10,65,d*9],4,0,'#b096b4');wing([[0,42,0],[7,53,d*19],[13,50+f,d*43],[-8,27+f,d*39],[-13,35,d*18]],'#8a719d');l([0,42,0],[13,50+f,d*43],1.6,1,'#b8a3ba')}eyes(-13,52,6,2.4)}
 else if(m.type==='shell'){legs(-12,14,11,'#788c71',4);e(-21,12,0,12,8,10,'#8ca084');e(3,20,0,28,20,18,'#92a88b');for(let i=0;i<4;i++)b(-13+i*9,28,0,7,3,23,'#b4be9a');eyes(-29,15,7,2.7);l([-28,15,-5],[-37,24,-11],2,0,'#c0bda0');l([-28,15,5],[-37,24,11],2,0,'#c0bda0')}
 else if(m.type==='wolf'){legs(-15,18,18,'#90918a',4.6);e(1,25,0,27,16,15,'#9fa29a');e(-24,32,0,13,12,11,'#bbb5a1');l([-29,30,0],[-45,23,0],9,4,'#b4ad9d');for(const d of [-7,7])l([-22,38,d],[-22,50,d+Math.sign(d)*4],5.5,0,'#8c9290');eyes(-34,34,8,3);l([24,26,0],[45,35,3],7,1,'#9da092')}
 else if(m.type==='mage'){tube(p(0,3,0),p(0,35,0),18*k,10*k,'#76638d',8);e(0,40,0,10,11,10,'#b39bb9');tube(p(0,45,0),p(0,68,0),15*k,0,'#9b85ae',7);eyes(-8,41,5,2);l([-4,27,10],[-11,35,18],4,3,'#9e8aab');l([-11,6,18],[-11,57,18],2.5,2.5,'#c0a16c');e(-11,61,18,6,7,6,'#bdd4a4')}
 else if(m.type==='wisp'){const f=Math.sin(phase*.5)*5;tube(p(0,12+f,0),p(0,37,0),1,18,'#81b3b1',8);e(0,43,0,17,19,14,'#b5e0c7');l([0,53,0],[3,70+f,0],11,0,'#a4d3bd');eyes(-13,45,8,3.3)}
 else if(m.type==='brute'){legs(-12,13,22,'#8b9690',7);e(0,34,0,28,29,22,'#8d9b93');e(-24,36,0,16,16,15,'#aeb4a6');for(const d of [-12,12]){l([-23,43,d],[-34,58,d*1.7],5,0,'#e0cfa4');l([2,42,d*1.3],[-4,16,d*2],8,11,'#718987')}eyes(-36,40,11,3.7);for(let i=0;i<3;i++)b(-8+i*11,56,0,8,6,15,'#bdc0a4')}
 else if(m.type==='boss'){legs(-17,24,19,'#997c83',5.7);e(0,34,0,34,25,24,'#ac7476');l([-21,36,0],[-36,54,0],13,11,'#b67e79');e(-39,56,0,15,13,12,'#c69a83');l([-47,55,0],[-60,50,0],9,3,'#b18a81');for(const d of [-9,9])l([-32,64,d],[-22,81,d*1.9],5,0,'#e5c5a1');eyes(-48,59,10,3.7);for(const d of [-1,1]){let f=Math.sin(phase*.7)*10;wing([[3,40,0],[19,64,d*28],[24,64+f,d*61],[-8,36+f,d*54],[-12,38,d*22]],'#83536e');l([3,40,0],[24,64+f,d*61],2.3,1.1,'#d0a9ad')}l([28,28,0],[47,16,8],10,5,'#947681');l([47,16,8],[64,26,15],5,1,'#a1828a');for(let i=0;i<4;i++)l([i*12-9,51,0],[i*12-6,62,0],5,0,'#d9b58c')}
 flush();const top=P(x,(m.type==='boss'?100:m.type==='mage'?73:m.type==='bat'||m.type==='wisp'?74:m.type==='brute'?75:50)*k,z),w=m.type==='boss'?76:36,ratio=Math.max(0,Math.min(1,m.hp/m.maxHp));if(m.hitPulse>0)glow(...P(x,20,z),31,'#f5d5a3');if(m.burnTime>0)glow(...P(x,10,z),19,'#f0a161');if(m.slowTime>0)line([P(x-14,0,z),P(x,1,z+12),P(x+14,0,z)],'#9fdcdf',2);if(m.poisonTime>0)ellipse(...P(x,1,z),20,8,'#a9c68048');c.fillStyle='#102322';c.fillRect(top[0]-w/2-1,top[1]-1,w+2,6);c.fillStyle='#583c3d';c.fillRect(top[0]-w/2,top[1],w,4);c.fillStyle=m.type==='boss'?'#e5b97c':'#c0d4a2';c.fillRect(top[0]-w/2,top[1],w*ratio,4)
}
function turret(w,i,t){const z=Z(w.y??[209,274,337][i%3]),x=180+i%3*9,magic=w.element==='magic',col=magic?'#aa9dd3':w.burn?'#efae74':w.slow?'#91d3d6':'#d9c398';box(x,0,z,35,7,28,'#586c61');tube([x,7,z],[x,22,z],14,11,'#79877b',8);if(magic){tube([x,21,z],[x,35,z],10,6,'#8c8a9b',7);ell(x,40,z,8,13,8,col,7,4)}else{box(x,22,z,34,9,11,'#ad9064');tube([x+4,27,z-15],[x+4,27,z+15],2.4,2.4,'#c1aa7c',6);tube([x-10,28,z],[x+25,28,z],3.8,2.5,'#d0bf9c',6)}flush();const p=P(x+19,31,z);glow(...p,10+(w.cool>w.rate-.2?9:0),col)}
function wallScene(s,game,t){
 const V=(x,y,z)=>P(181+x*65,y*65,124+z*80);
 frame=view.cameraFrame();
 const sky=c.createLinearGradient(0,0,0,H*.74);
 sky.addColorStop(0,'#080e23');sky.addColorStop(.34,'#1c2c49');sky.addColorStop(.65,'#60717e');sky.addColorStop(.82,'#3b525b');sky.addColorStop(1,'#1b302f');
 c.fillStyle=sky;c.fillRect(0,0,W,H);
 const shift=Math.tan(view.yaw())*440,skew=(view.pitch+.21)*425,moon=763-shift;
 if(matte.complete&&matte.naturalWidth){
  const w=1440,h=w*matte.naturalHeight/matte.naturalWidth,x=Math.max(W-w,Math.min(0,-319-shift*.43));
  c.drawImage(matte,x,-147+skew*.64,w,h);
 }else{
 glow(moon,85+skew,155,'#b5cdee');ellipse(moon,85+skew,23,23,'#efeee0');
 const skyRand=seed(71),rnd=skyRand;
 c.save();c.beginPath();c.arc(moon,85+skew,23,0,TAU);c.clip();
 for(let i=0;i<26;i++)ellipse(moon-23+rnd()*46,62+skew+rnd()*46,2+rnd()*8,1+rnd()*5,'#6e879720');
 c.restore();
 for(let i=0;i<94;i++)ellipse(rnd()*W,rnd()*130+skew,.38+rnd()*.80,.42,'#e0e7db9b');
 for(let i=0;i<18;i++){
  const j=(i*137+t*(2+i%3))%(W+600)-300-shift*.25, y=48+skew+rnd()*130;
  c.save(); c.translate(j,y);c.scale(1,.12);glow(0,0,40+rnd()*125,i%2?'#a3bec6':'#7e94b4');c.restore();
 }
 for(let k=0;k<4;k++){
  const ps=Array.from({length:110},(_,i)=>{
   const x=i*19-500-shift*(.43+k*.13);
   return [x,150+k*24+skew-(25-k*3)*Math.sin(i*.19+k)-16*Math.sin(i*.073+k*2)-10*Math.sin(i*.58)-rnd()*12];
  });
  poly([...ps,[ps.at(-1)[0],H],[ps[0][0],H]],['#617689','#465f75','#2d4b5e','#1b3744'][k]);
  if(k<3)for(let i=1;i<ps.length-1;i++)if(ps[i][1]+5<Math.min(ps[i-1][1],ps[i+1][1])){
   const [x,y]=ps[i];poly([[x,y],[x+3,y+18],[x-6,y+29],[x-28,y+47],[x-17,y+24]],'#b6c5cd2b');
  }
 }
 }
 const rnd=seed(733);
 const worldPoly=(v,col)=>{const q=clip(v.map(a=>frame.toCamera(...a)));if(q.length>2)poly(q.map(view.perspective),col);};
 const horizon=V(55,.026,0)[1];
 const floor=c.createLinearGradient(0,horizon-16,0,H*.92);
 floor.addColorStop(0,'#23465700');floor.addColorStop(.22,'#243c45cf');floor.addColorStop(.60,'#172d34');floor.addColorStop(1,'#1b2827');
 worldPoly([[-.22,0,-47],[52,0,-65],[52,0,65],[-.22,0,47]],floor);
 // Three gameplay lanes in one eroded approach rather than three painted stripes.
 const left=[],right=[];
 for(let i=0;i<=44;i++){const x=i*1.04,y=.027,z=.08*Math.sin(x*.7);
  left.push([x,y,-1.69+z-rnd()*.13]);right.push([x,y,1.69+z+rnd()*.13]);}
 const soil=c.createLinearGradient(0,horizon+19,0,H*.92);
 soil.addColorStop(0,'#70818d00');soil.addColorStop(.19,'#53616624');soil.addColorStop(.54,'#635d53');soil.addColorStop(1,'#675c50');
 worldPoly([...left,...right.reverse()],soil);
 for(let row=-1;row<=1;row++){
  for(let j=0;j<39;j++){const x=.3+rnd()*25,z=row+(rnd()-.5)*.85,pt=V(x,.03,z);
   ellipse(...pt,.75+4.2/(1+x*.28),.55+1.6/(1+x*.4),j%3===0?'#ac9d8130':'#26313480');}
  for(let j=0;j<17;j++){const x=j*1.34,z=row+.20*Math.sin(j*.9),p=V(x,.04,z);ellipse(...p,2.1+4/(1+x*.3),1.5,'#a99a7d38');}
 }
 for(let i=77;i>=0;i--){
  const x=1.0+i*.33,z=(i%2?1:-1)*(2.0+rnd()*(2.3+i*.071)),y=.51+rnd()*1.2;
  const foot=V(x,0,z),tip=V(x,y,z),span=foot[1]-tip[1],w=Math.max(1,span*.20);
  if(foot[0]<-w||foot[0]>W+w||!Number.isFinite(span))continue;
  c.globalAlpha=Math.max(.02,1-i/80);
  line([foot,[tip[0],tip[1]+span*.31]],'#282c2b',Math.max(1,w*.095));
  for(let k=0;k<5;k++){
   const top=tip[1]+span*k*.114, base=top+span*.47, r=w*(.5+k*.14),x=tip[0];
   poly([[x,top],[x-r*.40,top+span*.26],[x-r,base],[x+r*.09,base-span*.06],[x+r,base],[x+r*.54,top+span*.32]],i>33?'#2e4950':'#172c31');
   if(k>0)poly([[x,top],[x-r*.40,top+span*.26],[x-r*.87,base-span*.035],[x+r*.10,base-span*.075]],'#50737b4b');
  }
  c.globalAlpha=1;
 }
 for(let i=0;i<6;i++){
  let j=(i*226+t*9)%(W+410)-205-shift*.25,y=192+skew*.7+i*12;
  c.save();c.globalAlpha=.45;c.translate(j,y);c.scale(1,.12);glow(0,0,195,'#93bed2');c.restore();
 }
 crowded=s.monsters.length>18;
 for(const f of s.combatMarks??[]){
  if(!f.killed||f.targetType!=='rat')continue;
  const z=Z(f.y),side=(view.eye.z-(z-124)/80)/Math.max(2,(f.x-181)/65-view.eye.x);
  const progress=Math.max(0,1-f.life/f.total),opacity=progress<.74?1:Math.max(0,1-(progress-.74)/.26);
  animatedRat('death',f.x+progress*18,z,side,Math.min(1,progress*1.4),opacity);
 }
 s.monsters.slice().sort((a,b)=>b.x-a.x).forEach(m=>monster(m,t));
 // Near architecture shares the rampart's walkable footprint with WebGL.
 const WB=(x,y,z,w,h,d,color)=>(masonry?stoneBlock:box)(181+65*x,65*y,124+80*z,w*65,h*65,d*80,color);
 // The stone doesn't animate; keep translucent combat, fog and flames on independent passes.
 const cameraKey=[view.eye.x,view.eye.y,view.eye.z,view.yaw(),view.pitch,quarry.complete?quarry.naturalWidth:0].join('|');
 if(cameraKey!==lastWall){
  const live=c;c=wallCtx;c.clearRect(0,0,W,H);
  try{
 WB(-2.10,0,0,3.32,1.487,9.15,'#434944');flush();masonry=true;
 const stones=['#797a74','#7a766e','#6a6c6c','#878176','#707271','#827d74'];
 for(let r=0;r<7;r++)for(let i=-9;i<=9;i++){
  const z=i*.50+(r%2?.24:0),x=-3.55+r*.46;if(Math.abs(z)>4.58)continue;
  WB(x,1.49,z,.44,.076+(i+r+9)%3*.006,.472,stones[(i+9+r*5)%6]);
 }
 for(let i=-9;i<=9;i++){
  const z=i*.48;
  WB(-.47,1.52,z,.37,.20,.46,stones[(i+9)%6]);
  WB(-.47,1.72,z,.42,.062,.476,'#817e70');
  if(i%2===0&&Math.abs(z)>.50){
   WB(-.48,1.782,z,.348,.128,.347,stones[(i+9)%6]);
   WB(-.48,1.91,z,.34,.113,.335,'#707670');
   WB(-.48,2.023,z,.401,.085,.387,'#8b8778');
  }
 }
 for(const side of [-1,1]){
  for(let i=0;i<5;i++){
   WB(-.58-i*.66,1.54,side*4.37,.63,.40,.40,stones[i]);
   WB(-.58-i*.66,1.94,side*4.37,.67,.095,.43,'#938d7f');
  }
  WB(-1.12,1.55,side*3.9,.085,1.40,.085,'#6d5b45');
 }
 flush();masonry=false;
 // Twin masonry watch turrets frame the view when the player patrols to either end.
 masonry=true;
 for(const side of [-1,1]){
  const x=181-.57*65,z=124+side*4.48*80;
  for(let j=0;j<8;j++){
   const y=22+j*23,r=53-j*1.5;
   tube([x,y,z],[x,y+22,z],r,r-.9,stones[(j+(side+1))%stones.length],10);
  }
  tube([x,206,z],[x,217,z],46,51,'#827562',10);
  tube([x,217,z],[x,221,z],54,54,'#a79a80',10);
  for(let j=0;j<10;j++){
   const a=j*TAU/10,dx=Math.cos(a),dz=Math.sin(a);
   box(x+dx*43,220,z+dz*43,22,18,22,'#73716b');
   box(x+dx*43,237,z+dz*43,26,5,25,'#998e77');
  }
 }
 flush();masonry=false;
   lastWall=cameraKey;
  }finally{masonry=false;faces.length=0;c=live;}
 }
 c.drawImage(wallLayer,0,0);
 for(const side of [-1,1]){
  const z=side*3.9,f=(i)=>Math.sin(t*1.8+i*.65+side)*.09;
  const top=[-1.12,2.92,z-.33],bot=[-1.12,2.92,z+.33];
  worldPoly([top,bot,[-1.12+f(1),2.09,z+.32],[-1.12+f(2),1.93,z],[-1.12+f(3),2.12,z-.33]],'#753743');
  worldPoly([[-1.126,2.69,z],[-1.126,2.54,z+.109],[-1.126,2.39,z],[-1.126,2.54,z-.109]],'#c9a566');
 }
 const lamps=[];
 for(const z of [-3.64,-1.53,1.53,3.64]){
  WB(-.98,1.54,z,.105,.73,.11,'#4f4741');
  const tx=181-.98*65,tz=124+80*z;
  for(const height of [104,116,133,144])tube([tx,height,tz],[tx,height+2.3,tz],4.4,4.8,'#776044',8);
  tube([tx,152,tz],[tx,153.4,tz],8.4,8.8,'#b09e7d',10);
  const mid=181-.98*65,cz=124+z*80;
  tube([mid,147,cz],[mid,154,cz],5.4,8.1,'#897253',8);
  tube([mid,154,cz],[mid,157,cz],8.1,8.8,'#b09a6e',8);
  for(let j=0;j<8;j++){const a=j*TAU/8,dx=Math.cos(a),dz=Math.sin(a);
   tube([mid+dx*6,151,cz+dz*6],[mid+dx*9,161,cz+dz*9],.9,.58,'#776346',5);}

  if(frame.toCamera(-.98,2.46,z)[2]>.18) lamps.push(V(-.98,2.46,z));
 }
 flush();
 for(const [x,y] of lamps){
  if(x< -90||x>W+90)continue;
  glow(x,y,64+Math.sin(t*13+x)*8,'#dc782d');
  for(let i=0;i<3;i++)ellipse(x+Math.sin(t*15+i*3+x)*2,y-i*2,5-i,8-i+(Math.sin(x+t*17+i)+1)*2,['#d45224','#fcae4e','#ffdf9b'][i]);
  for(let i=0;i<5;i++){const q=(t*.6+i*.19)%1;ellipse(x+Math.sin(i+x+q*5)*9*q,y-q*31,1.35-q,.9,'#e9a050ad');}
 }
 const weapons=s.phase==='battle'||s.phase==='reward'?s.turrets:game.build().weapons;
 const mounts=new Map(),ramp=window.NightwatchRampart,pads=ramp?.mountAll(weapons.map((w,i)=>({type:w.type,i})));
 if(ramp)for(const slot of ramp.slots){
  box(181+slot.x*65,slot.y*65-5,124+slot.z*80,46,5,60,'#938166');
 }
 for(let i=0;i<weapons.length;i++){
  const w=weapons[i],pad=pads?.[i]??view.mount(i),x=181+pad.x*65,z=124+pad.z*80,h=pad.y*65,magic=w.element==='magic';
  mounts.set(w.itemId,{x,h,z,magic});
  box(x,h-1,z,44,8,42,'#8c8d73');
  if(magic){
   const focus=view.charge(w,s),age=s.elapsed-(w.lastFireAt??-10),release=age>=0?Math.max(0,1-age/.23):0,lift=focus*8+release*3;
   flush();
   const az=Math.atan2((view.eye.z-(z-124)/80),Math.max(.24,(x-181)/65-view.eye.x));
   if(w.type==='staff'&&renderModelFrame('staff',x,h+.5,z,h+73,az/.7,{roll:-focus*.025+release*.035})){
    const at=P(x,h+57,z);if(toView([x,h+57,z])[2]>.17)window.NightwatchFX?.spell(c,...at,focus,release,t,1.14);
    continue;
   }
   tube([x,h+4,z],[x,h+15,z],17,10,'#655b52',9);
   tube([x,h+13,z],[x,h+44,z],7.5,5.5,'#485863',9);
   for(const yy of [13,21,40,44])tube([x,h+yy,z],[x,h+yy+2.4,z],yy===13?10:7.4,yy===13?9:7.2,'#b19061',10);
   const gy=h+59+lift;
   for(let j=0;j<6;j++){
    const a=j*TAU/6,dx=Math.cos(a),dz=Math.sin(a),r=15;
    tube([x+dx*5,h+43,z+dz*5],[x+dx*r,h+50,z+dz*r],1.5,1.2,'#8c704e',6);
    tube([x+dx*r,h+50,z+dz*r],[x+dx*(r-4),h+67,z+dz*(r-4)],1.2,.5,'#bb9864',6);
   }
   const r=7+focus*3,spin=t*1.1,verts=[[x,gy+13,z],[x,gy-12,z]];
   for(let j=0;j<6;j++)verts.push([x+r*Math.cos(spin+j*TAU/6),gy,z+r*Math.sin(spin+j*TAU/6)]);
   for(let j=0;j<6;j++)mesh(verts,[[0,2+j,2+(j+1)%6],[1,2+(j+1)%6,2+j]],['#725dba','#a095ef','#6c63a8'][j%3]);
   flush();
   const at=P(x,h+59+lift,z);glow(...at,14+focus*22,'#9976e0');
   window.NightwatchFX?.spell(c,...at,focus,release,t,1.05);
  }else{
   tube([x,h+6,z],[x,h+26,z],11,8,'#657868',7);
   box(x,h+24,z,39,7,7,'#a48663');box(x-12,h+24,z,10,8,10,'#74593f');
   for(const side of [-1,1]){
    const a=[x+6,h+31,z],b=[x+2,h+32,z+side*13],tip=[x-7,h+33,z+side*25];
    tube(a,b,3.1,2.4,'#d5c1a0',6);tube(b,tip,2.5,1.3,'#ad9274',6);
    tube(tip,[x-14,h+32,z],.65,.65,'#e3cdae',5);
   }
   tube([x-14,h+32,z],[x+27,h+32,z],1.4,.5,'#d9c799',6);flush();
  }
 }
 for(const w of s.items.filter(it=>it.x!==null&&['shield','bastion','citadel'].includes(it.type)).slice(0,3)){
  const pad=ramp?.mount(w.type,w.id%3)??view.mount(w.id%3,true),x=181+pad.x*65,z=124+pad.z*80,h=pad.y*65;
  const q=[[-15,41],[0,47],[15,41],[17,36],[15,17],[9,8],[0,3],[-9,8],[-15,17],[-17,36]];
  const shape=(dx,k,col)=>mesh(q.map(([zz,yy])=>[x+dx,h+25+(yy-25)*k,z+zz*k]),[q.map((_,i)=>i)],col,true);
  box(x,h+4,z,13,28,11,'#51483a');shape(-4,1,'#ad9c78');shape(-4.9,.89,'#3b4650');shape(-5.05,.78,'#584637');
  shape(-5.5,.61,'#724f42');
  ell(x-6,h+27,z,2.7,5.2,4.8,'#c3ac84',7,4);
  for(const side of [-1,1])tube([x-5,h+12,z+side*6],[x-5,h+39,z+side*8],1.4,1.4,'#b09874',5);
 }
 flush();
 for(const p of s.shots){
  const mount=mounts.get(p.sourceId),z=Z(p.y),targetZ=Z(p.targetY),dx=p.targetX-p.x,dy=p.targetY-p.y,len=Math.hypot(dx,dy)||1;
  const span=Math.hypot(p.targetX-p.originX,p.targetY-p.originY)||1;
  const k=Math.max(0,Math.min(1,1-len/span));
  const xx=mount?mount.x+(p.targetX-mount.x)*k:p.x;
  const zz=mount?mount.z+(targetZ-mount.z)*k:z;
  const y=mount?(mount.h+(mount.magic?59:31))*(1-k)+23*k+Math.sin(Math.PI*k)*22:24;
  const at=P(xx,y,zz),trail=P(xx-dx/len*28,y+2,zz-dy/len*34);
  if(p.element==='magic'){
   const introductory=p.sourceType==='staff'&&s.wave===1&&!s.firstStaffHit;
   window.NightwatchFX?.bolt(c,trail,at,k,introductory?1.92:1.15);
   if(introductory)glow(...at,13,'#9877f3');
  }
  else{line([trail,at],p.color,2.3);glow(...at,8,p.color);ellipse(...at,2,2,'#fff1ce');}
 }
 if(s.phase==='prepare')view.guide(c,t);
 const vignette=c.createRadialGradient(W/2,H*.49,H*.18,W/2,H*.49,W*.55);
 vignette.addColorStop(0,'#050b1200');vignette.addColorStop(.78,'#050b1220');vignette.addColorStop(1,'#050b1275');
 c.fillStyle=vignette;c.fillRect(0,0,W,H);
 window.NightwatchFX?.marks(c,s.combatMarks,(x,y,h)=>P(x,h,Z(y)));
 if(s.phase==='battle')window.NightwatchFX?.gate(c,s.monsters,(x,y,h)=>P(x,h,Z(y)),181);
 if(s.gateFlash>0){c.fillStyle='rgba(214,92,75,'+(s.gateFlash*.34)+')';c.fillRect(0,0,W,H);}
 if(s.phase==='battle'&&gamePaused){c.fillStyle='#101d22a0';c.fillRect(0,0,W,H);c.fillStyle='#efdfb9';c.font='600 25px system-ui';c.textAlign='center';c.fillText('战斗已暂停',W/2,H/2);}
}
function paint(t){const game=window.__nightwatch;if(!game)return;const s=game.state;if(!s)return;wall=view?.active()==='wall';camera=wall?norm([-1,.12,-Math.sin(view.yaw())]):overview;if(wall){wallScene(s,game,t);return;}if(!ground){const tmp=document.createElement('canvas');tmp.width=W;tmp.height=H;landscape();tmp.getContext('2d').drawImage(canvas,0,0,W,H);ground=tmp}c.clearRect(0,0,W,H);c.drawImage(ground,0,0);for(let j=0;j<3;j++){const x=(t*8+j*360)%(W+240)-120,y=220+j*68;const f=c.createRadialGradient(x,y,0,x,y,190);f.addColorStop(0,'#d4dfc218');f.addColorStop(1,'#d4dfc200');c.fillStyle=f;c.fillRect(x-190,y-27,380,54)}const guns=s.phase==='battle'?s.turrets:game.build().weapons;guns.forEach((w,i)=>turret(w,i,t));crowded=s.monsters.length>18;s.monsters.slice().sort((a,b)=>(Z(a.y)-Z(b.y))*camera[2]+(a.x-b.x)*camera[0]).forEach(m=>monster(m,t));for(const p of s.shots){const a=P(p.x,24,Z(p.y)),b=P(p.targetX??p.x+1,24,Z(p.targetY??p.y)),dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;line([[a[0]-dx/d*34,a[1]-dy/d*34],a],p.color,3);glow(...a,p.element==='magic'?20:12,p.color);ellipse(...a,3.2,3.2,'#ffefd3')}for(const b of s.bursts){let a=P(b.x,8,Z(b.y)),k=b.life/b.max;c.globalAlpha=k*.8;c.strokeStyle=b.color;c.lineWidth=2.2;c.beginPath();c.ellipse(...a,Math.max(2,b.r*(1.2-k*.2)),Math.max(1,b.r*.38),0,0,TAU);c.stroke();c.globalAlpha=1}for(const p of s.particles){const a=P(p.x,25,Z(p.y));c.globalAlpha=Math.max(0,p.life/p.total);if(p.text){c.font='bold 12px Georgia,serif';c.textAlign='center';c.fillStyle=p.color;c.fillText(p.text,...a)}else ellipse(...a,p.size*.6,p.size*.6,p.color);c.globalAlpha=1}window.NightwatchFX?.marks(c,s.combatMarks,(x,y,h)=>P(x,h,Z(y)));
 if(s.phase==='battle')window.NightwatchFX?.gate(c,s.monsters,(x,y,h)=>P(x,h,Z(y)),181);
 for(let i=0;i<20;i++){const x=(i*119.7+t*5)%W,y=180+(i*31)%263+Math.sin(t+i)*6;ellipse(x,y,.8,.8,'#f5dba68a')}
 if(s.phase==='prepare'){c.textAlign='center';c.fillStyle='#f1dcb3';c.shadowColor='#132a26';c.shadowBlur=12;c.font='600 28px Georgia,serif';c.fillText('THE LAST WATCH',544,70);c.font='10px Georgia,serif';c.fillStyle='#d0bd99';c.fillText('THE KINGDOM SLEEPS. THE GATE REMAINS.',544,91);c.shadowBlur=0;line([[434,100],[654,100]],'#d6be8666')}
 if(s.phase==='battle'&&typeof gamePaused!=='undefined'&&gamePaused){c.fillStyle='#0b1b20a8';c.fillRect(0,0,W,H);c.textAlign='center';c.fillStyle='#e8d6b0';c.font='600 34px Georgia,serif';c.fillText('PAUSED',W/2,H/2);c.font='14px system-ui';c.fillText('战斗已暂停',W/2,H/2+27)}
 if(s.gateFlash>0){c.fillStyle='rgba(207,81,67,'+Math.min(.16,s.gateFlash*.25)+')';c.fillRect(0,0,W,H)}
 const vg=c.createLinearGradient(0,H-90,0,H);vg.addColorStop(0,'#0c181900');vg.addColorStop(1,'#0c1819d0');c.fillStyle=vg;c.fillRect(0,H-90,W,90)
}
canvas.width=W;canvas.height=H;if(typeof drawScene==='function')drawScene=paint;window.drawScene=paint;window.__nightwatch.draw=()=>paint(performance.now()/1000);
})();
