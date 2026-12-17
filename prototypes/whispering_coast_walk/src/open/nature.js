import * as T from './vendor/three.module.min.js';
import { height } from './land.js';

const directory = new URL('../../assets/3d/nature/', import.meta.url);

// Independent of the town kit. A missing environment file must never prevent a save loading.
export async function loadNature() {
  const { GLTFLoader } = await import('./vendor/GLTFLoader.min.js');
  const textureLoader = new T.TextureLoader();
  const maps = ['oak', 'pine', 'ash', 'bark', 'barkNormal', 'sand', 'sandNormal', 'grass'];
  const [glb, ...images] = await Promise.all([
    new GLTFLoader().loadAsync(new URL('shore.glb', directory).href),
    ...maps.map((name) =>
      textureLoader.loadAsync(
        new URL(name + (['oak', 'ash', 'pine'].includes(name) ? '.png' : '.webp'), directory).href,
      ),
    ),
  ]);
  const rocks = Object.fromEntries(glb.scene.children.map((obj) => [obj.name, obj]));
  for (const id of ['granite', 'slab', 'reef', 'cliff', 'graniteFar', 'slabFar', 'reefFar']) {
    if (!rocks[id]?.material.normalMap) throw Error('Incomplete shoreline pack: ' + id);
  }
  const nature = { rocks };
  maps.forEach((name, i) => {
    const tex = images[i];
    if (!name.endsWith('Normal')) tex.colorSpace = T.SRGBColorSpace;
    if (i >= 3) tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = i >= 3 ? 4 : 2;
    nature[name] = tex;
  });
  return nature;
}

