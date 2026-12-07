import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildRat} from './rat.mjs';
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob){blob.arrayBuffer().then(v=>{this.result=v;this.onloadend?.();},e=>this.onerror?.(e));}
};
const expected=['Idle','Walk','Attack','Death'].map(n=>'RatArmature|Rat_'+n);
const {root,clips}=buildRat(THREE);
assert(root.isGroup);
assert.deepEqual(clips.map(c=>c.name).sort(),expected.slice().sort());
let bytes=await new GLTFExporter().parseAsync(root,{binary:true,animations:clips});
const view=new DataView(bytes);
assert.equal(view.getUint32(0,true),0x46546c67);
assert.equal(view.getUint32(8,true),bytes.byteLength);
const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,view.getUint32(12,true))));
assert(!(json.images??[]).some(x=>x.uri) && !(json.buffers??[]).some(x=>x.uri));
const {scene,animations}=await new GLTFLoader().parseAsync(bytes,'');
const rest=new THREE.Box3().setFromObject(scene,true);
assert(rest.min.toArray().concat(rest.max.toArray()).every(Number.isFinite));
const reports=[];
for(const clip of animations){
 assert(expected.includes(clip.name)&&clip.duration>0&&clip.tracks.length>0);
 const target=scene.clone(true);
 const mixer=new THREE.AnimationMixer(target);
 const action=mixer.clipAction(clip);
 action.setLoop(THREE.LoopOnce,1).play();
 action.clampWhenFinished=true;
 const initial=new Map(); const changed=new Set(); let minFloor=Infinity;
 for(let j=0;j<=24;j++){
   mixer.setTime(clip.duration*j/24);
   target.updateMatrixWorld(true);
   minFloor=Math.min(minFloor,new THREE.Box3().setFromObject(target,true).min.y);
   target.traverse(n=>{
     const now=n.matrixWorld.elements.slice();
     if(!initial.has(n))initial.set(n,now);
     else if(now.some((v,k)=>Math.abs(v-initial.get(n)[k])>1e-5))changed.add(n);
   });
 }
 assert(changed.size>=3,clip.name+' did not animate the reloaded nodes');
 reports.push({name:clip.name,duration:clip.duration,tracks:clip.tracks.length,moving:changed.size,minFloor});
}
assert.equal(reports.length,4);
const primitives=json.meshes.flatMap(m=>m.primitives);
const triangles=primitives.reduce((a,p)=>a+(p.indices===undefined?json.accessors[p.attributes.POSITION]:json.accessors[p.indices]).count/3,0);
await writeFile(process.argv[2]??'rat.glb',new Uint8Array(bytes));
console.log(JSON.stringify({bytes:bytes.byteLength,triangles,primitives:primitives.length,bounds:[rest.min.toArray(),rest.max.toArray()],animations:reports},null,2));
