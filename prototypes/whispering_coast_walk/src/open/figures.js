import * as T from './vendor/three.module.min.js';

const ball = new T.SphereGeometry(0.5, 12, 9);
const cube = new T.BoxGeometry();
const cone = new T.CylinderGeometry(0.34, 0.5, 1, 12);
const mats = new Map();
function part(parent, geo, color, x, y, z, w, h, d) {
  if (!mats.has(color)) mats.set(color, new T.MeshLambertMaterial({ color }));
  const obj = new T.Mesh(geo, mats.get(color));
  obj.castShadow = true;
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  parent.add(obj);
  return obj;
}
const gold = 0xffc65e;
const bell = new T.LatheGeometry(
  [
    new T.Vector2(0.48, -0.34),
    new T.Vector2(0.32, -0.16),
    new T.Vector2(0.32, 0.09),
    new T.Vector2(0.2, 0.39),
    new T.Vector2(0, 0.52),
  ],
  10,
);
const jewel = new T.OctahedronGeometry(0.085);
const glow = new T.MeshLambertMaterial({ color: 0x57daf1, emissive: 0x145c87, side: T.DoubleSide });

export function pickup(node) {
  const group = new T.Group();
  const flower = node.resourceId === 'windflower_patch' || node.resourceId === 'greenhouse_herbs',
    wheat = node.id.startsWith('hill');
  if (flower || wheat) {
    for (let i = 0; i < 8; i++) {
      const x = 0.34 * Math.sin(i * 2.4),
        z = 0.29 * Math.cos(i * 2.4),
        h = 0.43 + 0.12 * (i % 4);
      part(group, cone, 0x45843c, x, h / 2, z, 0.036, h, 0.034);
      if (flower) {
        const side = i % 2 ? 1 : -1;
        part(group, ball, 0x74b43a, x + 0.083 * side, h * 0.41, z, 0.104, 0.37, 0.108).rotation.z = -side * 0.67;
        const bloom = part(group, bell, 0x36caff, x - 0.067 * side, h, z, 0.207, 0.254, 0.206);
        bloom.material = glow;
        bloom.rotation.z = -0.55 * side;
        part(group, ball, 0xffef96, x - 0.133 * side, h - 0.092, z, 0.067, 0.087, 0.068);
      } else part(group, ball, gold, x, h, z, 0.17, 0.29, 0.18);
    }
  } else if (node.resourceId === 'pasture_wool' || node.resourceId === 'fish_trap') {
    const wool = node.resourceId === 'pasture_wool';
    part(group, cone, 0x945434, 0, 0.25, 0, 0.86, 0.5, 0.86).rotation.z = Math.PI;
    for (let i = 0; i < 5; i++) {
      const width = 0.65 + i * 0.06;
      part(group, cone, i % 2 ? 0xa96335 : 0xd6974f, 0, 0.09 + i * 0.1, 0, width, 0.08, width);
    }
    if (wool) {
      for (let i = 0; i < 7; i++) {
        const a = i * Math.PI / 3;
        part(group, ball, i % 2 ? 0xfff5db : 0xf3e5ce,
          i ? Math.cos(a) * 0.26 : 0, i ? 0.56 : 0.69, i ? Math.sin(a) * 0.26 : 0, 0.37, 0.34, 0.4);
      }
    } else {
      for (const side of [-1, 1]) {
        part(group, ball, 0x83b6c4, 0, 0.54, 0.13 * side, 0.67, 0.21, 0.2);
        part(group, cone, 0x518694, 0.34 * side, 0.58, 0.13 * side, 0.2, 0.17, 0.1).rotation.z = side * 1.3;
        part(group, ball, 0x263545, -0.19 * side, 0.62, 0.13 * side, 0.045, 0.045, 0.045);
      }
    }
  } else {
    part(group, cube, 0x9d5d31, 0, 0.32, 0, 1, 0.64, 0.8);
    for (const s of [-1, 1]) part(group, cube, 0xe9ae60, 0, 0.32, s * 0.385, 1.1, 0.17, 0.12);
  }
  const glint = part(group, jewel, 0xfff892, 0, 1.13, 0, 1, 1.75, 1);
  glint.material = new T.MeshBasicMaterial({ color: 0xfffb9b });
  return group;
}
