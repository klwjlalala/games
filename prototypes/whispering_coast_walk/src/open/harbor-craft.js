import * as T from './vendor/three.module.min.js';
import { lantern } from './frontage.js';

const oak = 0x6a3822, pine = 0xbe7542, rope = 0xd5a766, tar = 0x382d31;
const sailcloth = 0xffebbd, brass = 0xf3ad45, teal = 0x17646d, vermilion = 0xc14b2c;
const quarter = Math.PI / 2;

// Vertices are in the same local frame for hull, rigging and canvas. Every
// vessel can pitch and roll independently while costing one draw call.
function loft() {
  const positions = [], colors = [];
  const vertex = new T.Vector3(), color = new T.Color();
  function triangle(a, b, c, tint) {
    positions.push(...a, ...b, ...c);
    color.set(tint);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  function panel(a, b, c, d, tint) {
    triangle(a, b, c, tint);
    triangle(a, c, d, tint);
  }
  function spar(start, end, radius, tint, sides = 6) {
    const a = new T.Vector3(...start), b = new T.Vector3(...end);
    const axis = b.clone().sub(a).normalize();
    const right = new T.Vector3(0, 1, 0);
    if (Math.abs(axis.y) > 0.95) right.set(0, 0, 1);
    right.cross(axis).normalize().multiplyScalar(radius);
    const up = new T.Vector3().crossVectors(axis, right);
    const rim = (p, i) => {
      const angle = i * Math.PI * 2 / sides;
      return vertex.copy(p).addScaledVector(right, Math.cos(angle)).addScaledVector(up, Math.sin(angle)).toArray();
    };
    for (let i = 0; i < sides; i++) {
      panel(rim(a, i), rim(a, i + 1), rim(b, i + 1), rim(b, i), tint);
      if (radius > 0.04) {
        triangle(start, rim(a, i + 1), rim(a, i), tint);
        triangle(end, rim(b, i), rim(b, i + 1), tint);
      }
    }
  }
  function mesh(name) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const object = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    object.name = name;
    object.castShadow = object.receiveShadow = true;
    return object;
  }
  return { panel, spar, mesh };
}

