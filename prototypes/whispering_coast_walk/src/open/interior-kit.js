import * as T from './vendor/three.module.min.js';

// All room meshes are built in metres. Shared profiles keep the prop batches small.
const PI = Math.PI;
const lathe = (points) =>
  new T.LatheGeometry(
    points.map(([x, y]) => new T.Vector2(x, y)),
    20,
  );
function bevel() {
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const p = g.attributes.position,
    n = g.attributes.normal;
  const v = new T.Vector3(),
    base = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    base.copy(v).clampScalar(-0.46, 0.46);
    for (const key of ['x', 'y', 'z']) {
      if (Math.abs(v[key]) < 0.45) base[key] = v[key] = Math.sign(v[key]) * 0.46;
    }
    v.sub(base).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    base.addScaledVector(v, 0.04);
    p.setXYZ(i, base.x, base.y, base.z);
  }
  return g;
}
function blade() {
  const g = new T.PlaneGeometry(1, 1, 2, 5),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5,
      x = p.getX(i);
    p.setXYZ(
      i,
      x * (0.04 + 0.96 * Math.sin(PI * t)),
      t - 0.5,
      0.48 * t * t - 0.17 * Math.abs(x) * Math.sin(t * PI),
    );
  }
  g.computeVertexNormals();
  return g;
}
const shapes = {
  box: bevel(),
  ball: new T.SphereGeometry(0.5, 12, 8),
  stone: new T.DodecahedronGeometry(0.5),
  cone: new T.ConeGeometry(0.5, 1, 12),
  rod: new T.CylinderGeometry(0.5, 0.5, 1, 16),
  ring: new T.TorusGeometry(0.46, 0.04, 6, 32),
  leaf: blade(),
  vase: lathe([
    [0, 0],
    [0.29, 0],
    [0.46, 0.18],
    [0.5, 0.46],
    [0.44, 0.64],
    [0.28, 0.8],
    [0.28, 0.87],
    [0.35, 0.89],
    [0.35, 1],
    [0.26, 1],
    [0.24, 0.84],
    [0, 0.74],
  ]),
  bottle: lathe([
    [0, 0],
    [0.4, 0],
    [0.48, 0.07],
    [0.5, 0.54],
    [0.45, 0.63],
    [0.21, 0.74],
    [0.2, 0.91],
    [0.26, 0.93],
    [0.26, 1],
    [0, 1],
  ]),
  bowl: lathe([
    [0, 0],
    [0.27, 0],
    [0.3, 0.15],
    [0.44, 0.4],
    [0.5, 0.96],
    [0.46, 1],
    [0.42, 0.51],
    [0.25, 0.26],
    [0, 0.26],
  ]),
  sack: lathe([
    [0, 0],
    [0.39, 0],
    [0.47, 0.08],
    [0.5, 0.33],
    [0.43, 0.71],
    [0.19, 0.81],
    [0.15, 0.87],
    [0.26, 1],
    [0, 0.99],
  ]),
  barrel: lathe([
    [0, 0],
    [0.43, 0],
    [0.5, 0.45],
    [0.5, 0.55],
    [0.43, 1],
    [0, 1],
  ]),
  funnel: lathe([
    [0, 0],
    [0.16, 0],
    [0.18, 0.22],
    [0.5, 0.89],
    [0.5, 1],
    [0.45, 1],
    [0.45, 0.91],
    [0.14, 0.26],
    [0, 0.26],
  ]),
};
const plain = new T.MeshStandardMaterial({ roughness: 0.84 });
const metal = new T.MeshStandardMaterial({ roughness: 0.36, metalness: 0.27 });
const leaves = new T.MeshLambertMaterial({ side: T.DoubleSide });
const lit = new T.MeshBasicMaterial();
const timber = new T.MeshLambertMaterial();
timber.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 grain;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    grain=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)) + instanceMatrix[3].xyz*3.;
  `,
    );
  shader.fragmentShader =
    'varying vec3 grain;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    float lines=grain.z*104.+grain.y*78.+sin(grain.x*4.+grain.z*13.)+sin(grain.x*1.7+grain.y*7.);
    float grainWeight=1.-smoothstep(1.,5.,fwidth(lines));
    diffuseColor.rgb*=.94+grainWeight*(.062*sin(lines)+.039*sin(lines*2.7))+.05*sin(lines*.135);
  `,
    );
};

export function batch(parent) {
  const groups = new Map(),
    o = new T.Object3D();
  function put(type, c, x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0, material = plain) {
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    if (rx.isQuaternion) o.quaternion.copy(rx);
    else o.rotation.set(rx, ry, rz, 'YXZ');
    o.updateMatrix();
    if (!groups.has(material)) groups.set(material, new Map());
    const group = groups.get(material);
    if (!group.has(type)) group.set(type, []);
    group.get(type).push([o.matrix.clone(), new T.Color(c)]);
  }
  const shape =
    (type, material) =>
    (c, x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0) =>
      put(type, c, x, y, z, w, h, d, rx, ry, rz, material);
  const box = shape('box'),
    wood = shape('box', timber),
    bar = shape('box', metal),
    rod = shape('rod'),
    ball = shape('ball');
  const rim = shape('ring', metal),
    leaf = shape('leaf', leaves);
  const glow = (type, c, x, y, z, w, h, d, rx, ry, rz) => put(type, c, x, y, z, w, h, d, rx, ry, rz, lit);
  function span(c, a, b, w, d = w, round = false) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a));
    const length = v.length();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    put(round ? 'rod' : 'box', c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, length, d, q);
  }
  function pipe(c, pts, width) {
    for (let i = 1; i < pts.length; i++) {
      span(c, pts[i - 1], pts[i], width, width, true);
      if (i < pts.length - 1) ball(c, ...pts[i], width * 1.04);
    }
  }
  function finish() {
    for (const [surface, types] of groups)
      for (const [type, items] of types) {
        const mesh = new T.InstancedMesh(shapes[type], surface, items.length);
        items.forEach(([matrix, tint], i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, tint);
        });
        mesh.receiveShadow = true;
        mesh.castShadow = surface !== lit;
        parent.add(mesh);
      }
    groups.clear();
  }
  return { put, box, wood, bar, rod, ball, rim, leaf, glow, span, pipe, finish };
}

export function canvasMap(w, h, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

let halo;
export function glowSprite(parent, x, y, z, size, color, opacity = 0.45) {
  halo ??= canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, alpha] of [
      [0, 1],
      [0.24, 0.48],
      [0.64, 0.12],
      [1, 0],
    ])
      g.addColorStop(r, 'rgba(255,255,255,' + alpha + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const light = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color,
      opacity,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  light.position.set(x, y, z);
  light.scale.set(size, size, 1);
  parent.add(light);
  return light;
}

let shadowMap;
export function shade(parent, x, z, w, d, y = 0.016, opacity = 0.65) {
  shadowMap ??= canvasMap(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, a] of [
      [0, 1],
      [0.45, 0.74],
      [0.76, 0.22],
      [1, 0],
    ])
      g.addColorStop(r, 'rgba(255,255,255,' + a + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      map: shadowMap,
      color: 0x251321,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
