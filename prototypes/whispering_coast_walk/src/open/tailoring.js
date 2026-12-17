import * as T from './vendor/three.module.min.js';

// Shared bind-pose surfaces. Coordinates are normalized about the centre of each piece.
function sculpt(geometry, shape) {
  const { position } = geometry.attributes;
  const rgb = [];
  for (let i = 0; i < position.count; i++) {
    const [x, y, z, r = 1, g = r, b = r] = shape(position.getX(i), position.getY(i), position.getZ(i));
    position.setXYZ(i, x, y, z);
    rgb.push(r, g, b);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const face = sculpt(new T.SphereGeometry(0.5, 28, 20), (x, y, z) => {
  const blush = Math.exp(-((Math.abs(x) - 0.285) ** 2 * 116 + (y + 0.13) ** 2 * 175)) * Math.max(0, -z * 2);
  const shade = 1 - 0.26 * Math.max(0, y * 3 - 0.35);
  return [
    x * (1 + Math.min(0, y + 0.16) * 0.54),
    y,
    z * (1 + Math.max(0, -y) * 0.21),
    shade,
    shade * (1 - 0.39 * blush),
    shade * (1 - 0.34 * blush),
  ];
});

// A tapered, swept surface instead of a chain of overlapping spheres.
const lock = sculpt(new T.SphereGeometry(0.5, 10, 10), (x, y, z) => {
  const t = 0.5 - y,
    sweep = t * t,
    width = 1.14 - 0.87 * sweep;
  const highlight = 0.66 + 0.52 * Math.exp(-((t - 0.38) ** 2) * 38) + 0.11 * Math.cos(x * 13);
  return [x * width + 0.27 * sweep, y, z * width + 0.24 * sweep, highlight];
});
const smooth = new T.SphereGeometry(0.5, 14, 10),
  detail = new T.SphereGeometry(0.5, 8, 6);
const ring = new T.TorusGeometry(0.45, 0.05, 6, 24);
const disc = new T.CylinderGeometry(0.5, 0.5, 1, 20);
const gold = 0xf6bd61;
const ink = 0x2d1a21;
const tones = { finn: 0xda925c, garrick: 0xda9164, barton: 0xe7a77a, orin: 0xf1bf8d, horn: 0xeab07a };
export const complexion = (id) => tones[id] ?? 0xffc194;
const eyes = { mara: 0x793728, lina: 0x197765, nia: 0x98511f, barton: 0x477592, finn: 0x2b7273 };
const shade = (c, k) => new T.Color(c).multiplyScalar(k);

export function portrait({ sew, head, eyelids }, id, hair, coat) {
  const skin = complexion(id);
  const glasses = id === 'horn' || id === 'orin';
  const elder = id === 'barton' || id === 'orin';
  const strong = id === 'garrick' || id === 'horn';
  const width = strong ? 0.578 : elder ? 0.53 : 0.556;
  const oval = (c, ...args) => sew(head, args[3] < 0.09 ? detail : smooth, c, ...args);
  const strand = (c, ...args) => sew(head, lock, c, ...args);
  sew(head, face, skin, 0, 0.204, -0.022, width, 0.565, 0.501);
  oval(hair, 0, 0.325, 0.057, 0.604, 0.54, 0.555);
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.295,
      u = Math.sin(a),
      v = Math.cos(a);
    const length = strong ? 0.32 : 0.395 + 0.061 * Math.sin(i * 2.4);
    strand(
      shade(hair, 1 + 0.22 * Math.sin(i * 8.3)),
      u * 0.24,
      0.266 + 0.027 * Math.cos(i * 4),
      v * 0.222 + 0.036,
      0.199,
      length,
      0.167,
      -0.11,
      a,
      0.084 + 0.09 * u,
    );
  }
  const fringe = id === 'mara' || id === 'lina' ? 0.6 : id === 'garrick' || elder ? 0.17 : 0.37;
  for (let i = -3; i <= 3; i++) {
    const side = Math.abs(i) / 3;
    const x = i * 0.069;
    const lifted = id === 'garrick' || elder || id === 'horn';
    strand(
      shade(hair, 1.06 + 0.17 * Math.cos(i * 5)),
      x,
      0.416 - 0.05 * side + (lifted ? 0.035 : 0),
      -0.184 + 0.109 * side * side,
      0.158,
      (lifted ? 0.201 : 0.292) + 0.053 * Math.sin(i * 4) + 0.04 * side,
      0.163,
      0.14,
      Math.PI - i * 0.203,
      fringe * (i < 0 ? -1 : 1) + 0.12 * i,
    );
  }
  for (const s of [-1, 1]) {
    oval(skin, s * width * 0.485, 0.169, 0.004, 0.094, 0.137, 0.079);
    oval(0xda8368, s * width * 0.498, 0.17, -0.029, 0.051, 0.071, 0.027);
    strand(hair, s * 0.254, 0.255, -0.103, 0.093, 0.264, 0.104, 0.22, -s * 0.8, 0.14 * s);
    const x = s * 0.108;
    const wide = strong ? 0.094 : 0.102,
      h = elder ? 0.069 : strong ? 0.075 : 0.095;
    const eye = (c, dx, dy, z, w, h, d) =>
      sew(head, w < 0.03 ? detail : smooth, c, x + dx, 0.185 + dy, z, w, h, d, 0, -s * 0.33);
    // Only the eye layers fold down. Brows and spectacle rims remain rigid.
    eyelids(true);
    eye(ink, 0, 0.005, -0.245, wide + 0.016, h + 0.017, 0.028);
    eye(0xfff3de, 0, 0, -0.251, wide, h, 0.027);
    eye(0x241827, -s * 0.003, 0.002, -0.259, wide * 0.78, h * 0.97, 0.028);
    eye(eyes[id] ?? 0x92512b, -s * 0.003, -0.004, -0.265, wide * 0.65, h * 0.81, 0.022);
    eye(0x221723, -s * 0.004, 0.009, -0.272, wide * 0.49, h * 0.61, 0.017);
    eye(0xfff9ec, 0.011, 0.023, -0.282, 0.025, 0.025, 0.014);
    eye(0xffdb94, -0.01, -0.019, -0.278, 0.011, 0.011, 0.009);
    eyelids(false);
    oval(
      hair,
      x,
      glasses ? 0.285 : 0.264,
      -0.245,
      0.11,
      strong ? 0.03 : 0.019,
      0.02,
      0,
      -s * 0.37,
      s * (strong ? 0.21 : -0.1),
    );
    if (glasses) {
      sew(head, disc, 0x734421, s * 0.234, 0.192, -0.137, 0.014, 0.284, 0.015, Math.PI / 2, 0, -s * 0.3);
      sew(head, ring, 0x593222, x, 0.186, -0.292, 0.184, 0.173, 0.175, 0, -s * 0.15);
      oval(gold, x + s * 0.087, 0.192, -0.275, 0.021, 0.032, 0.029);
    }
  }
  if (glasses) oval(0x503322, 0, 0.196, -0.298, 0.062, 0.018, 0.021);
  oval(skin, 0, 0.145, -0.272, strong ? 0.059 : 0.039, 0.041, strong ? 0.058 : 0.037);
  const smile = strong ? 0.006 : 0.014;
  for (let j = -4; j <= 4; j++) {
    const u = j / 4;
    oval(0x883e32, 0.047 * u, 0.088 + smile * u * u, -0.264 + 0.005 * u * u, 0.019, 0.009, 0.009, 0, 0, u * 0.47);
  }
  if (id === 'lina' || id === 'nia') {
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3;
      oval(0xfff2d4, 0.229 + 0.056 * Math.cos(a), 0.548 + 0.05 * Math.sin(a), -0.231, 0.069, 0.067, 0.044);
    }
    oval(gold, 0.229, 0.548, -0.258, 0.052, 0.054, 0.037);
  }
  if (!id) {
    strand(shade(hair, 1.3), 0.032, 0.56, 0.005, 0.125, 0.223, 0.125, 0.33, 0, -0.89);
    strand(hair, -0.062, 0.562, 0.012, 0.092, 0.167, 0.111, 0.31, 0, 0.66);
    oval(coat, -0.281, 0.12, -0.039, 0.04, 0.065, 0.036);
  }
}

