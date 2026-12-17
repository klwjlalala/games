import * as T from './vendor/three.module.min.js';
import { batch, shade, glowSprite } from './interior-kit.js';

const pi = Math.PI,
  walnut = 0x482720,
  oak = 0x97512d,
  pine = 0xc18140,
  iron = 0x454453,
  brass = 0xe6aa50,
  steel = 0x8996a2,
  cream = 0xffe4ae,
  teal = 0x226766;
const sides = [-1, 1];

function bench(k, x, w, y = 1.1, z = -2.66, paint = oak, closed = true) {
  for (const side of sides)
    for (const end of sides) {
      k.wood(walnut, x + side * (w / 2 - 0.15), y * 0.5, z + 0.59 * end, 0.19, y, 0.19);
      k.bar(iron, x + side * (w / 2 - 0.15), 0.14, z + 0.59 * end, 0.21, 0.12, 0.21);
    }
  if (closed) {
    k.wood(walnut, x, y * 0.5, z, w - 0.1, y - 0.13, 1.22);
    for (let i = 0; i < 9; i++)
      k.wood(
        i % 2 ? paint : paint + 0x070503,
        x + ((i - 4) * (w - 0.4)) / 9,
        y * 0.52,
        z + 0.622,
        (w - 0.4) / 9 - 0.014,
        y - 0.23,
        0.1,
      );
  }
  k.wood(oak, x, 0.21, z, w - 0.14, 0.13, 1.35);
  for (const height of [0.24, y - 0.15]) k.wood(walnut, x, height, z + 0.67, w, 0.125, 0.1);
  for (let i = -2; i <= 2; i++)
    k.wood(i % 2 ? pine : 0xb87740, x, y - 0.083, z + i * 0.32, w + 0.18, 0.163, 0.317);
  k.bar(brass, x, y - 0.11, z + 0.804, w + 0.1, 0.032, 0.025);
}
function keg(k, x, z, s = 1, y = 0) {
  k.put('barrel', oak, x, y, z, 0.92 * s, 1.15 * s, 0.92 * s);
  for (const [h, r] of [
    [0.1, 0.84],
    [0.37, 0.914],
    [0.82, 0.91],
    [1.04, 0.842],
  ])
    k.rod(iron, x, y + h * s, z, r * s, 0.067 * s, r * s);
  k.rod(pine, x, y + 1.16 * s, z, 0.78 * s, 0.034 * s, 0.78 * s);
}
function bottle(k, x, y, z, c, s = 1) {
  k.put('bottle', c, x, y, z, 0.25 * s, 0.54 * s, 0.25 * s);
  k.rod(cream, x, y + 0.21 * s, z, 0.25 * s, 0.13 * s, 0.25 * s);
  k.rod(0xa66d3d, x, y + 0.56 * s, z, 0.096 * s, 0.07 * s, 0.096 * s);
  k.ball(brass, x, y + 0.2 * s, z + 0.128 * s, 0.065 * s, 0.068 * s, 0.016 * s);
}
function candle(k, scene, x, y, z, s = 1) {
  k.rod(brass, x, y + 0.036, z, 0.23, 0.072, 0.23);
  k.rod(cream, x, y + 0.19 * s, z, 0.123, 0.34 * s, 0.123);
  k.glow('ball', 0xffe977, x, y + 0.456 * s, z, 0.078, 0.18, 0.085);
  glowSprite(scene, x, y + 0.45 * s, z, 0.84, 0xffab49, 0.64);
}
function books(k, x, y, z, n) {
  const colors = [teal, 0x972d2c, 0xe0ab58, 0x4d415e, 0x80432e];
  for (let i = 0; i < n; i++) {
    const h = 0.41 + 0.17 * (i % 3);
    k.box(colors[i % 5], x + i * 0.144, y + h / 2, z, 0.139, h, 0.36);
    for (const f of [0.11, 0.8]) k.bar(brass, x + i * 0.144, y + h * f, z + 0.185, 0.138, 0.02, 0.018);
  }
}
function wheel(k, x, y, z, r, teeth = 0) {
  const n = teeth || 36;
  for (let j = 0; j < n; j++) {
    const a = (j * 2 * pi) / n,
      u = Math.cos(a) * r,
      v = Math.sin(a) * r;
    k.wood(j % 3 ? oak : 0x854329, x + u * 0.9, y + v * 0.9, z, 0.194 * r, (6 * r) / n, 0.22 * r, 0, 0, a);
    if (teeth) k.wood(pine, x + u * 1.035, y + v * 1.035, z, 0.132 * r, (2.48 * r) / n, 0.2 * r, 0, 0, a);
    if (j % (n / 12) === 0) {
      k.wood(pine, x + u * 0.47, y + v * 0.47, z, 0.814 * r, 0.083 * r, 0.124 * r, 0, 0, a);
      k.bar(iron, x + u * 0.895, y + v * 0.895, z + 0.119 * r, 0.102 * r, 0.118 * r, 0.033 * r, 0, 0, a);
      k.ball(brass, x + u * 0.895, y + v * 0.895, z + 0.145 * r, 0.059 * r);
    }
  }
  k.rod(iron, x, y, z, 0.42 * r, 0.39 * r, 0.42 * r, pi / 2);
  k.rod(brass, x, y, z + 0.23 * r, 0.28 * r, 0.15 * r, 0.28 * r, pi / 2);
  k.rod(walnut, x, y, z + 0.31 * r, 0.152 * r, 0.07 * r, 0.152 * r, pi / 2);
}
function inn({ k, stock, scene, decor }) {
  bench(k, -3.97, 3.25, 1.16, -2.58, teal);
  // Reception with a rack of room keys, books and dinner plates.
  k.wood(walnut, -3.93, 2.37, -4.27, 3.23, 3.29, 0.21);
  for (const y of [1.07, 2.03, 3.17, 3.99]) k.wood(pine, -3.94, y, -4.02, 3.28, 0.126, 0.58);
  for (const x of [-5.44, -2.4]) k.wood(beamColor, x, 2.52, -3.97, 0.155, 3.11, 0.51);
  books(k, -5.2, 3.24, -4, 9);
  for (let j = 0; j < 4; j++) bottle(k, -3.69 + j * 0.292, 3.24, -4, j % 2 ? teal : 0x8b3530, 0.92);
  for (let j = 0; j < 7; j++) {
    const x = -5.11 + j * 0.39;
    k.bar(brass, x, 2.82, -4, 0.07, 0.08, 0.32);
    if (j === 2 || j === 5) continue;
    k.rim(brass, x, 2.74, -3.89, 0.17);
    k.bar(brass, x, 2.53, -3.89, 0.048, 0.274, 0.045);
    k.bar(brass, x + 0.035, 2.42, -3.89, 0.12, 0.068, 0.046);
  }
  for (let j = 0; j < 5; j++)
    bottle(k, -5.22 + j * 0.31, 1.17, -3.01, [teal, 0x78352a, 0xd4792a][j % 3], 0.86 + (j % 3) * 0.12);
  k.rod(walnut, -2.89, 1.21, -2.16, 0.44, 0.095, 0.44);
  k.ball(brass, -2.89, 1.3, -2.16, 0.365, 0.284, 0.365);
  k.rod(brass, -2.89, 1.48, -2.16, 0.083, 0.115, 0.083);
  k.box(0xb43e2e, -4.04, 0.755, -1.818, 1.18, 0.846, 0.075);
  for (const side of sides) k.bar(brass, -4.04 + side * 0.52, 0.753, -1.764, 0.052, 0.841, 0.043);
  k.bar(brass, -4.04, 0.75, -1.751, 0.39, 0.39, 0.05, 0, 0, pi / 4);
  k.bar(cream, -4.04, 0.75, -1.72, 0.19, 0.19, 0.05, 0, 0, pi / 4);
  for (let j = -1; j <= 1; j++) {
    const x = -4.23 + j * 0.54;
    stock.rod(cream, x, 1.2, -2.22, 0.53, 0.071, 0.53);
    stock.ball(0xe58e34, x, 1.3, -2.22, 0.41, 0.197, 0.33);
    for (const side of sides) stock.box(cream, x + 0.08 * side, 1.392, -2.22, 0.029, 0.022, 0.176, 0, 0.5);
  }
  // Writing lectern beneath a ship's helm.
  bench(k, 0, 2.15, 0.99, -2.47, oak, false);
  for (const side of sides) {
    k.box(0x842526, side * 0.336, 1.11, -2.36, 0.73, 0.095, 0.895, 0.21, 0, -side * 0.131);
    k.box(0xe3c594, side * 0.32, 1.185, -2.36, 0.64, 0.083, 0.853, 0.21, 0, -side * 0.131);
    for (let j = 0; j < 6; j++)
      k.box(
        0x754735,
        side * 0.32,
        1.291 - j * 0.0234,
        -2.64 + j * 0.11,
        j === 5 ? 0.295 : 0.48,
        0.009,
        0.022,
        0.21,
        0,
        -side * 0.131,
      );
    candle(k, scene, side * 0.87, 1.01, -2.9, 1.33);
  }
  k.rod(iron, 0.85, 1.083, -2.008, 0.159, 0.17, 0.159);
  k.span(cream, [0.85, 1.15, -2], [1.14, 1.76, -2.12], 0.039);
  k.leaf(0x3a9a97, 1.052, 1.535, -2.06, 0.2, 0.59, 0.21, 0, 0, -0.48);
  wheel(k, 0, 3.28, -4.05, 0.82);
  for (let j = 0; j < 8; j++) {
    const a = (j * pi) / 4;
    k.wood(oak, Math.cos(a) * 0.894, 3.28 + Math.sin(a) * 0.894, -4.05, 0.286, 0.061, 0.079, 0, 0, a);
  }
  // Canopy, folded curtains and foot chest.
  decor.place('bed_double_A', 3.97, 0.021, -3.35, 0, 0.86, 1.16, 0.94);
  for (const s of sides)
    for (const z of [-4.35, -1.89]) {
      const x = 3.97 + s * 1.41;
      k.rod(walnut, x, 1.69, z, 0.122, 3.38, 0.122);
      k.ball(brass, x, 3.47, z, 0.212);
      for (let j = 0; j < 5; j++) {
        const off = (j - 2) * 0.094;
        k.box(
          j % 2 ? 0x953341 : 0xb64741,
          x + off * 0.58,
          1.103,
          z + 0.096,
          0.083,
          1.536,
          0.13,
          0,
          0,
          -off * 0.38,
        );
        k.box(j % 2 ? 0xa33638 : 0xcd5345, x + off, 2.51, z + 0.092, 0.108, 1.53, 0.153, 0, 0, -off * 0.75);
      }
      k.bar(brass, x, 1.806, z + 0.098, 0.42, 0.094, 0.168);
    }
  k.wood(walnut, 3.97, 3.27, -3.13, 3.05, 0.155, 2.65);
  for (let j = 0; j < 9; j++) {
    const x = 2.64 + j * 0.333;
    k.box(0xa13230, x, 3.13, -1.78, 0.343, 0.362, 0.14);
    k.ball(0xa13230, x, 2.95, -1.78, 0.343, 0.24, 0.131);
    k.ball(brass, x, 2.821, -1.774, 0.055, 0.104, 0.057);
  }
  k.wood(beamColor, 3.97, 2.06, -4.52, 2.86, 2.38, 0.13);
  k.bar(brass, 3.97, 2.32, -4.43, 0.67, 0.67, 0.066, 0, 0, pi / 4);
  k.bar(teal, 3.97, 2.32, -4.39, 0.52, 0.52, 0.071, 0, 0, pi / 4);
  decor.place('chair_stool_wood', -1.72, 0, -2.52, 0, 1.26);
  decor.place('candle_triple', -1.72, 0.71, -2.52, 0, 0.6);
  keg(k, 1.71, -2.95, 0.86);
}
const beamColor = 0x703922;
function forge({ k, stock, scene, decor, animations }) {
  const x = -3.86;
  k.box(0x422c2d, x, 2.71, -3.65, 2.15, 5.56, 1.64);
  k.box(0x29191e, x, 1.37, -3.06, 2.9, 2.78, 0.41);
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 5; i++)
      k.box(
        [0x744239, 0x904937, 0x824139][(i + j) % 3],
        x + (i - 2) * 0.656,
        j * 0.207 + 0.103,
        -2.69,
        0.644,
        0.202,
        1.83,
      );
  for (const s of sides)
    for (let j = 0; j < 4; j++)
      k.box(j % 2 ? 0x82544a : 0x96624f, x + s * 1.401, 0.986 + 0.311 * j, -2.72, 0.555, 0.304, 1.424);
  for (let j = 0; j < 15; j++) {
    const a = ((j + 0.5) * pi) / 15;
    k.box(
      j === 7 ? 0xd39d71 : j % 2 ? 0x9a6151 : 0x874c42,
      x + Math.cos(a) * 1.366,
      2.013 + Math.sin(a) * 1.21,
      -2.66,
      0.556,
      0.289,
      1.29,
      0,
      0,
      a,
    );
  }
  k.wood(walnut, x, 3.642, -2.88, 3.4, 0.24, 1.551);
  k.put('funnel', 0x494048, x, 4.992, -3.22, 3.52, 1.239, 2.34, pi);
  for (let j = 0; j < 3; j++) k.bar(iron, x, 0.885, -2.15 + j * -0.27, 2.45, 0.096, 0.117);
  for (let j = 0; j < 17; j++)
    k.put(
      'stone',
      j % 2 ? 0x452630 : 0x693129,
      x + Math.cos(j * 4) * 0.887,
      0.974,
      -2.31 + 0.225 * Math.sin(j * 5),
      0.44,
      0.326,
      0.41,
      0,
      j,
    );
  const fire = new T.Group();
  scene.add(fire);
  fire.position.set(x, 0.964, -2.368);
  const flames = batch(fire);
  for (let j = -5; j <= 5; j++) {
    const h = (1.33 - Math.abs(j) * 0.132) * (0.8 + 0.26 * Math.cos(5 * j));
    flames.glow('cone', 0xff5319, 0.157 * j, h * 0.47, 0, 0.484, h, 0.464, 0, 0, 0.19 * Math.sin(7 * j));
    flames.glow(
      'cone',
      0xffb62a,
      0.143 * j,
      h * 0.31,
      0.126,
      0.354,
      h * 0.75,
      0.4,
      0,
      0,
      0.31 * Math.sin(3 * j),
    );
    flames.glow('ball', 0xffec7b, 0.136 * j, h * 0.143, 0.242, 0.339, h * 0.53, 0.33);
  }
  flames.finish();
  const light = new T.PointLight(0xff651e, 11, 5.4);
  light.position.set(x, 1.46, -1.74);
  scene.add(light);
  const flare = glowSprite(scene, x, 1.54, -1.83, 4.33, 0xff691c, 0.76);
  const points = new T.BufferGeometry();
  const sparks = new T.BufferAttribute(new Float32Array(99), 3);
  points.setAttribute('position', sparks);
  const spray = new T.Points(
    points,
    new T.PointsMaterial({
      size: 0.045,
      color: 0xffdc5f,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  spray.frustumCulled = false;
  scene.add(spray);
  animations.push((t, dt, running) => {
    const power = 0.91 + 0.08 * Math.sin(t * 13) + 0.095 * Math.sin(t * 5);
    light.intensity = power * (running ? 16 : 10);
    fire.scale.y = power * (running ? 1.3 : 1);
    flare.material.opacity = 0.75 * power;
    for (let i = 0; i < sparks.count; i++) {
      const f = (i * 0.618 + t * (0.31 + 0.057 * (i % 6))) % 1;
      sparks.setXYZ(
        i,
        x + Math.sin(i * 41) * 0.73 + 0.125 * Math.cos(t * 4 + i),
        1.04 + f * (1.45 + 0.085 * (i % 7)),
        -2.23 + 0.11 * Math.cos(i + t),
      );
    }
    sparks.needsUpdate = true;
  });
  // Banded stump and flared anvil waist.
  k.rod(0x73422b, 0, 0.421, -2.41, 1.381, 0.842, 1.381);
  for (const y of [0.19, 0.694]) k.rod(iron, 0, y, -2.41, 1.413, 0.123, 1.413);
  for (const [y, w, d] of [
    [0.91, 1.314, 0.79],
    [1.019, 1.157, 0.68],
    [1.12, 0.813, 0.557],
    [1.25, 0.68, 0.493],
    [1.41, 1.081, 0.61],
    [1.563, 1.713, 0.74],
  ])
    k.bar(y > 1.5 ? steel : iron, 0, y, -2.41, w, 0.18, d);
  k.put('cone', steel, -1.183, 1.49, -2.41, 0.422, 0.818, 0.612, 0, 0, pi / 2);
  k.wood(pine, 0.228, 1.717, -2.48, 0.113, 0.112, 1.038, 0, 0.83);
  k.bar(iron, 0.493, 1.787, -2.275, 0.527, 0.253, 0.285, 0, 0.83);
  keg(k, -1.835, -3.83, 1.074);
  decor.place('bucket_water', -1.855, 0.011, -2.43, 0, 5);
  // A rack of tongs, mallets and coils, with space between the hanging tools.
  k.wood(walnut, 0.23, 2.664, -4.414, 4, 0.166, 0.238);
  for (let j = 0; j < 7; j++) {
    const x = -1.41 + j * 0.55;
    k.rod(brass, x, 2.692, -4.238, 0.07, 0.219, 0.07, pi / 2);
    k.rim(steel, x, 2.63, -4.13, 0.175);
    if (j % 2 === 0) {
      k.wood(pine, x, 2.138, -4.16, 0.081, 0.88, 0.086);
      k.bar(iron, x, 1.72, -4.164, 0.456, 0.21, 0.228);
    } else
      for (const s of sides)
        k.span(iron, [x + s * 0.128, 2.58, -4.148], [x - s * 0.143, 1.56, -4.158], 0.062);
  }
  for (const x of [-2.004, 2.099])
    for (let j = 0; j < 12; j++)
      k.rim(iron, x, 4.821 - j * 0.174, -3.27, 0.195, 0.267, 0.18, 0, j % 2 ? 0.93 : 0);
  bench(k, 4, 3.177, 1.136, -2.731, 0x65372b, false);
  for (let j = 0; j < 6; j++) {
    k.bar(steel, 3.059 + j * 0.36, 0.402, -2.511, 0.302, 0.16, 0.915);
    k.bar(iron, 3.059 + j * 0.36, 0.587, -2.511, 0.302, 0.16, 0.915);
  }
  for (let j = 0; j < 3; j++) {
    const x = 3.417 + j * 0.73;
    stock.wood(pine, x, 1.217, -2.559, 0.102, 0.119, 1.043, 0, 0.29);
    stock.bar(iron, x - 0.127, 1.307, -2.99, 0.457, 0.31, 0.302);
  }
  k.box(0x473139, 5.127, 1.491, -3.143, 0.491, 0.711, 0.463);
  for (let j = 0; j < 8; j++)
    k.bar(
      j % 2 ? iron : steel,
      5.04 + j * 0.027,
      1.951,
      -3.162,
      0.054,
      1.34 + 0.237 * Math.sin(j),
      0.081,
      0,
      0,
      Math.sin(j * 2) * 0.247,
    );
  const stone = new T.Group();
  stone.position.set(3.09, 1.64, -3.343);
  scene.add(stone);
  const grinder = batch(stone);
  grinder.rod(0xb0a698, 0, 0, 0, 1.089, 0.333, 1.089, pi / 2);
  grinder.rod(iron, 0, 0, 0, 0.353, 0.482, 0.353, pi / 2);
  grinder.bar(brass, 0, 0, 0.265, 0.155, 0.155, 0.088);
  grinder.finish();
  animations.push((t, dt, running) => {
    if (running) stone.rotation.z += dt * 3;
  });
}

function grainBag(k, x, y, z, s = 1, white = false) {
  k.put('sack', white ? 0xffe7b7 : 0xc69858, x, y, z, 0.85 * s, 1.025 * s, 0.73 * s);
  k.rod(walnut, x, y + 0.877 * s, z, 0.334 * s, 0.061 * s, 0.326 * s);
  k.box(
    white ? teal : 0x873d21,
    x,
    y + 0.374 * s,
    z + 0.344 * s,
    0.235 * s,
    0.235 * s,
    0.049 * s,
    0,
    0,
    pi / 4,
  );
}
function mill({ k, stock, scene, decor, animations }) {
  const moving = (x, y, z, speed, model) => {
    const pivot = new T.Group();
    pivot.name = speed[0] === 'y' ? 'millstone' : 'gear';
    pivot.position.set(x, y, z);
    scene.add(pivot);
    const b = batch(pivot);
    model(b);
    b.finish();
    animations.push((t, dt, on) => {
      if (on) pivot.rotation[speed[0]] += dt * speed[1];
    });
  };
  // Tooth spacing matches for the two opposite-turning wheels.
  for (const [x, r, n, v] of [
    [0.12, 1.51, 36, 0.4],
    [-2.511, 1.007, 24, -0.6],
  ]) {
    k.rod(walnut, x, 3.04, -4.12, 0.39, 1.566, 0.39, pi / 2);
    moving(x, 3.04, -3.932, ['z', v], (b) => wheel(b, 0, 0, 0, r, n));
  }
  for (const s of sides) {
    k.wood(beamColor, 1.755 * s, 2.24, -3.43, 0.241, 4.482, 0.23);
    k.span(oak, [1.756 * s, 3.38, -3.44], [0.79 * s, 4.49, -3.44], 0.163);
    for (const y of [0.23, 1.97, 3.45]) k.bar(iron, 1.755 * s, y, -3.43, 0.263, 0.177, 0.256);
  }
  k.wood(walnut, 0, 4.53, -3.43, 4.1, 0.221, 0.22);
  k.rod(walnut, 0, 0.321, -2.72, 2.572, 0.642, 2.572);
  k.rod(0x988672, 0, 0.836, -2.72, 2.49, 0.401, 2.49);
  k.rod(iron, 0, 1.035, -2.72, 2.518, 0.114, 2.518);
  moving(0, 1.344, -2.72, ['y', 1.67], (b) => {
    b.rod(0xc9b89a, 0, 0, 0, 2.442, 0.46, 2.442);
    for (let j = 0; j < 24; j++) {
      const a = (j * pi) / 12;
      b.box(0x836e56, 0.99 * Math.cos(a), 0.235, 0.99 * Math.sin(a), 0.392, 0.019, 0.036, 0, -a);
      b.bar(iron, 1.21 * Math.cos(a), 0, 1.21 * Math.sin(a), 0.066, 0.118, 0.086, 0, -a);
    }
    b.wood(oak, 0, 0.323, 0, 2.45, 0.163, 0.23);
    b.wood(beamColor, 0, 1.579, 0, 0.199, 3.264, 0.199);
    for (const y of [0.5, 1.469, 2.703]) b.rod(brass, 0, y, 0, 0.312, 0.113, 0.312);
  });
  // The feed chute runs from the hopper to the eye of the moving stone.
  k.span(oak, [-0.26, 1.98, -2.72], [-3.17, 2.26, -2.72], 0.12, 0.387);
  for (const s of sides) {
    const z = -2.72 + s * 0.193;
    k.span(walnut, [-0.26, 2.044, z], [-3.17, 2.324, z], 0.146, 0.053);
  }
  k.wood(walnut, -1.755, 1.944, -3.016, 0.165, 0.188, 1.14);
  k.wood(walnut, 0, 4.53, -2.72, 0.44, 0.29, 1.69);
  for (const s of sides)
    for (const z of [-2.012, -3.45]) k.wood(walnut, -4 + s * 0.825, 1.133, z, 0.165, 2.262, 0.166);
  k.put('funnel', 0xa1572b, -4, 0.658, -2.714, 2.381, 1.653, 1.885);
  k.rod(0xf5c354, -4, 2.261, -2.714, 2.114, 0.061, 1.68);
  for (let j = 0; j < 42; j++) {
    const a = j * 2.4,
      r = 0.97 * Math.sqrt(j / 42);
    k.ball(
      j % 2 ? 0xeaa432 : 0xffda78,
      -4 + r * Math.cos(a),
      2.31 + 0.22 * (1 - r),
      -2.714 + r * 0.77 * Math.sin(a),
      0.2,
      0.157,
      0.14,
    );
  }
  for (const y of [1.415, 2.185]) {
    const w = y > 2 ? 2.411 : 1.465;
    k.rim(iron, -4, y, -2.714, w * 1.077, w * 0.87, 1.78, pi / 2);
  }
  for (let j = 0; j < 5; j++) grainBag(k, -5.171 + j * 0.55, 0, -1.92 - 0.32 * (j % 2), 0.771);
  decor.place('barrel_small_stack', 2.238, 0, -4.056, 0, 0.591);
  bench(k, 4, 3.08, 1.021, -2.516, oak, false);
  for (let j = 0; j < 4; j++) grainBag(k, 2.85 + j * 0.72, 0.276, -2.574, 0.627);
  for (let j = 0; j < 3; j++) grainBag(stock, 3.464 + j * 0.727, 1.021, -2.645, 0.825, true);
  k.wood(walnut, 4.12, 2.275, -4.025, 3.218, 0.157, 0.885);
  for (let j = 0; j < 4; j++) grainBag(k, 3.05 + j * 0.708, 2.35, -4.044, 0.8);
  for (let j = 0; j < 5; j++)
    k.box(cream, 2.727, 1.051 + j * 0.05, -2.276, 0.632, 0.048, 0.711, 0, j * 0.068);
}

function catchFish(k, x, y, z, color, s = 1, side = 1) {
  k.ball(color, x, y, z, 1.02 * s, 0.267 * s, 0.366 * s);
  k.ball(0xdce9ce, x, y + 0.047 * s, z + 0.116 * s, 0.821 * s, 0.19 * s, 0.167 * s);
  for (const sign of sides) {
    k.put(
      'cone',
      color,
      x - 0.553 * s * side,
      y,
      z + 0.102 * s * sign,
      0.209 * s,
      0.352 * s,
      0.171 * s,
      0,
      sign * side * 0.53,
      (-side * pi) / 2,
    );
    k.ball(0x232634, x + 0.307 * s * side, y + 0.117 * s, z + 0.046 * s * sign, 0.055 * s);
  }
  for (let j = -1; j <= 1; j++)
    k.ball(0x325565, x + j * 0.128 * s, y + 0.122 * s, z - 0.033 * s, 0.029 * s, 0.024 * s, 0.119 * s);
}
function market({ k, stock, scene, decor }) {
  // Two textile awnings leave the water and boats visible over the central scale.
  for (const x of [-3.98, 3.98]) {
    const color = x < 0 ? 0x127675 : 0x2e6084;
    for (let j = -4; j <= 4; j++) {
      const c = j % 2 ? cream : color,
        u = x + j * 0.426;
      k.box(c, u, 3.591, -3.113, 0.431, 0.094, 2.505, 0.345);
      k.box(c, u, 3.035, -1.943, 0.431, 0.321, 0.079);
      k.ball(c, u, 2.889, -1.943, 0.432, 0.26, 0.083);
    }
    for (const s of sides) k.rod(beamColor, x + s * 1.721, 1.875, -3.772, 0.119, 3.75, 0.119);
  }
  bench(k, -4, 3.183, 0.916, -2.689, teal);
  bench(k, 0, 2.189, 1.068, -2.719, 0x458c93, false);
  bench(k, 4, 3.02, 1.161, -2.688, 0x396477);
  for (const x of [-4, 4]) {
    const y = x > 0 ? 1.178 : 0.932;
    for (const s of sides) {
      k.wood(0x794835, x + s * 1.442, y + 0.18, -2.719, 0.09, 0.36, 1.451);
      k.wood(0xbb8144, x, y + 0.145, -2.719 + s * 0.704, 2.952, 0.294, 0.082);
    }
    for (let j = 0; j < 42; j++)
      k.put(
        'stone',
        j % 3 ? 0xaadce7 : 0xe3feff,
        x + ((j % 9) - 4) * 0.306,
        y + 0.197 + Math.sin(j) * 0.062,
        -3.235 + Math.floor(j / 9) * 0.254,
        0.397,
        0.33,
        0.38,
        0,
        j,
      );
  }
  for (let j = 0; j < 3; j++)
    for (const s of sides)
      catchFish(
        stock,
        -4 + s * 0.644,
        1.362 - 0.036 * j,
        -3.158 + j * 0.422,
        [0x376b88, 0xc15235, 0x4b9a9c][(j + (s > 0 ? 1 : 0)) % 3],
        1.007,
        s,
      );
  k.wood(0x437580, 4, 2.073, -3.52, 2.85, 1.645, 0.153, -0.242);
  for (const s of sides) k.bar(iron, 4 + s * 0.981, 2.113, -3.416, 0.145, 1.64, 0.075, -0.242);
  k.bar(brass, 4, 2.113, -3.331, 0.537, 0.527, 0.075, -0.242, 0, pi / 4);
  k.rod(brass, 0, 1.713, -2.703, 0.08, 1.3, 0.08);
  k.rod(iron, 0, 1.153, -2.703, 0.609, 0.165, 0.609);
  k.bar(brass, 0, 2.26, -2.703, 1.94, 0.061, 0.081, 0, 0, 0.098);
  k.ball(brass, 0, 2.38, -2.703, 0.179);
  for (const s of sides) {
    for (const end of sides)
      k.span(
        brass,
        [s * 0.795, 2.26 + s * 0.08, -2.7],
        [s * 0.795 + end * 0.272, 1.549 + s * 0.08, -2.7],
        0.022,
      );
    k.put('bowl', 0xb37633, s * 0.795, 1.398 + s * 0.08, -2.7, 0.646, 0.176, 0.656);
    keg(k, s * 1.702, -2.754, 0.911);
  }
  k.wood(beamColor, 0, 4.297, -3.881, 4.551, 0.121, 0.137);
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.424,
      y = 3.64 - 0.233 * Math.sin(i * 2);
    k.rod(0x83603b, x, (y + 4.31) / 2, -3.88, 0.021, 4.31 - y, 0.021);
    k.ball(i % 2 ? 0xa44432 : 0xd2934c, x, y - 0.071, -3.88, 0.198, 0.601, 0.145, 0, 0, 0.15 * Math.sin(i));
    k.put('cone', 0x7a3e21, x, y + 0.204, -3.88, 0.207, 0.221, 0.085);
  }
  for (const x of [-1.81, 1.81]) {
    k.rim(cream, x, 2.048, -3.261, 1.01, 1.01, 2.33);
    for (let j = 0; j < 4; j++) {
      const a = (j * pi) / 2 + 0.4;
      k.box(0xc24b2e, x + 0.46 * Math.cos(a), 2.048 + 0.46 * Math.sin(a), -3.254, 0.119, 0.2, 0.222, 0, 0, a);
    }
    k.rod(walnut, x, 2.822, -3.265, 0.033, 0.763, 0.033);
  }
  decor.place('bucket_water', 0.263, 0.253, -2.374, 0, 4.7);
}

function plant(k, x, y, z, s, flower) {
  k.put('vase', 0xb85d35, x, y, z, 0.483 * s, 0.44 * s, 0.46 * s);
  k.rod(0x783120, x, y + 0.393 * s, z, 0.371 * s, 0.077 * s, 0.363 * s);
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4 + x,
      len = (0.43 + (j % 4) * 0.096) * s,
      extent = (0.077 + (0.127 * (j % 3)) / 2) * s;
    k.leaf(
      [0x39743b, 0x74a334, 0x2c7748, 0x9cba38][j % 4],
      x + Math.sin(a) * extent,
      y + 0.572 * s,
      z + Math.cos(a) * extent,
      0.252 * s,
      len,
      0.284 * s,
      0.25 + 0.275 * (j % 3),
      a,
    );
  }
  if (!flower) return;
  for (let i = 0; i < 3; i++) {
    const px = x + Math.cos(i * 2.58) * 0.183 * s,
      pz = z + Math.sin(i * 2.58) * 0.132 * s,
      py = y + (i === 0 ? 1.193 : 0.963 + 0.07 * i) * s;
    k.span(0x437631, [x, y + 0.43 * s, z], [px, py, pz], 0.017 * s);
    for (let j = 0; j < 5; j++) {
      const a = j * 1.2566;
      k.ball(
        flower,
        px + Math.cos(a) * s * 0.062,
        py + Math.sin(a) * s * 0.061,
        pz,
        0.116 * s,
        0.106 * s,
        0.067 * s,
      );
    }
    k.ball(0xffba24, px, py, pz + 0.044 * s, 0.071 * s);
  }
}
function herbs({ k, stock, scene, decor, animations }) {
  const blooms = [0xffad40, 0xffffd1, 0xc872e6, 0xf05773, 0x7cd7f2];
  for (const s of sides) {
    for (let j = 0; j < 4; j++) {
      const x = s * (0.62 + j * 1.424),
        y = 3.267 + Math.sin(j * 0.9) * 0.53,
        z = -3.712;
      for (const dir of sides) k.span(beamColor, [x, 4.836, z], [x + dir * 0.24, y + 0.166, z], 0.023);
      k.put('bowl', 0xab5637, x, y, z, 0.64, 0.36, 0.626);
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4;
        k.leaf(
          i % 3 ? 0x467633 : 0x94aa38,
          x + 0.22 * Math.sin(a),
          y + 0.292 + 0.137 * Math.sin(7 * i),
          z + 0.22 * Math.cos(a),
          0.179,
          0.397,
          0.25,
          0.99,
          a,
        );
      }
      for (let i = 0; i < 7 + j; i++)
        k.ball(
          i % 2 ? 0x5f9636 : 0x3e782d,
          x + s * 0.285 + 0.062 * Math.sin(i * 3.4),
          y + 0.242 - i * 0.107,
          z + 0.226,
          0.191,
          0.151,
          0.155,
        );
    }
    const x = 3.971 * s;
    bench(k, x, 3.25, 0.865, -2.763, 0x447a58, false);
    k.wood(oak, x, 1.484, -3.626, 3.32, 0.118, 0.758);
    for (const dir of sides) k.wood(walnut, x + dir * 1.518, 0.774, -3.726, 0.133, 1.54, 0.138);
    for (let j = 0; j < 6; j++) {
      const u = x + (j - 2.5) * 0.511;
      plant(k, u, 1.553, -3.686, 0.836 + 0.442 * Math.cos(j * 3) ** 2, blooms[(j + (s > 0 ? 2 : 0)) % 5]);
      if (s < 0 || j < 4)
        plant(k, u, 0.864, -2.369, 0.72 + 0.16 * Math.sin(j * 4), j % 3 ? blooms[j % 5] : null);
      k.put('vase', j % 2 ? 0xde8546 : 0xb4562e, u, 0.284, -2.477, 0.445, 0.427, 0.445);
    }
    plant(k, s * 1.79, 0, -2.866, 1.68, 0xffdc67);
    decor.place('Prop_Vine2', s * 5.48, 4.51, -4.18, 0, 1.555);
  }
  bench(k, 0, 2.613, 1.106, -2.768, teal);
  // Copper still, condenser, collection vessels.
  k.rod(iron, -0.498, 1.309, -2.892, 0.869, 0.403, 0.869);
  k.ball(0xbf692c, -0.498, 1.885, -2.892, 1.017, 0.942, 1.017);
  k.rod(brass, -0.498, 1.972, -2.892, 1.026, 0.074, 1.026);
  k.put('cone', 0xc77730, -0.498, 2.482, -2.892, 0.778, 0.605, 0.778);
  k.pipe(
    brass,
    [
      [-0.5, 2.66, -2.89],
      [-0.5, 2.933, -2.89],
      [-0.316, 3.093, -2.89],
      [0.521, 3.093, -2.89],
      [0.759, 2.861, -2.89],
      [0.759, 1.76, -2.89],
    ],
    0.093,
  );
  for (let j = 0; j < 5; j++) k.rim(0xc16929, 0.759, 2.181 + j * 0.123, -2.89, 0.458, 0.458, 0.957, pi / 2);
  k.put('bottle', 0x1c989e, 0.759, 1.106, -2.89, 0.399, 0.696, 0.399);
  for (let j = 0; j < 4; j++)
    bottle(stock, -0.687 + 0.416 * j, 1.106, -2.266, j % 2 ? teal : 0x359bd3, 0.755);
  const vapor = glowSprite(scene, -0.498, 2.917, -2.82, 0.765, 0xffe0aa, 0.4);
  animations.push((t, dt, on) => {
    vapor.visible = on;
    vapor.position.y = 2.884 + (t % 1.6) * 0.504;
    vapor.material.opacity = 0.47 * (1 - (t % 1.6) / 1.6);
  });
}

