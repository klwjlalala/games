import * as T from './vendor/three.module.min.js';

const directory = new URL('../../assets/3d/', import.meta.url);
let pending;

// Keep the source meshes immutable. Both the inspector and the street use the same named parts.
export function loadVillage() {
  return (pending ??= readVillage().catch((error) => {
    pending = null;
    throw error;
  }));
}

async function readVillage() {
  const { GLTFLoader } = await import('./vendor/GLTFLoader.min.js');
  const response = await fetch(new URL('catalog.json', directory));
  if (!response.ok) throw Error('Village catalog: ' + response.status);
  const catalog = await response.json();
  const { scene } = await new GLTFLoader().loadAsync(new URL(catalog.file, directory).href);
  const parts = new Map(scene.children.map((child) => [child.name, child]));
  for (const name of Object.keys(Object.assign({}, ...Object.values(catalog.groups)))) {
    if (!parts.has(name)) throw Error('Missing village part: ' + name);
  }
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    if (mesh.material.map) mesh.material.map.anisotropy = 4;
    if (mesh.material.normalMap) mesh.material.normalScale.setScalar(0.68);
  });
  return { catalog, parts };
}

// The Standard pack has one root per module, with one mesh per material.
export function villageBatch(library, parent, windows) {
  const batches = new Map();
  const transform = new T.Object3D();
  function place(name, x, y, z, yaw = 0, sx = 1, sy = sx, sz = sx, palette = {}, slope = 0) {
    transform.position.set(x, y, z);
    transform.rotation.set(0, yaw, slope);
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    const root = library.parts.get(name);
    root.updateMatrixWorld();
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const material = mesh.material.name;
      const color = palette[material] ?? (material === 'MI_WindowGlass' ? 0x396579 : 0xffffff);
      if (!batches.has(mesh)) batches.set(mesh, []);
      batches.get(mesh).push([transform.matrix.clone().multiply(mesh.matrixWorld), color]);
    });
  }
  function finish() {
    for (const [mesh, instances] of batches) {
      const surface = mesh.material.name === 'MI_WindowGlass' ? windows : mesh.material;
      const batch = new T.InstancedMesh(mesh.geometry, surface, instances.length);
      batch.castShadow = surface !== windows;
      batch.receiveShadow = true;
      instances.forEach(([matrix, color], i) => {
        batch.setMatrixAt(i, matrix);
        batch.setColorAt(i, new T.Color(color));
      });
      parent.add(batch);
    }
  }
  return { place, finish };
}
