import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildArcaneOrb} from './orb.mjs';
globalThis.FileReader ??= class {
 readAsArrayBuffer(blob){blob.arrayBuffer().then(v=>{this.result=v;this.onloadend?.();},e=>this.onerror?.(e));}
};
const root=buildArcaneOrb(T),crystal=root.getObjectByName('FacetedArcaneCrystal').geometry;
const original=crystal.attributes.position.array,flat=new Float32Array(original.length);
const groups=crystal.groups.slice().sort((a,b)=>a.materialIndex-b.materialIndex);
let offset=0;
crystal.clearGroups();
for(const {start,count,materialIndex} of groups){
 flat.set(original.subarray(start*3,(start+count)*3),offset*3);
 const last=crystal.groups.at(-1);
 if(last?.materialIndex===materialIndex)last.count+=count;
 else crystal.addGroup(offset,count,materialIndex);
 offset+=count;
}
assert.equal(offset*3,original.length);
crystal.setAttribute('position',new T.BufferAttribute(flat,3));
crystal.computeVertexNormals();
const out=await new GLTFExporter().parseAsync(root,{binary:true});
const view=new DataView(out);
assert.equal(view.getUint32(0,true),0x46546c67);
assert.equal(view.getUint32(8,true),out.byteLength);
const glb=JSON.parse(new TextDecoder().decode(new Uint8Array(out,20,view.getUint32(12,true))));
assert(!(glb.buffers??[]).some(b=>b.uri)&&!(glb.images??[]).some(b=>b.uri));
assert((glb.materials??[]).some(m=>m.alphaMode==='BLEND')&&(glb.materials??[]).some(m=>m.emissiveFactor?.some(n=>n>0)));
const {scene,animations}=await new GLTFLoader().parseAsync(out,'');
assert.equal(animations.length,0);
const bounds=new T.Box3().setFromObject(scene,true);
assert(Math.abs(bounds.min.y)<1e-7);
const primitives=glb.meshes.flatMap(m=>m.primitives);
const triangles=primitives.reduce((a,p)=>a+glb.accessors[p.indices??p.attributes.POSITION].count/3,0);
await writeFile(process.argv[2]??'orb.glb',new Uint8Array(out));
console.log(JSON.stringify({bytes:out.byteLength,bounds:[bounds.min.toArray(),bounds.max.toArray()],primitives:primitives.length,triangles},null,2));