const clasp = new T.OctahedronGeometry(0.5);
export function trim({ sew, spine, box, oval }, id, coat, accent) {
  const stitch = (color, ...args) => sew(spine, box, color, ...args);
  const medal = (color, ...args) => sew(spine, disc, color, ...args);
  const leather = 0x643723;
  const cream = 0xffe9bf;
  const apron = ['lina', 'horn', 'garrick', 'mara'].includes(id);
  for (const s of [-1, 1]) {
    oval(spine, shade(coat, 0.71), s * 0.128, 0.399, -0.183, 0.396, 0.144, 0.175, 0, 0, s * 0.4);
    oval(spine, coat, s * 0.145, 0.441, -0.164, 0.414, 0.128, 0.194, 0, -s * 0.19, s * 0.28);
    if (apron) {
      stitch(leather, s * 0.119, 0.289, -0.216, 0.042, 0.228, 0.043, 0, 0, -s * 0.28);
      medal(gold, s * 0.096, 0.211, -0.247, 0.028, 0.019, 0.028, Math.PI / 2);
      stitch(0xa95929, s * 0.116, 0.04, -0.289, 0.017, 0.122, 0.014);
      stitch(cream, s * 0.082, 0.08, -0.291, 0.047, 0.009, 0.012);
    }
  }
  medal(leather, 0, 0.376, -0.271, 0.123, 0.034, 0.123, Math.PI / 2);
  medal(gold, 0, 0.376, -0.291, 0.105, 0.024, 0.105, Math.PI / 2);
  sew(spine, clasp, id ? accent : 0x34d9dc, 0, 0.376, -0.309, 0.067, 0.08, 0.037);
  if (!apron) {
    stitch(id ? accent : 0x558298, 0, 0.201, -0.188, 0.037, 0.315, 0.033, -0.14);
    for (let i = 0; i < 3; i++) oval(spine, gold, 0.037, 0.129 + 0.082 * i, -0.196, 0.022, 0.022, 0.022);
  }
  if (!id) {
    stitch(leather, 0, 0.222, -0.213, 0.067, 0.513, 0.031, -0.052, 0, -0.99);
    stitch(gold, 0.064, 0.259, -0.238, 0.087, 0.068, 0.023, 0, 0, -0.99);
    stitch(leather, 0.064, 0.259, -0.252, 0.049, 0.044, 0.018, 0, 0, -0.99);
    stitch(leather, 0.236, -0.01, -0.106, 0.154, 0.18, 0.158, 0, -0.49);
    stitch(0xa8582b, 0.236, 0.032, -0.132, 0.173, 0.104, 0.167, 0, -0.49);
    oval(spine, gold, 0.199, 0.019, -0.21, 0.039, 0.037, 0.023);
    // Raised compass on the back flap.
    medal(0x563020, 0, 0.286, 0.484, 0.144, 0.02, 0.144, Math.PI / 2);
    sew(spine, ring, gold, 0, 0.286, 0.499, 0.143, 0.143, 0.143);
    for (const angle of [0, Math.PI / 2])
      sew(spine, clasp, cream, 0, 0.286, 0.508, 0.033, 0.116, 0.021, 0, 0, angle);
    oval(spine, 0x2fb7cc, 0, 0.286, 0.524, 0.038, 0.038, 0.023);
  }
}
