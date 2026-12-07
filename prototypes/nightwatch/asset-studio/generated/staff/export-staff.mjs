import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildStaff } from './staff.mjs';
import { batchStaff } from './batch.mjs';

globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => { this.result = result; this.onloadend?.(); }, (error) => this.onerror?.(error));
  }
};
const group = batchStaff(THREE,buildStaff(THREE));
const stats = group.userData.geometryStats;
if (!stats.withinTriangleBudget || stats.muzzleCount !== 1 || Math.abs(stats.groundY) > 1e-6) throw new Error(JSON.stringify(stats));
const bytes = await new GLTFExporter().parseAsync(group, {binary:true});
const dv = new DataView(bytes);
if (dv.getUint32(0,true) !== 0x46546c67 || dv.getUint32(8,true) !== bytes.byteLength) throw new Error('invalid GLB');
const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,dv.getUint32(12,true))));
if ((json.buffers ?? []).some(x=>x.uri) || (json.images ?? []).some(x=>x.uri)) throw new Error('external asset');
const reloaded = await new GLTFLoader().parseAsync(bytes,'');
const node = reloaded.scene.getObjectByName('Muzzle');
const bounds = new THREE.Box3().setFromObject(reloaded.scene,true);
if (!node || Math.abs(bounds.min.y)>1e-6) throw new Error('anchor or floor changed');
await writeFile(resolve(process.argv[2] ?? 'staff.glb'), Buffer.from(bytes));
console.log(JSON.stringify({stats,bytes:bytes.byteLength,anchor:node.getWorldPosition(new THREE.Vector3()).toArray(),primitives:json.meshes.reduce((n,m)=>n+m.primitives.length,0)},null,2));