function travelChests(k, x) {
  for (const [z, y, s, c] of [
    [0.83, 0, 1, teal],
    [0.76, 0.878, 0.69, 0xa64429],
    [2.22, 0, 0.83, 0x914426],
  ]) {
    k.wood(c, x, y + 0.327 * s, z, 1.05 * s, 0.654 * s, 1.41 * s);
    k.wood(c, x, y + 0.766 * s, z, 1.09 * s, 0.224 * s, 1.457 * s);
    for (const dir of sides)
      k.bar(walnut, x, y + 0.45 * s, z + dir * 0.471 * s, 1.12 * s, 0.908 * s, 0.097 * s);
    k.bar(brass, x - 0.55 * s, y + 0.588 * s, z, 0.079 * s, 0.261 * s, 0.222 * s);
    k.rim(brass, x - 0.59 * s, y + 0.494 * s, z, 0.135 * s, 0.163 * s, 0.61, 0, pi / 2);
  }
  plant(k, x, 0.737, 2.206, 1.03, 0xffe0ae);
}

function fuel(k, x) {
  for (let row = 0; row < 4; row++)
    for (let j = 0; j < 5 - row; j++) {
      const z = 0.26 + row * 0.173 + 0.347 * j,
        y = 0.19 + row * 0.298;
      const len = 0.941 + 0.07 * Math.sin(j * 3 + row);
      k.rod(j % 2 ? walnut : beamColor, x, y, z, 0.336, len, 0.335, 0, 0, pi / 2);
      k.rod(pine, x + len / 2, y, z, 0.289, 0.014, 0.289, 0, 0, pi / 2);
      k.rod(oak, x + len / 2 + 0.01, y, z, 0.124, 0.014, 0.124, 0, 0, pi / 2);
    }
  k.put('bowl', iron, x, 0, 2.49, 1.28, 0.778, 1.28);
  k.rim(steel, x, 0.746, 2.49, 1.329, 1.329, 1.594, pi / 2);
  for (let i = 0; i < 37; i++) {
    const r = 0.47 * Math.sqrt(i / 37);
    k.put(
      'stone',
      i % 2 ? 0x292636 : 0x403645,
      x + r * Math.sin(i * 2.4),
      0.96 - 0.49 * r,
      2.49 + r * Math.cos(i * 2.4),
      0.259,
      0.304,
      0.287,
      i,
      i * 0.65,
    );
  }
}