// The tide shades both stone and adjacent water. One static footprint map
// covers the tidal strip, avoiding a fragment loop over hundreds of rocks.
export function shoreline(scene, nature, world, shadow, lite) {
  const bytes = new Uint8Array(1024 * 256);
  const wash = new T.DataTexture(bytes, 1024, 256, T.RedFormat);
  wash.magFilter = wash.minFilter = T.LinearFilter;
  function footprint(x, z, r) {
    const a = (x + 100) * 5.12,
      b = (z - 10) * 5.12,
      scale = r * 5.12;
    const w = scale + 7;
    for (let v = Math.max(0, Math.floor(b - w)); v <= Math.min(255, b + w); v++)
      for (let u = Math.max(0, Math.floor(a - w)); u <= Math.min(1023, a + w); u++) {
        const d = Math.hypot(u - a, v - b) - scale;
        const i = u + v * 1024;
        bytes[i] = Math.max(bytes[i], 255 * T.MathUtils.clamp((7 - d) / (7 + scale * 0.64), 0, 1));
      }
  }

  const lod = [],
    materials = {},
    cells = new Map(),
    transform = new T.Object3D();
  for (const id of ['granite', 'slab', 'reef', 'cliff']) {
    const { map, normalMap } = nature.rocks[id].material;
    map.anisotropy = 4;
    const material = new T.MeshStandardMaterial({
      map,
      normalMap,
      roughness: 0.86,
      side: id === 'cliff' ? T.DoubleSide : T.FrontSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 rockPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        rockPos=(instanceMatrix*vec4(position,1.)).xyz;
      `,
        );
      shader.fragmentShader =
        'varying vec3 rockPos;\n' +
        shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
          #include <map_fragment>
          float edge=rockPos.y+.045*sin(rockPos.z*6.)+.034*sin(rockPos.x*8.);
          float wet=1.-smoothstep(.11,.45,edge);
          diffuseColor.rgb*=mix(vec3(1.07,1.09,1.13),vec3(.37,.55,.64),wet);
          diffuseColor.rgb*=.73+.27*smoothstep(.0,.6,rockPos.y);
          float ledge=abs(normalize(cross(dFdx(rockPos),dFdy(rockPos))).y);
          if(rockPos.z<35. && rockPos.x<-20.){
            float moss=sin(rockPos.x*3.+rockPos.z)+.58*sin(rockPos.z*5.-rockPos.y*3.);
            float cap=smoothstep(.55,.94,ledge+.23*moss)*smoothstep(1.3,4.,rockPos.y);
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,1.15,.42),cap);
          }
        `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.31,wet);',
          );
    };
    materials[id] = material;
  }
  function put(id, x, y, z, yaw, sx, sy, sz, detail = false, tilt = 0) {
    const key = [id, Math.floor(x / 23), Math.floor(z / 23), detail].join('/');
    if (!cells.has(key)) cells.set(key, { id, detail, instances: [] });
    transform.position.set(x, y, z);
    transform.rotation.set(tilt, yaw, 0.055 * Math.sin(x * 17), 'YXZ');
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    const tint = new T.Color(id === 'slab' ? 0xc4def6 : id === 'reef' ? 0xd5edff : 0xe2f0ff);
    tint.multiplyScalar((id === 'cliff' ? 1.24 : 1.07) + 0.2 * Math.sin(z * 11 + x));
    cells.get(key).instances.push([transform.matrix.clone(), tint]);
    if (id === 'cliff') return;
    const r = (id === 'reef' ? 1.6 : id === 'slab' ? 1.05 : 0.79) * sx;
    if (y < 0.65) footprint(x, z, r);
    if (r > 0.35) shadow(x, z, r * 1.38);
  }

  function stone(i, x, z, size, angle) {
    const y = height(x, z);
    const id = i % 5 === 0 ? 'reef' : i % 2 ? 'granite' : 'slab';
    const s = size * (id === 'reef' ? 0.41 : id === 'slab' ? 0.61 : 0.83);
    put(
      id,
      x,
      Math.max(-s * 0.66, y - s * 0.21),
      z,
      angle,
      s,
      s * (0.81 + 0.27 * Math.sin(angle)),
      s * 1.05,
      size > 1.25,
    );
  }
  function finish(plant) {
    // The source cliff is a straight, open-ended strip. Curve the strata inland
    // and taper both cut ends under the water before reusing it as an island.
    const cliff = nature.rocks.cliff.geometry;
    const vertices = cliff.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i),
        z = vertices.getZ(i),
        y = vertices.getY(i);
      const slope = 1 - T.MathUtils.smoothstep(Math.abs(x + 0.31 * z), 9, 19.8);
      const ridge = 0.77 + 0.17 * Math.sin(0.35 * x) + 0.12 * Math.sin(0.72 * x + z * 0.3);
      vertices.setXYZ(i, x, y * ridge * slope - (1 - slope) * 2, z - 0.012 * x * x);
    }
    cliff.computeVertexNormals();
    cliff.computeBoundingSphere();
    cliff.computeBoundingBox();
    const island = new T.Mesh(cliff, materials.cliff);
    const ray = new T.Raycaster();
    ray.ray.direction.set(0, -1, 0);
    // Frame the original landing without closing the walkable channel through it.
    for (const [x, z, size, a] of [
      [-42.46, 38.19, 1.19, 0.87],
      [-52.8, 39.7, 0.94, 2.9],
      [-40, 41.9, 1.63, 1.2],
      [-56.7, 41, 1.27, 4.1],
      [-48, 46, 1.04, 2.7],
      [-61, 40.6, 1.8, 2.3],
    ]) {
      const y = Math.max(-0.35, height(x, z) - 0.18);
      put('reef', x, y, z, a, size, size * 1.34, size, true);
      if (y > -0.2) world.block(x, z, size * 2.85, size * 2.5, size * 1.09);
      put('granite', x + 0.4 * size, y - 0.1, z + 0.21, a, size * 0.77, size * 1.01, size, true);
      for (let j = 0; j < 14; j++) {
        const t = j * 2.4,
          r = size * (1.32 + 0.064 * j);
        const u = x + r * Math.cos(t),
          v = z + r * Math.sin(t);
        const s = size * (0.08 + 0.5 * (1 - j / 14) ** 2);
        put(j % 3 ? 'slab' : 'granite', u, Math.max(-0.43, height(u, v) - s * 0.23), v, t, s, s * 0.9, s);
      }
    }
    // Small shingle at the wrack line, in irregular pockets with the footpath kept clear.
    for (let i = 0; i < 180; i++) {
      const x = -54 + 16 * (0.5 + 0.5 * Math.sin(7.62 * i)),
        z = 37.2 + 2.7 * Math.cos(2.48 * i);
      if (Math.sin(x * 1.07 + z * 0.54) < 0.28) continue;
      const r = 0.024 + 0.09 * (0.5 + 0.5 * Math.sin(i * 2.35)) ** 2;
      put(i % 2 ? 'slab' : 'granite', x, height(x, z) - 0.21 * r, z, i, r, 0.83 * r, r);
    }
    // Scattered skerries beyond the swim line. The open gaps preserve a distant horizon.
    for (const [x, z, s, a] of [
      [-86, 91, 0.9, 0.31],
      [-43, 102, 0.95, -0.42],
      [17, 116, 1.29, 0.34],
      [74, 99, 1.04, -0.32],
      [116, 76, 0.89, -0.75],
    ]) {
      put('cliff', x, -1.55, z, Math.PI + a, s, s * 1.12, s * 1.5);
      island.matrixWorld.copy(transform.matrix);
      for (let i = 0; i < 28; i++) {
        const pos = new T.Vector3(-14 + i, 0, Math.sin(i * 31 + x) * 1.81).applyMatrix4(transform.matrix);
        ray.ray.origin.set(pos.x, 30, pos.z);
        const hit = ray.intersectObject(island, false)[0];
        if (hit?.point.y > 1.1)
          plant(pos.x, hit.point.y - 0.37, pos.z, s * (2.41 + 1.3 * Math.sin(i * 13.74 + x)), true);
      }
      for (let j = -4; j <= 4; j++) {
        const u = x + j * s * 4.1,
          v = z - 4.2 - Math.sin(a) * j * s * 4.1;
        const k = s * (1.9 + 0.73 * Math.cos(j * 3.79 + x));
        put('granite', u, -0.6, v, x + j, k * 1.69, k * 1.25, k);
        if (j % 2 === 0) put('reef', u, -0.34, v - 4, j, k * 0.8, k * 0.68, k);
      }
    }
    wash.needsUpdate = true;
    for (const { id, detail, instances } of cells.values()) {
      const far = nature.rocks[id + 'Far'];
      const shape = detail || !far ? nature.rocks[id] : far;
      const mesh = new T.InstancedMesh(shape.geometry, materials[id], instances.length);
      instances.forEach(([m, color], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, color);
      });
      mesh.receiveShadow = true;
      mesh.castShadow = id !== 'cliff';
      mesh.computeBoundingSphere();
      if (detail) {
        const centre = mesh.boundingSphere.center;
        lod.push((camera) => {
          mesh.geometry = camera.position.distanceTo(centre) < (lite ? 28 : 46) ? shape.geometry : far.geometry;
        });
      }
      scene.add(mesh);
    }
  }
  return {
    stone,
    rock: put,
    finish,
    wash,
    update(camera) {
      for (const select of lod) select(camera);
    },
  };
}

