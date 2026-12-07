import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The prop's visible parts are static. Bake transforms and batch by material
// while preserving the named game-effect anchor and base dimensions.
export function batchStaff(THREE, input){
  input.updateMatrixWorld(true);
  const out=new THREE.Group(), batches=new Map();
  out.name=input.name;
  out.userData={...input.userData};
  input.traverse(node=>{
    if(!node.isMesh)return;
    const g=(node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone()).applyMatrix4(node.matrixWorld);
    const p=g.getAttribute('position'), n=g.getAttribute('normal');
    if(!p || !n)throw new Error('missing position or normal');
    const slices=Array.isArray(node.material)?g.groups:[{start:0,count:p.count,materialIndex:0}];
    for(const {start,count,materialIndex} of slices){
      const m=Array.isArray(node.material)?node.material[materialIndex]:node.material;
      if(!m || count%3!==0)throw new Error('invalid material group');
      const key=m.uuid+':'+node.castShadow+':'+node.receiveShadow;
      const item=batches.get(key)??{mat:m,cast:node.castShadow,receive:node.receiveShadow,geo:[]};
      const chunk=new THREE.BufferGeometry();
      chunk.setAttribute('position', new THREE.BufferAttribute(p.array.slice(start*3,(start+count)*3),3));
      chunk.setAttribute('normal', new THREE.BufferAttribute(n.array.slice(start*3,(start+count)*3),3));
      item.geo.push(chunk);batches.set(key,item);
    }
    g.dispose();
  });
  for(const {mat,geo,cast,receive} of batches.values()){
    const geometry=mergeGeometries(geo,false);
    if(!geometry)throw new Error('batch merge failed');
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.name=mat.name;mesh.castShadow=cast;mesh.receiveShadow=receive;
    out.add(mesh);geo.forEach(g=>g.dispose());
  }
  const source=input.getObjectByName('Muzzle');
  if(!source)throw new Error('missing original anchor');
  const anchor=new THREE.Object3D(), q=new THREE.Quaternion();
  anchor.name=source.name;anchor.userData={...source.userData};
  source.getWorldPosition(anchor.position);source.getWorldQuaternion(q);anchor.quaternion.copy(q);
  out.add(anchor);out.updateMatrixWorld(true);
  const old=new THREE.Box3().setFromObject(input,true), next=new THREE.Box3().setFromObject(out,true);
  if(old.min.distanceTo(next.min)>1e-6||old.max.distanceTo(next.max)>1e-6)throw new Error('bounds changed while batching');
  let triangles=0;out.traverse(n=>{if(n.isMesh)triangles+=n.geometry.getAttribute('position').count/3;});
  if(triangles!==input.userData.geometryStats.triangles)throw new Error('triangles changed while batching');
  out.userData.batchedMeshes=batches.size;
  return out;
}