function sheaves(k, x) {
  for (const [z, h] of [
    [0.68, 1.84],
    [1.65, 1.394],
    [2.52, 1.61],
  ]) {
    for (let j = 0; j < 28; j++) {
      const a = j * 2.4,
        r = 0.382 * Math.sqrt((j + 1) / 28),
        dx = Math.cos(a) * r,
        dz = Math.sin(a) * r;
      const top = h + 0.107 * Math.sin(j) - r * 0.43;
      const tie = [x + dx * 0.513, h * 0.413, z + dz * 0.513];
      k.span(0xc78c32, [x + dx, 0, z + dz], tie, 0.058);
      k.span(0xffbf41, tie, [x + dx, top, z + dz], 0.041);
      k.ball(j % 2 ? 0xe19a2e : 0xffcf5c, x + dx, top, z + dz, 0.11, 0.353, 0.108, dz * 0.93, 0, -dx * 0.93);
    }
    for (const dy of [-0.044, 0.018, 0.08]) k.rim(0xa54723, x, h * 0.413 + dy, z, 0.495, 0.495, 0.87, pi / 2);
  }
}

function net(k, x) {
  const rope = 0xbb9056;
  const point = (u, v) => [
    x - 0.235 * Math.sin(v * pi),
    2.988 - 1.72 * v - 0.4 * Math.sin(pi * u),
    0.025 + u * 3.07,
  ];
  for (let i = 0; i <= 12; i++) {
    const p = point(i / 12, 0);
    if (i < 12) k.span(rope, p, point((i + 1) / 12, 0), 0.058);
    if (i % 2 === 0) k.ball(i % 4 ? cream : 0xe15426, ...p, 0.208, 0.267, 0.21);
    for (let j = i % 2; j < 8; j += 2)
      for (const d of sides) {
        if (i + d >= 0 && i + d <= 12)
          k.span(rope, point(i / 12, j / 8), point((i + d) / 12, (j + 1) / 8), 0.021);
      }
  }
  for (const z of [0, 3.12]) k.rod(walnut, x, 1.63, z, 0.097, 3.26, 0.097);
  keg(k, x + 0.23, 0.624, 0.788);
  keg(k, x + 0.19, 1.575, 0.918);
  k.put('bowl', 0x346e77, x + 0.16, 0.02, 2.564, 0.863, 0.603, 0.863);
}