export function cutter(paint, small = false) {
  const { panel, spar, mesh } = loft();
  // Stem and stern rise above the centre. Narrow lower strakes form the keel.
  function station(i, side, level, breadth) {
    const u = i / 8 - 1;
    const fullness = Math.pow(Math.max(0, 1 - u * u), 0.67) * (1 - 0.115 * u);
    return [3.27 * u, level + (0.224 + 0.081 * u) * u * u, side * fullness * breadth];
  }
  const strakes = [
    [-0.58, 0], [-0.093, 0.754, tar], [0.14, 0.945, 0x8e4227],
    [0.491, 1.048, paint], [0.542, 1.065, brass], [0.716, 1.118, paint],
    [0.784, 1.127, sailcloth], [0.892, 1.157, oak], [0.892, 1.016, pine], [0.58, 0.968, oak],
  ];
  for (let i = 0; i < 16; i++) {
    for (const s of [-1, 1]) {
      for (let j = 1; j < strakes.length; j++) {
        const [h, r, c] = strakes[j], [y, w] = strakes[j - 1];
        panel(station(i, s, y, w), station(i + 1, s, y, w),
          station(i + 1, s, h, r), station(i, s, h, r), c);
      }
    }
    panel(station(i, -1, 0.58, 0.97), station(i + 1, -1, 0.58, 0.97),
      station(i + 1, 1, 0.58, 0.97), station(i, 1, 0.58, 0.97), i % 2 ? 0x9e5831 : pine);
  }
  for (const j of [3, 6, 11, 13]) {
    const a = station(j, 1, 0.76, 1.035), b = station(j, -1, 0.76, 1.035);
    panel(a, b, [b[0] + 0.26, b[1], b[2]], [a[0] + 0.26, a[1], a[2]], rope);
  }
  spar([2.15, 0.834, 0], [3.87, 1.357, 0], 0.069, oak);
  spar([-3.23, 0.68, 0], [-3.61, 1.274, 0], 0.081, tar);
  const peak = small ? 2.62 : 6.862;
  spar([0, 0.54, 0], [0, peak, 0], 0.088, oak, 9);
  for (const h of [1.019, peak - 0.22, peak])
    spar([0, h - 0.073, 0], [0, h + 0.022, 0], 0.116, brass);
  for (const s of [-1, 1]) {
    spar([0, peak - 0.24, 0], [-0.954, 0.889, s * 1.068], 0.018, rope, 4);
    spar([0, peak - 0.24, 0], [s > 0 ? 3.76 : -3.52, 1.281, 0], 0.016, tar, 4);
    // Cork floats along the gunwale.
    for (const j of [4, 5, 10, 11]) {
      const p = station(j, s, 0.921, 1.221);
      spar(p, [p[0], p[1] - 0.49, p[2]], 0.019, rope);
      for (let i = 0; i < 3; i++) {
        const y = p[1] - 0.192 - 0.117 * i;
        spar([p[0], y, p[2]], [p[0], y - 0.117, p[2]], i === 1 ? 0.118 : 0.095,
          i === 1 ? sailcloth : vermilion);
      }
    }
  }
  if (small) {
    for (const s of [-1, 1]) {
      spar([-1.881, 0.919, 0.53 * s], [1.912, 0.96, s * 0.584], 0.046, pine);
      spar([1.23, 0.96, s * 0.584], [2.071, 0.966, s * 0.584], 0.114, teal);
    }
    return mesh('harbor-dory');
  }
  // Ruled surfaces with a curved foot, a wind-filled belly and a narrow head.
  for (const s of [-1, 1]) {
    const jib = s > 0;
    const cloth = (u, v) => {
      const billow = Math.sin(Math.PI * u) * (1 - v);
      return [
        s * (0.119 + u * (0.075 + (jib ? 3.336 : 2.753) * (1 - v))),
        1.498 + (jib ? 4.376 : 4.912) * v + (jib ? 0 : 0.293 * u * (1 - v)) - 0.143 * billow,
        0.723 * billow * (0.5 + Math.sin(v * Math.PI)) + s * 0.063,
      ];
    };
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 10; col++) {
        const u = col / 10, v = row / 16;
        const border = col === 0 || row === 0 || row === 14;
        const diamond = Math.abs(col - 4.5) + Math.abs(row - 5.5) * 1.5 < 3.3;
        let dye = border ? paint : row === 1 ? brass : row % 2 ? sailcloth : 0xf2d8ac;
        if (!jib && diamond) dye = Math.abs(col - 4.5) < 1 && Math.abs(row - 5.5) < 1 ? brass : paint;
        if (jib && row > 1 && row < 4) dye = paint;
        panel(cloth(u, v), cloth(u + 0.1, v), cloth(u + 0.1, v + 1 / 16), cloth(u, v + 1 / 16), dye);
      }
    }
    if (!jib) spar([0, 1.392, 0], [-3.1, 1.71, 0], 0.059, pine);
  }
  for (let i = 0; i < 6; i++) {
    const flag = (j, side) => [-j * 0.22, peak - 0.192 + side * (0.188 - j * 0.027), 0.118 * Math.sin(j)];
    panel(flag(i, -1), flag(i + 1, -1), flag(i + 1, 1), flag(i, 1), vermilion);
  }
  return mesh('harbor-cutter');
}

export const berth = { x: 56.35, z: 36.2, yaw: -1.28 };
export function fleet(scene) {
  const ship = cutter(teal), red = cutter(vermilion);
  const boats = [
    [ship, berth.x, berth.z, berth.yaw, 1],
    [cutter(0x416683, true), 48.16, 33.267, 1.318, 0.738],
    [red, -22, 49, 0.28, 1.106],
    [ship.clone(), 41, 52, -0.54, 1.13],
    [red.clone(), 80, 48, 0.18, 1.24],
  ];
  for (const [boat, x, z, yaw, size] of boats) {
    boat.position.set(x, 0, z);
    boat.rotation.set(0, yaw, 0, 'YXZ');
    boat.scale.setScalar(size);
    scene.add(boat);
  }
  // Sample the same two wave trains as the water surface. The long hull
  // averages out short ripples, with less pitch than roll.
  const lines = [
    mooring(scene, ship, -2.56, -0.67, 53.98, 31.23),
    mooring(scene, ship, 2.61, -0.56, 53.98, 38.58),
    mooring(scene, boats[1][0], 2.61, 0.56, 50.02, 28.78),
    mooring(scene, boats[1][0], -2.56, 0.67, 50.02, 36.13),
  ];
  return (time, swell) => {
    for (const [boat, x, z, yaw] of boats) {
      const a = 0.46 * x + 0.76 * z + time * 1.45;
      const b = 0.72 * x - 0.52 * z - time * 1.15;
      const dx = 0.02898 * Math.cos(a) + 0.02808 * Math.cos(b);
      const dz = 0.04788 * Math.cos(a) - 0.02028 * Math.cos(b);
      boat.position.y = swell * (0.063 * Math.sin(a) + 0.039 * Math.sin(b));
      boat.rotation.x = -swell * (dx * Math.sin(yaw) + dz * Math.cos(yaw));
      boat.rotation.z = 0.56 * swell * (dx * Math.cos(yaw) - dz * Math.sin(yaw));
    }
    for (const tighten of lines) tighten();

  };
}

