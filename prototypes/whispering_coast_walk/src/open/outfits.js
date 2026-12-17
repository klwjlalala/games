import * as T from './vendor/three.module.min.js';

// These shapes are only patterns. sew() bakes them into the actor's existing skin.
const bead = new T.SphereGeometry(0.5, 8, 6);
const hoop = new T.TorusGeometry(0.445, 0.055, 5, 16);
const prism = new T.OctahedronGeometry(0.5);
const wedge = new T.CylinderGeometry(0.5, 0.35, 1, 12);
const gold = 0xf6b94e, linen = 0xffe7b5, ink = 0x20304a, hide = 0x602f20;
const halfPi = Math.PI / 2;

// A rounded box with broad flat panels and a narrow bevel along each seam.
function satchel() {
  const g = new T.BoxGeometry(1, 1, 1, 4, 4, 4);
  const { position, normal } = g.attributes;
  const p = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.copy(p).sub(p.clampScalar(-0.38, 0.38)).normalize();
    p.addScaledVector(n, 0.12);
    position.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}
export const pouch = satchel();

export function outfit({ sew, head, spine, box, roll, scabbard }, id, coat, hair) {
  const cap = (shape, ...args) => sew(head, shape, ...args);
  const wear = (shape, ...args) => sew(spine, shape, ...args);
  const button = (x, y, z, size = 0.033) => wear(bead, gold, x, y, z, size, size, size);
  // Local axes along the shaft and across the head of a slung tool.
  function sling(x, y, z, a, bone = spine) {
    const c = Math.cos(a), s = Math.sin(a);
    return (shape, color, u, v, w, h, d, offset = 0, tilt = 0) =>
      sew(bone, shape, color, x + c * u - s * v, y + s * u + c * v, z + offset, w, h, d, 0, 0, a + tilt);
  }
  if (!id) {
    // Short sword secured to the side of the pack. The guard clears the bedroll.
    const sword = sling(0, 0, 0, 0.245, scabbard);
    sword(pouch, hide, 0, -0.264, 0.104, 0.528, 0.074);
    sword(box, ink, 0, -0.265, 0.072, 0.488, 0.017, 0.037);
    for (const v of [-0.51, -0.385, -0.102, -0.037])
      sword(box, gold, 0, v, 0.113, 0.03, 0.088);
    sword(prism, gold, 0, -0.542, 0.138, 0.14, 0.091);
    sword(pouch, gold, 0, 0, 0.317, 0.052, 0.088);
    sword(roll, ink, 0, 0.154, 0.066, 0.286, 0.066);
    for (let j = 0; j < 5; j++) sword(roll, 0x3b9caa, 0, 0.056 + j * 0.046, 0.071, 0.021, 0.071, 0, -0.28);
    sword(bead, gold, 0, 0.304, 0.098, 0.083, 0.098);
    sword(prism, 0x56e9dc, 0, 0, 0.092, 0.107, 0.059, 0.049);
    for (const y of [0.065, 0.214]) {
      wear(box, hide, -0.243, y, 0.447, 0.159, 0.047, 0.094);
      button(-0.194, y, 0.496);
    }
    // Leather tabs secure the blanket. Its exposed ends show the spiral of fabric.
    for (const s of [-1, 1]) {
      wear(hoop, 0xb0612f, s * 0.356, 0.467, 0.32, 0.081, 0.081, 0.081, 0, halfPi);
      wear(box, hide, s * 0.19, 0.39, 0.417, 0.047, 0.115, 0.032);
      wear(box, gold, s * 0.19, 0.41, 0.425, 0.059, 0.041, 0.028);
    }
    return;
  }

  if (id === 'lina') {
    // Wicker pannier with a rolled rim and sprigs of blue sea lavender.
    wear(wedge, 0xbf7137, 0, 0.089, 0.291, 0.537, 0.355, 0.373);
    wear(bead, 0x234638, 0, 0.258, 0.294, 0.486, 0.066, 0.312);
    for (let i = 0; i < 5; i++)
      wear(hoop, i === 4 ? linen : 0xf4b95d, 0, -0.059 + 0.08 * i, 0.291,
        0.419 + 0.037 * i, 0.299 + 0.029 * i, 0.33, halfPi);
    for (let j = -3; j <= 3; j++) {
      const x = j * 0.07;
      wear(bead, j % 2 ? 0x438857 : 0x81ba54, x, 0.328, 0.32, 0.097, 0.215, 0.079, 0.33, 0, -j * 0.27);
      wear(bead, j % 2 ? 0x595cc9 : 0x6ccdf5, x, 0.416 - 0.012 * Math.abs(j), 0.385, 0.087, 0.122, 0.082, 0, 0, -j * 0.24);
    }
    cap(hoop, 0xd69138, 0, 0.477, 0, 1.012, 0.956, 0.265, halfPi);
    for (const s of [-1, 1]) {
      cap(bead, 0x78c9ff, 0.231 + s * 0.075, 0.533, -0.234 + s * 0.071, 0.096, 0.083, 0.092);
      wear(box, hide, s * 0.181, 0.312, 0.157, 0.046, 0.203, 0.042, -0.52);
    }
  }

  if (id === 'nia') {
    // A crooked ash staff and two ribbon-bound plaits.
    const staff = sling(0.331, 0.387, 0.281, -0.468);
    staff(roll, 0x915024, 0, -0.276, 0.052, 1.35, 0.052);
    staff(roll, hide, 0, 0.251, 0.066, 0.14, 0.066);
    for (const y of [0.187, 0.31]) staff(roll, gold, 0, y, 0.076, 0.031, 0.076);
    for (let i = 0; i < 9; i++) {
      const a = (i + 0.5) * Math.PI / 8;
      staff(roll, 0xb97333, 0.093 * (1 - Math.cos(a)), 0.396 + 0.093 * Math.sin(a),
        0.052, 0.047, 0.052, 0, -a);
    }
    staff(bead, gold, 0.176, 0.357, 0.073, 0.081, 0.073);
    cap(hoop, 0xb24724, 0, 0.44, 0.02, 0.609, 0.61, 0.58, halfPi);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        cap(bead, hair, s * (0.26 + 0.022 * (i % 2)), 0.145 - i * 0.063, -0.105 - i * 0.033,
          0.134 - 0.009 * i, 0.126, 0.117, 0, 0, s * (i % 2 ? 0.5 : -0.5));
      cap(bead, 0xc94b21, s * 0.262, -0.148, -0.26, 0.123, 0.047, 0.102);
      cap(bead, hair, s * 0.272, -0.205, -0.277, 0.092, 0.112, 0.098);
      cap(bead, linen, s * 0.226, 0.464, -0.159, 0.137, 0.111, 0.123);
    }
    wear(bead, gold, 0, 0.296, -0.235, 0.112, 0.126, 0.117);
    wear(roll, 0xca7b1b, 0, 0.253, -0.235, 0.137, 0.033, 0.13);
  }

  if (id === 'mara') {
    // Linen edging, waist ties and the inn's key ring.
    for (let j = -3; j <= 3; j++)
      wear(bead, linen, j * 0.056, -0.232, -0.245 + j * j * 0.007, 0.076, 0.057, 0.05);
    for (const s of [-1, 1]) {
      wear(bead, linen, s * 0.084, 0.008, 0.238, 0.213, 0.128, 0.072, 0, 0, s * 0.33);
      wear(box, linen, s * 0.063, -0.105, 0.253, 0.07, 0.239, 0.026, 0, 0, s * 0.409);
      cap(bead, 0xd34f39, s * 0.118, 0.442, 0.409, 0.247, 0.136, 0.126, 0, 0, s * 0.47);
    }
    wear(hoop, gold, -0.165, -0.003, -0.277, 0.137, 0.137, 0.137);
    for (const i of [-1, 0, 1]) {
      const key = sling(-0.166 + i * 0.04, -0.065, -0.296, i * 0.36);
      key(hoop, gold, 0, 0, 0.057, 0.057, 0.066);
      key(box, gold, 0, -0.059, 0.017, 0.091, 0.015);
      key(box, gold, 0.014, -0.097, 0.035, 0.021, 0.017);
    }
  }

  if (id === 'horn') {
    // A strapped order book with ivory page block, brass corners and a quill.
    const book = sling(0.021, 0.12, 0.26, -0.208);
    book(pouch, 0x224948, 0, 0, 0.426, 0.484, 0.142);
    book(box, linen, -0.009, 0, 0.41, 0.44, 0.081);
    book(box, 0xae4b26, 0.002, 0, 0.445, 0.074, 0.159);
    for (const x of [-1, 1]) for (const y of [-1, 1])
      book(box, gold, x * 0.177, y * 0.209, 0.067, 0.053, 0.029, 0.063);
    book(prism, gold, 0, 0, 0.124, 0.133, 0.044, 0.091);
    const quill = sling(0.122, 0.13, -0.269, -0.49);
    quill(roll, gold, 0, 0, 0.017, 0.161, 0.017);
    quill(bead, linen, 0, 0.087, 0.064, 0.162, 0.038);
    for (const s of [-1, 1]) wear(box, hide, s * 0.167, 0.334, 0.154, 0.04, 0.22, 0.056, -0.49);
  }

  if (id === 'garrick') {
    const hammer = sling(-0.227, 0.31, 0.287, 0.686);
    hammer(roll, 0xa3592b, 0, -0.372, 0.079, 0.963, 0.079);
    hammer(roll, hide, 0, -0.701, 0.09, 0.257, 0.09);
    hammer(roll, gold, 0, -0.818, 0.099, 0.039, 0.099);
    hammer(pouch, 0x374058, 0, 0, 0.472, 0.204, 0.203);
    hammer(box, 0xa06538, 0, 0, 0.113, 0.216, 0.213);
    for (const s of [-1, 1]) {
      hammer(pouch, 0x909fb2, s * 0.204, 0, 0.081, 0.229, 0.232);
      cap(roll, hide, s * 0.09, 0.439, -0.245, 0.176, 0.091, 0.176, halfPi);
      cap(hoop, 0xe68b3e, s * 0.09, 0.439, -0.293, 0.169, 0.169, 0.162);
      cap(bead, 0x235767, s * 0.09, 0.439, -0.291, 0.134, 0.133, 0.037);
      cap(bead, 0x8bd8cd, s * 0.09 + 0.027, 0.468, -0.31, 0.044, 0.023, 0.01, 0, 0, -0.53);
    }
  }

  if (id === 'finn') {
    for (let i = 0; i < 3; i++)
      wear(roll, linen, 0, 0.109 + i * 0.082, 0, 0.481 - i * 0.019, 0.041, 0.391 - i * 0.015);
    for (let i = 0; i < 4; i++)
      wear(hoop, i % 2 ? 0xe09a4a : 0xf9d186, -0.054, 0.117, 0.226 + i * 0.026, 0.326, 0.442, 0.328, 0, 0, 0.24);
    wear(box, hide, -0.095, 0.328, 0.235, 0.067, 0.121, 0.182);
    wear(bead, 0xdb4928, 0.139, 0.069, 0.253, 0.126, 0.229, 0.118);
    wear(roll, linen, 0.139, 0.058, 0.253, 0.131, 0.05, 0.125);
    for (const s of [-1, 1]) wear(bead, gold, s * 0.045, 0.276, -0.214, 0.061, 0.171, 0.044, 0, 0, s * 0.4);
  }

  if (id === 'barton') {
    cap(wedge, ink, 0, 0.529, 0, 0.793, 0.131, 0.733);
    cap(bead, 0x304574, 0, 0.599, 0, 0.799, 0.139, 0.728);
    cap(roll, gold, 0, 0.473, 0, 0.677, 0.024, 0.657);
    cap(hoop, gold, 0, 0.543, -0.357, 0.123, 0.123, 0.14);
    cap(prism, linen, 0, 0.545, -0.367, 0.073, 0.115, 0.042);
    wear(wedge, coat, 0, -0.119, 0, 0.65, 0.303, 0.505, Math.PI);
    wear(roll, ink, 0, -0.258, 0, 0.655, 0.042, 0.507);
    wear(roll, gold, 0, -0.24, 0, 0.649, 0.012, 0.507);
    const scope = sling(0.007, 0.126, 0.244, -0.968);
    scope(roll, hide, 0, 0, 0.129, 0.591, 0.129);
    for (const v of [-0.28, -0.17, 0.139, 0.273])
      scope(roll, gold, 0, v, 0.146, 0.047, 0.146);
    scope(roll, 0x58beca, 0, 0.3, 0.113, 0.02, 0.113);
    for (const s of [-1, 1]) {
      wear(bead, gold, s * 0.284, 0.403, 0, 0.241, 0.093, 0.24);
      for (let i = 0; i < 3; i++) button(s * (0.086 + 0.028 * i), 0.097 + i * 0.086, -0.219);
    }
  }

  if (id === 'orin') {
    cap(roll, coat, 0, 0.445, 0, 0.675, 0.103, 0.669);
    cap(bead, linen, -0.066, 0.553, 0.02, 0.76, 0.315, 0.718, 0, 0, 0.13);
    for (let j = -2; j <= 2; j++)
      cap(bead, 0xfff0ce, j * 0.124 - 0.038, 0.558, -0.193 + j * j * 0.034, 0.25, 0.249, 0.26);
    wear(bead, 0xdeaf6c, 0, 0.102, 0.294, 0.476, 0.497, 0.353);
    wear(wedge, linen, 0, 0.365, 0.294, 0.257, 0.111, 0.21);
    wear(roll, hide, 0, 0.313, 0.295, 0.232, 0.041, 0.186);
    for (const s of [-1, 1]) {
      wear(box, hide, s * 0.162, 0.283, 0.154, 0.046, 0.329, 0.061, -0.67);
      for (let j = 0; j < 3; j++)
        wear(bead, 0x9f5523, s * 0.042, 0.052 + j * 0.061, 0.464 - j * 0.002, 0.042, 0.089, 0.021, 0, 0, -s * 0.63);
    }
  }
}