function apothecary(k, x) {
  for (const z of [0.206, 2.154])
    for (const dx of [-0.427, 0.427]) k.wood(walnut, x + dx, 0.998, z, 0.111, 1.987, 0.122);
  for (let j = 0; j < 3; j++) {
    const y = 0.242 + j * 0.786;
    k.wood(0x517457, x, y - 0.067, 1.18, 1.052, 0.132, 2.21);
    for (let i = 0; i < 5; i++) {
      const z = 0.429 + 0.375 * i;
      if (j === 2 && i % 2 === 0) plant(k, x, y, z, 0.771, i ? 0xe89fff : cream);
      else
        bottle(
          k,
          x + 0.187 * Math.cos(i),
          y,
          z,
          [0x339999, 0x5c508f, 0xa04a2b, 0x6ca02c][(i + j) % 4],
          0.77 + 0.384 * Math.cos(2 * i + j) ** 2,
        );
    }
  }
  plant(k, x, 0, 2.905, 1.76, 0xff9664);
}

export function furnishRoom(id, scene, decor, stock, animations) {
  const k = batch(scene);
  const builders = {
    seabreeze_inn: inn,
    blacksmith_shop: forge,
    fish_market: market,
    herb_greenhouse: herbs,
    windmill_mill: mill,
  };
  builders[id]({ k, scene, decor, stock, animations });
  for (const s of sides) {
    const x = 5.164 * s;
    shade(scene, x, 1.61, 2.41, 4.919, 0.058, 0.62);
    if (s < 0 && id === 'blacksmith_shop') fuel(k, x);
    else if (s < 0 && id === 'fish_market') net(k, x - 0.25);
    else if (s > 0 && id === 'windmill_mill') sheaves(k, x);
    else if (s > 0 && id === 'seabreeze_inn') travelChests(k, x);
    else if (s < 0 && id === 'herb_greenhouse') apothecary(k, x);
    else if (id === 'herb_greenhouse') {
      for (let i = 0; i < 4; i++)
        plant(k, x, 0, 0.502 + i * 0.801, 1.513 + 0.176 * Math.sin(i * 2), i % 2 ? 0xffce4b : 0xe095f4);
    } else if (id === 'seabreeze_inn') {
      k.rod(walnut, x, 0.49, 1.616, 0.316, 0.98, 0.316);
      k.rod(beamColor, x, 0.17, 1.616, 0.811, 0.254, 0.811);
      k.rod(pine, x, 1.016, 1.616, 1.314, 0.124, 1.314);
      candle(k, scene, x, 1.084, 1.721, 1.448);
      bottle(k, x - 0.246 * s, 1.084, 1.303, teal, 1.077);
      k.rod(cream, x + 0.315, 1.104, 1.564, 0.46, 0.039, 0.46);
      k.ball(0xd9842c, x + 0.315, 1.189, 1.564, 0.369, 0.166, 0.224);
      for (const z of [0.521, 2.686]) decor.place('chair_stool_wood', x - 0.122 * s, 0, z, 0.148, 1.33);
    } else if (id === 'windmill_mill') {
      for (let j = 0; j < 4; j++)
        grainBag(k, x + 0.095 * Math.cos(j * pi), 0, 0.55 + j * 0.775, 1 + 0.254 * Math.cos(j * 4) ** 2);
      grainBag(k, x, 1.026, 1.647, 0.847);
    } else {
      for (let j = 0; j < 3; j++) {
        const z = 0.653 + j * 1.134;
        keg(k, x, z, j === 1 ? 1.111 : 0.905);
        if (id === 'fish_market') {
          for (let i = 0; i < 4; i++)
            k.rim(0xc0935b, x, (j === 1 ? 1.329 : 1.087) + i * 0.062, z, 0.727, 0.727, 0.847, pi / 2);
        } else if (j === 1) {
          for (let i = 0; i < 6; i++)
            k.bar(
              steel,
              x + Math.cos(i * 2.4) * 0.25,
              1.48,
              z + 0.237 * Math.sin(i * 2.4),
              0.115,
              1.353 + 0.724 * Math.cos(i * 6.9),
              0.151,
              0,
              0,
              s * 0.148,
            );
        }
      }
    }
  }
  k.finish();
}
