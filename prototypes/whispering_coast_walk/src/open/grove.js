import * as T from './vendor/three.module.min.js';
import { cypress, fern } from './botany.js';
import { shore } from './land.js';

const vec = (x, y, z) => new T.Vector3(x, y, z);
const radial = (angle, length, y) => vec(length * Math.sin(angle), y, length * Math.cos(angle));
const turn = Math.PI * (3 - Math.sqrt(5));

function randomSource(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Trunk and foliage get separate indexed meshes, shared by every instance of a species.
function surface() {
  const xyz = [],
    rgb = [],
    uv = [],
    normals = [],
    flex = [],
    indices = [];
  function vertex(p, n, u, v, tint, bend) {
    xyz.push(...p.toArray());
    normals.push(...n.toArray());
    uv.push(u, v);
    rgb.push(...tint.toArray());
    flex.push(bend);
  }
  function build() {
    const geometry = new T.BufferGeometry();
    for (const [name, array, size] of [
      ['position', xyz, 3],
      ['normal', normals, 3],
      ['uv', uv, 2],
      ['color', rgb, 3],
      ['flex', flex, 1],
    ])
      geometry.setAttribute(name, new T.Float32BufferAttribute(array, size));
    geometry.setIndex(indices);
    return geometry;
  }
  return { vertex, indices, flex, build };
}

function specimen(kind, seed, distant = false, exposure = 0) {
  const wood = surface(),
    leaves = surface();
  const pine = kind === 'pine' || exposure > 0,
    shrub = kind === 'ash';
  const rng = randomSource(seed);
  const phase = rng() * Math.PI * 2;
  // Carry a perpendicular axis along each bent limb so the bark follows the grain.
  function limb(path, radii, sides) {
    if (distant) {
      // Keep the same trunk line and principal forks. The small roots and
      // twigs disappear below a pixel at the far tier.
      if (sides === 4 || sides === 6) return;
      if (sides === 5 || sides === 7) {
        path = [path[0], path[3]];
        radii = [radii[0], 0.001];
      }
      sides = sides === 12 ? 5 : 3;
    }
    let across = vec(1, 0, 0),
      v = 0;
    for (const [i, p] of path.entries()) {
      const along = (path[i + 1] ?? p)
        .clone()
        .sub(path[i - 1] ?? p)
        .normalize();
      if (Math.abs(across.dot(along)) > 0.98) across.set(0, 0, 1);
      const side = along.clone().cross(across).normalize();
      across = side.clone().cross(along);
      if (i) v += p.distanceTo(path[i - 1]) * 3.7;
      const base = wood.flex.length;
      for (let j = 0; j <= sides; j++) {
        const a = (2 * Math.PI * j) / sides;
        const n = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
        const r = radii[i] * (1 + 0.085 * Math.sin(5 * a + phase + i * 0.47));
        const point = p.clone().addScaledVector(n, r);
        const tint = new T.Color(0xe8d8c8).multiplyScalar(
          0.48 + 0.49 * Math.min(1, p.y * 3) + 0.07 * Math.sin(a * 3 + phase),
        );
        wood.vertex(point, n, j / sides, v, tint, 0);
        if (i && j) {
          const k = base + j;
          wood.indices.push(k - sides - 2, k - sides - 1, k - 1, k - 1, k - sides - 1, k);
        }
      }
    }
  }
  // Leaf sprays are attached at the stem and fan out in 3D, never facing the camera.
  let sprayIndex = 0;
  function spray(root, angle, slope, len, width, roll, light = 1) {
    // Consume the same seed for both tiers to preserve branch positions.
    const variation = rng();
    if (distant) {
      if (sprayIndex++ % 3 !== 0) return;
      len *= 1.18;
      width *= 1.47;
    }
    const forward = radial(angle, Math.cos(slope), Math.sin(slope));
    const right = radial(angle + Math.PI / 2, 1, 0).applyAxisAngle(forward, roll);
    const tip = root.clone().addScaledVector(forward, len);
    const n = vec(tip.x, tip.y - (shrub ? 0.23 : 0.57), tip.z)
      .normalize()
      .addScaledVector(forward, 0.54);
    n.y += 0.61;
    n.normalize();
    const sun = T.MathUtils.clamp(tip.y * 0.92 + Math.hypot(tip.x, tip.z) - 0.28, 0, 1);
    const tint = new T.Color(pine ? 0x75a98c : 0xa5bc75).lerp(new T.Color(pine ? 0xe4ffb6 : 0xfff896), sun);
    tint.multiplyScalar(light * (0.57 + 0.64 * sun) * (0.78 + 0.43 * variation));
    const k = leaves.flex.length;
    for (const end of [0, 1]) {
      const c = end ? tip : root;
      const shade = tint.clone().multiplyScalar(end ? 1.42 : 0.66);
      for (const sign of [-1, 1]) {
        const pos = c.clone().addScaledVector(right, sign * width * 0.5);
        leaves.vertex(pos, n, (sign + 1) / 2, end, shade, end ? (shrub ? 0.54 : 1) : 0);
      }
    }
    leaves.indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  if (shrub) {
    for (let i = 0; i < 26; i++) {
      const a = i * turn + phase;
      spray(
        radial(a, 0.037, -0.046),
        a,
        0.37 + rng() * 1.21,
        0.44 + rng() * 0.57,
        0.45 + 0.21 * rng(),
        rng() * 2.8,
      );
    }
    return { leaves: leaves.build() };
  }
  const lean = radial(phase, pine ? 0.034 : 0.142, 0);
  const trunk = (t) =>
    lean
      .clone()
      .multiplyScalar(t * t)
      .add(radial(phase + t * 8, (pine ? 0.006 : 0.024) * Math.sin(5 * t), t));
  for (let i = 0; i < 8; i++) {
    const a = phase + turn * i,
      r = 0.116 + rng() * 0.078;
    limb(
      [
        radial(a, 0.021, 0.067 + rng() * 0.061),
        radial(a + 0.14, 0.055, 0.026),
        radial(a, 0.66 * r, -0.002),
        radial(a - 0.18, r, -0.046),
      ],
      [0.018, 0.026, 0.016, 0.007],
      6,
    );
  }
  if (exposure) {
    cypress(exposure, phase, rng, limb, spray);
    return { wood: wood.build(), leaves: leaves.build() };
  }
  limb(
    [-0.067, 0, 0.06, 0.14, 0.25, 0.36, 0.48, 0.59, 0.71, 0.83, 0.943].map(trunk),
    [0.076, 0.062, 0.045, 0.038, 0.035, 0.029, 0.024, 0.02, 0.015, 0.01, 0.003].map((v) => (pine ? v * 0.75 : v)),
    12,
  );
  const count = pine ? 41 : 13;
  for (let j = 0; j < count; j++) {
    const t = j / (count - 1),
      a = phase + turn * j + rng() * 0.44;
    const y = pine ? 0.225 + t * 0.704 : 0.265 + t * 0.54;
    const reach = pine ? (0.195 + 0.05 * rng()) * (1 - 0.79 * t) : (0.225 + 0.123 * rng()) * (1 - 0.57 * t * t);
    const lift = pine ? -0.047 + 0.067 * t : 0.103 + 0.162 * rng() - 0.096 * t;
    const start = trunk(y);
    const elbow = start.clone().add(radial(a + 0.27, reach * 0.34, pine ? -0.013 : lift * 0.52));
    const fork = start.clone().add(radial(a, reach * 0.69, lift * (pine ? 1 : 0.63)));
    const end = start.clone().add(radial(a - 0.14, reach, lift));
    const radius = (pine ? 0.009 : 0.019) * (1 - t * 0.61);
    limb([start, elbow, fork, end], [radius, radius * 0.85, radius * 0.55, 0.002], pine ? 5 : 7);
    if (pine) {
      for (let k = 0; k < 10; k++) {
        const side = (k % 2) * 2 - 1,
          u = k / 10;
        const base = k < 5 ? elbow.clone().lerp(fork, u * 2) : fork.clone().lerp(end, 2 * u - 1);
        spray(
          base,
          a + side * (1.34 - u * 0.9),
          -0.36 + 0.65 * rng() + 0.46 * t,
          (0.127 + rng() * 0.102) * (1 - t * 0.5),
          0.153 * (1 - t * 0.39),
          rng() * 1.89 - 0.95,
        );
      }
    } else {
      // Secondary forks carry separate sunlit tips and a shaded interior.
      for (let k = 0; k < 6; k++) {
        const side = (k % 2) * 2 - 1,
          angle = a + side * (1.55 - 0.187 * k);
        const base = k < 3 ? elbow.clone().lerp(fork, k / 3) : fork.clone().lerp(end, (k - 3) / 3);
        const tip = base.clone().add(radial(angle, 0.051 + rng() * 0.078, 0.032 + rng() * 0.107));
        limb([base, tip], [0.007 * (1 - t * 0.4), 0.002], 4);
        for (let i = 0; i < 6; i++) {
          const root = base.clone().lerp(tip, 0.43 + i * 0.11);
          const scale = (0.158 + rng() * 0.077) * (1 - 0.21 * t);
          spray(
            root,
            angle + turn * i,
            0.04 + rng() * 1.49,
            scale,
            scale * (1.06 + rng() * 0.22),
            rng() * Math.PI,
          );
        }
      }
    }
  }
  for (let j = 0; j < 18; j++)
    spray(
      trunk(0.87 + 0.06 * rng()),
      phase + turn * j,
      0.77 + 0.8 * rng(),
      0.1 + rng() * 0.066,
      0.112,
      rng() * Math.PI,
    );
  return { wood: wood.build(), leaves: leaves.build() };
}

function foliage(map, wind, focus, lite) {
  const material = new T.MeshLambertMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.22,
    alphaToCoverage: !lite,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind, { focus });
    shader.vertexShader =
      'attribute float flex; uniform float elapsed,breeze; uniform vec3 focus; varying float treeVisibility;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      vec3 transformed=position;
      vec3 worldTree=(instanceMatrix*vec4(position,1.)).xyz;
      float gust=sin(worldTree.x*.63+worldTree.z*.37-elapsed*2.);
      // Project the meadow's prevailing wind into the local frame of each crown.
      vec2 windAxis=normalize(vec2(instanceMatrix[0].x,instanceMatrix[2].x));
      transformed.xz+=windAxis*flex*breeze*(.005+.013*gust);
      transformed.y+=flex*breeze*.007*sin(3.8*elapsed+worldTree.z*3.);
      vec3 line=focus-cameraPosition;
      float along=clamp(dot(worldTree-cameraPosition,line)/max(dot(line,line),.01),0.,1.);
      float dist=length(worldTree-cameraPosition-along*line);
      treeVisibility=smoothstep(.25,1.36,dist);
    `,
      );
    // Smooth crown normals on both faces simulate light transmitted through thin leaves.
    shader.fragmentShader =
      'varying float treeVisibility;\n' +
      shader.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;')
        .replace(
          '#include <alphatest_fragment>',
          `
        diffuseColor.a*=treeVisibility;
        #include <alphatest_fragment>
      `,
        );
  };
  return material;
}

export function grove(scene, wind, nature, lite, sunDir) {
  const shade = shadeMap();
  nature.shading = { shadeAtlas: { value: shade.tex }, sunDir, projectShade: { value: lite ? 1 : 0 } };
  Object.assign(wind, nature.shading);
  const focus = { value: new T.Vector3() };
  const levels = [], understory = [];
  const bark = new T.MeshLambertMaterial({ map: nature.bark, normalMap: nature.barkNormal, vertexColors: true });
  const needles = foliage(nature.pine, wind, focus, lite);
  const broadleaf = foliage(nature.oak, wind, focus, lite);
  function tree(kind, seed, exposure = 0) {
    return {
      kind, exposure,
      material: kind === 'pine' || exposure ? needles : broadleaf,
      near: specimen(kind, seed, false, exposure),
      far: specimen(kind, seed, true, exposure),
    };
  }
  const oak = tree('oak', 7812), spreadingOak = tree('spreading-oak', 4205), pine = tree('pine', 3150);
  const headland = tree('headland-cypress', 831, 0.94), sheltered = tree('sheltered-cypress', 3287, 0.57);
  const ash = { kind: 'ash', near: specimen('ash', 465), material: foliage(nature.ash, wind, focus, lite) };
  const bracken = {
    kind: 'fern', near: { leaves: fern(surface(), randomSource(817), lite) }, material: foliage(null, wind, focus, lite),
  };
  const tiles = new Map(), o = new T.Object3D();
  function add(x, y, z, h, type) {
    const id = [Math.floor(x / 32), Math.floor(z / 32), type.kind].join(',');
    if (!tiles.has(id)) tiles.set(id, { type, mats: [] });
    o.position.set(x, y, z);
    const spread = h * (0.93 + 0.154 * Math.sin(x * 7.45 + z));
    o.scale.set(spread, h, spread);
    o.rotation.y = type.exposure ? 0.31 * Math.sin(x * 2.1 + z) : x * 2.1 + z;
    o.updateMatrix();
    tiles.get(id).mats.push(o.matrix.clone());
  }
  function finish() {
    for (const { type, mats } of tiles.values()) {
      const bounds = new T.Sphere(), layers = [];
      for (const [layer, near] of Object.entries(type.near)) {
        const mesh = new T.InstancedMesh(near, layer === 'wood' ? bark : type.material, mats.length);
        mesh.name = type.kind + '-' + layer;
        mats.forEach((m, i) => {
          mesh.setMatrixAt(i, m);
          const hue = Math.sin(m.elements[12] * 2.84 + m.elements[14]);
          if (layer === 'leaves')
            mesh.setColorAt(i, new T.Color(1.07 + 0.32 * hue, 1.13 + 0.12 * hue, 1.04 - 0.13 * hue));
        });
        mesh.castShadow = !!type.far;
        mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        if (type.far) {
          // Far sprays are wider. Include both outlines when culling, and
          // switch bark and canopy together even on strongly leaning trees.
          const far = type.far[layer];
          const outline = mesh.boundingSphere.clone();
          mesh.geometry = far;
          mesh.computeBoundingSphere();
          mesh.boundingSphere.union(outline);
          mesh.geometry = near;
          bounds.union(mesh.boundingSphere);
          layers.push({ mesh, near, far });
        } else understory.push(mesh);
        scene.add(mesh);
      }
      if (layers.length) levels.push({ layers, bounds, detailed: true });
    }
    tiles.clear();
  }
  return {
    plant(x, y, z, h, slim) {
      const inland = shore(x) - z;
      let type = slim ? pine : Math.sin(x + z) > 0.1 ? spreadingOak : oak;
      if (z > 48) type = Math.cos(x * 0.43) < -0.45 ? pine : headland;
      else if (inland < 12) type = headland;
      else if (inland < 23 && !slim) type = sheltered;
      const offset = h * type.exposure * 0.31;
      shade.stamp(x, z, h, type === pine, offset);
      add(x, y, z, h, type);
    },
    bush(x, y, z, h, fernBed = false) {
      add(x, y, z, h, fernBed ? bracken : ash);
    },
    finish,
    update(p, camera) {
      focus.value.set(p.x, p.y + 1.6, p.z);
      for (const tile of levels) {
        const limit = (lite ? 28 : 46) + (tile.detailed ? 3 : 0);
        const detailed = tile.bounds.distanceToPoint(camera.position) < limit;
        if (tile.detailed === detailed) continue;
        tile.detailed = detailed;
        for (const { mesh, near, far } of tile.layers) mesh.geometry = detailed ? near : far;
      }
      for (const mesh of understory)
        mesh.visible = mesh.boundingSphere.distanceToPoint(camera.position) < (lite ? 23 : 43);
    },
  };
}

// Red stores root contact, green a top-down canopy. The latter projects
// along the current sun angle on devices without dynamic shadow maps.
function shadeMap() {
  const side = 1536,
    pixels = new Uint8Array(side * side * 2);
  const tex = new T.DataTexture(pixels, side, side, T.RGFormat);
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  function dab(x, z, r, layer) {
    const a = ((x + 105) * side) / 210,
      b = ((z + 105) * side) / 210,
      w = (r * side) / 210;
    for (let j = Math.max(0, Math.floor(b - w)); j <= Math.min(side - 1, b + w); j++)
      for (let i = Math.max(0, Math.floor(a - w)); i <= Math.min(side - 1, a + w); i++) {
        const d = ((i - a) ** 2 + (j - b) ** 2) / (w * w);
        const k = (j * side + i) * 2 + layer;
        pixels[k] = Math.max(pixels[k], 255 * Math.max(0, 1 - d) ** (layer ? 0.81 : 2));
      }
  }
  function stamp(x, z, h, slim, offset) {
    if (z > 48) return;
    dab(x, z, h * 0.34, 0);
    x += offset;
    dab(x, z, h * (slim ? 0.215 : 0.38), 1);
    for (let j = 0; j < 13; j++) {
      const angle = j * turn + x;
      const r = h * (slim ? 0.136 : 0.28) * (0.75 + 0.26 * Math.cos(j * 8.1 + z));
      dab(x + Math.sin(angle) * r, z + Math.cos(angle) * r, h * (slim ? 0.105 : 0.169), 1);
    }
  }
  return { tex, stamp };
}