// One end of each line follows the boat's local frame, the other stays
// fixed to the post. Reuse the vertex buffer as the hull rides the swell.
function mooring(scene, boat, u, v, x, z) {
  const post = new T.Vector3(x, 1.925, z);
  const cleat = new T.Vector3(u, 1.039, v);
  const p = new T.Vector3(), start = new T.Vector3();
  const geometry = new T.CylinderGeometry(0.031, 0.031, 1, 5, 10, true);
  const { position, uv, normal } = geometry.attributes;
  const line = new T.Mesh(geometry, new T.MeshLambertMaterial({ color: rope, side: T.DoubleSide }));
  line.name = 'mooring';
  line.position.copy(post);
  line.geometry.boundingSphere = new T.Sphere(new T.Vector3(), 6);
  scene.add(line);
  const right = new T.Vector3(), up = new T.Vector3(), axis = new T.Vector3();
  const radial = new T.Vector3();
  return () => {
    boat.updateMatrix();
    start.copy(cleat).applyMatrix4(boat.matrix).sub(post);
    axis.copy(start).normalize();
    right.set(0, 1, 0).cross(axis).normalize();
    up.crossVectors(axis, right);
    for (let i = 0; i < position.count; i++) {
      const t = uv.getY(i), a = uv.getX(i) * 2 * Math.PI;
      p.copy(start).multiplyScalar(t);
      p.y -= 1.146 * t * (1 - t);
      radial.copy(right).multiplyScalar(Math.sin(a)).addScaledVector(up, Math.cos(a));
      normal.setXYZ(i, radial.x, radial.y, radial.z);
      p.addScaledVector(radial, 0.028);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    position.needsUpdate = normal.needsUpdate = true;
  };
}

export function wharf(add) {
  const edge = 1.98, step = 2.45;
  for (const s of [-1, 1]) {
    const x = 52 + edge * s;
    for (let i = 0; i < 9; i++) {
      const z = 18.98 + step * i;
      add('pole', oak, x, 0.5, z, 0.35, 3.5, 0.35);
      add('pole', tar, x, 2.224, z, 0.401, 0.087, 0.401);
      add('pole', pine, x, 2.279, z, 0.345, 0.043, 0.345);
      for (const h of [1.824, 1.894, 1.964]) add('pole', rope, x, h, z, 0.384, 0.064, 0.384);
      if (i === 3 || i === 8) {
        add('pole', oak, x, 2.734, z, 0.159, 1.078, 0.159);
        add('pole', brass, x, 3.161, z, 0.228, 0.1, 0.228);
        lantern(add, x, 3.52, z, 1.19);
      }
      if (i === 8 || (i === 5 && s < 0) || (i === 6 && s > 0)) continue;
      // Piecewise catenary with gaps for loading alongside each vessel.
      const sag = (t) => 1.914 - 1.394 * t * (1 - t);
      for (let k = 0; k < 6; k++) {
        const rise = sag((k + 1) / 6) - sag(k / 6);
        add('pole', rope, x, sag(k / 6) + rise / 2, z + step * (k + 0.5) / 6,
          0.057, Math.hypot(rise, step / 6) + 0.009, 0.057, Math.atan2(step / 6, rise));
      }
    }
    // Ladder on the water side. Rungs never narrow the walkable path.
    const z = 18.98 + (s > 0 ? 6.5 : 5.5) * step;
    for (const k of [-1, 1])
      add('pole', oak, x + s * 0.18, 0.773, z + k * 0.397, 0.103, 2.283, 0.103);
    for (let k = 0; k < 6; k++)
      add('pole', pine, x + s * 0.18, 0.134 + 0.31 * k, z, 0.091, 0.883, 0.091, quarter);
  }
}