// Two distant ridgelines behind the playable terrain leave the sea horizon open.
export function horizon(scene) {
  for (const band of [0, 1]) {
    const geo = new T.PlaneGeometry(1, 1, 256, 18);
    const pos = geo.attributes.position,
      colors = [];
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) + 0.5;
      const a = pos.getX(i) * 3.84;
      const seed = a * 13.76 + band * 2;
      const folds =
        Math.sin(seed) + 0.51 * Math.cos(3.63 * seed) + 0.28 * Math.cos(seed * 7.36) + 0.14 * Math.sin(seed * 19);
      // Different skylines for the pine foothills and the higher granite
      // peaks. Bend the spurs down the face instead of stretching a single
      // silhouette into a curtain from crest to foot.
      const summit = (at, width) => Math.max(0, 1 - Math.abs(a - at) / width) ** 1.36;
      const peaks = band
        ? 29 * summit(-1.12, 0.36) + 38 * summit(-0.49, 0.33) + 28 * summit(0.08, 0.39)
          + 34 * summit(0.61, 0.32) + 20 * summit(1.23, 0.33)
        : 13 * summit(-0.81, 0.63) + 11 * summit(0.32, 0.5) + 14 * summit(1.18, 0.47);
      const spur = Math.sin(a * 23 + 3.2 * t) + 0.42 * Math.cos(a * 58 - t * 5.9);
      const r = 1.06 + 0.48 * t + 0.24 * band + 0.033 * folds + 0.085 * spur * t * (1 - t);
      const ridge = 21 + 11 * band + peaks + folds * (3.1 + 1.3 * band) + 3.6 * Math.cos(a * 5);
      const y = (ridge + spur * (1 - t) * 7.4) * t * (1 - T.MathUtils.smoothstep(Math.abs(a), 1.48, 1.89)) - 6;
      pos.setXYZ(i, Math.sin(a) * 102 * r, y, -Math.cos(a) * 85 * r - 7);
      const tint = new T.Color(band ? 0x638094 : 0x466e68).lerp(new T.Color(band ? 0xacc5d3 : 0x719891), t * t);
      if (band) tint.lerp(new T.Color(0xd4ddeb), T.MathUtils.smoothstep(y + 3 * spur, 40, 61));
      colors.push(...tint.multiplyScalar(0.89 + 0.11 * folds + 0.14 * spur).toArray());
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    scene.add(new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));
  }
}
