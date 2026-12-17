import * as T from './vendor/three.module.min.js';
import { batch, canvasMap, shade, glowSprite } from './interior-kit.js';

const PI = Math.PI,
  dark = 0x482926,
  beam = 0x79412a,
  gold = 0xd59546;
const views = new Map();
function vista(coast) {
  if (views.has(coast)) return views.get(coast);
  const map = canvasMap(1024, 384, (c, w, h) => {
    let seed = 57;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    const sky = c.createLinearGradient(0, 0, 0, 230);
    sky.addColorStop(0, '#65b9ed');
    sky.addColorStop(0.94, '#ffefca');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    function oval(x, y, r, s, color) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, r, s, 0, 0, PI * 2);
      c.fill();
    }
    for (let j = 0; j < 10; j++) {
      const x = random() * w,
        y = random() * 136;
      for (let k = 0; k < 8; k++)
        oval(x + random() * 126, y + random() * 11, random() * 43 + 22, random() * 18 + 6, '#fff7e7a6');
    }
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 10)
        c.lineTo(
          x,
          184 + j * 27 + 33 * Math.sin(x * 0.013 + j * 4) + 16 * Math.cos(x * 0.024 + j) + random() * 8,
        );
      c.lineTo(w, h);
      c.fillStyle = ['#b0ced1', '#89adb0', '#609a8c'][j];
      c.fill();
    }
    if (coast) {
      c.fillStyle = '#49aebd';
      c.fillRect(0, 222, w, 162);
      for (let j = 0; j < 450; j++) {
        c.fillStyle = j % 3 ? '#22779a48' : '#f4fff3a8';
        c.fillRect(random() * w, 224 + random() * 164, random() * 56 + 1, random() * 3);
      }
      for (const [x, y, s] of [
        [244, 275, 1],
        [520, 258, 0.61],
        [727, 307, 1.24],
        [840, 242, 0.48],
      ]) {
        c.save();
        c.translate(x, y);
        c.scale(s, s);
        c.fillStyle = '#764331';
        c.fillRect(-2, -132, 4, 134);
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(side * 5, -127);
          c.lineTo(side * 5, -19);
          c.lineTo(side * 51, -22);
          c.fillStyle = side > 0 ? '#fff7da' : '#f19c65';
          c.fill();
        }
        c.beginPath();
        c.moveTo(-72, -11);
        c.lineTo(71, -11);
        c.lineTo(50, 6);
        c.lineTo(-56, 6);
        c.fillStyle = '#644641';
        c.fill();
        c.restore();
      }
    } else {
      for (let i = 0; i < 300; i++) {
        const x = random() * w,
          y = 216 + random() * 200;
        const r = random() * 33 + 14;
        oval(x, y, r, r * 1.16, '#3f8967');
        oval(x + 4, y - r * 0.35, r * 0.95, r * 0.94, '#72ae5a');
        oval(x, y - r * 0.82, r * 0.64, r * 0.43, '#afcd67');
      }
    }
  });
  views.set(coast, map);
  return map;
}

function carpet(scene, mill) {
  const map = canvasMap(640, 512, (c, w, h) => {
    const red = mill ? '#245956' : '#912e32',
      sun = '#f6c26c',
      cream = '#ffe2a1',
      blue = mill ? '#af6834' : '#1d4b52';
    c.fillStyle = red;
    c.fillRect(0, 0, w, h);
    function diamond(x, y, r, color) {
      c.save();
      c.translate(x, y);
      c.rotate(PI / 4);
      c.fillStyle = color;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      c.restore();
    }
    for (const [inset, color, size] of [
      [9, sun, 5],
      [31, blue, 33],
      [53, sun, 4],
      [64, sun, 2],
      [83, blue, 5],
    ]) {
      c.strokeStyle = color;
      c.lineWidth = size;
      c.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
    }
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 18; i++) diamond(31 + 34 * i, 31 + 450 * k, 7, sun);
      for (let i = 1; i <= 13; i++) diamond(31 + k * 578, 31 + i * 32, 6, cream);
    }
    c.translate(w / 2, h / 2);
    for (const side of [-1, 1])
      for (const t of [-1, 1]) {
        diamond(196 * side, t * 126, 24, sun);
        diamond(196 * side, t * 126, 16, blue);
        diamond(196 * side, t * 126, 7, cream);
        diamond(191 * side, 0, 33, blue);
        diamond(191 * side, 0, 24, sun);
        diamond(191 * side, 0, 15, red);
      }
    for (let i = 0; i < 8; i++) {
      c.rotate(PI / 4);
      diamond(0, 83, 48, sun);
      diamond(0, 83, 42, blue);
      diamond(0, 103, 18, cream);
    }
    diamond(0, 0, 67, cream);
    diamond(0, 0, 57, red);
    diamond(0, 0, 30, sun);
    diamond(0, 0, 24, blue);
    for (let i = -256; i < 256; i += 3) {
      c.fillStyle = '#2e16261f';
      c.fillRect(-320, i, w, 1);
    }
  });
  const w = mill ? 3.6 : 5.2,
    d = mill ? 3.05 : 4.25;
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map }));
  mesh.position.set(0, 0.028, 1.18);
  mesh.rotation.x = -PI / 2;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

export function lantern(k, scene, x, y, z, s = 1) {
  k.rod(dark, x, (4.96 + y) / 2, z, 0.033 * s, 4.96 - y, 0.033 * s);
  k.rim(gold, x, y + 0.39 * s, z, 0.18 * s);
  k.put('cone', 0x70402c, x, y + 0.28 * s, z, 0.52 * s, 0.22 * s, 0.52 * s);
  k.glow('rod', 0xffdf83, x, y, z, 0.295 * s, 0.42 * s, 0.295 * s);
  for (const dy of [-0.222, 0.207]) k.rod(gold, x, y + dy * s, z, 0.423 * s, 0.071 * s, 0.423 * s);
  for (const a of [0, PI / 2, PI, PI * 1.5])
    k.rod(
      0x74412a,
      x + Math.sin(a) * 0.16 * s,
      y,
      z + Math.cos(a) * 0.16 * s,
      0.028 * s,
      0.48 * s,
      0.028 * s,
    );
  k.ball(gold, x, y - 0.29 * s, z, 0.11 * s);
  glowSprite(scene, x, y, z + 0.15 * s, 1.5 * s, 0xffab43, 0.48);
}

export function shell(scene, id, decor) {
  const inn = id === 'seabreeze_inn',
    forge = id === 'blacksmith_shop',
    mill = id === 'windmill_mill',
    green = id === 'herb_greenhouse',
    fish = id === 'fish_market';
  const frame = green ? 0x24594b : fish ? 0x315f62 : dark;
  const sky = new T.MeshBasicMaterial({ map: vista(fish || inn) });
  const k = batch(scene);
  k.box(0x332427, 0, -0.32, 0, 12.42, 0.45, 10.38);
  for (let x = -5; x < 6; x += 2)
    for (let z = -4; z < 5; z += 2)
      decor.place(inn || mill ? 'Floor_WoodLight' : 'Floor_UnevenBrick', x, -0.012, z);
  if (inn || mill) carpet(scene, mill);
  if (fish || green) {
    // A walkway of individually laid slats, set between brass rails.
    for (let i = 0; i < 19; i++)
      k.wood(
        fish ? [0x87583b, 0x986746, 0x935f40][i % 3] : [0xb1824f, 0xb98553, 0xa87948][i % 3],
        0,
        0.015,
        -0.98 + i * 0.278,
        3.04,
        0.05,
        0.265,
      );
    for (const s of [-1, 1]) k.bar(gold, s * 1.48, 0.057, 1.51, 0.043, 0.024, 5.24);
  }
  if (forge) {
    for (let i = 0; i < 9; i++)
      for (const s of [-1, 1]) k.bar(0x4a4241, s * 1.62, 0.022, -0.95 + i * 0.58, 0.28, 0.046, 0.56);
    for (let i = 0; i < 17; i++)
      for (const s of [-1, 1]) k.rod(0xbc8757, s * 1.62, 0.054, -0.95 + i * 0.29, 0.07, 0.02, 0.07);
  }
  k.wood(beam, 0, 0.041, 4.45, 2.53, 0.081, 0.85);
  for (const s of [-1, 1]) k.glow('box', 0xffecaa, s * 0.155, 0.091, 4.37, 0.13, 0.018, 0.51, 0, -s * 0.78);
  for (const x of [-4, 0, 4]) shade(scene, x, -2.24, 5, 3.38, 0.054, 0.81);
  const walls = [];
  for (const [i, w] of [12, 10, 12, 10].entries()) {
    const wall = new T.Group();
    wall.rotation.y = (-i * PI) / 2;
    wall.position.set(6 * Math.sin((i * PI) / 2), 0, -5 * Math.cos((i * PI) / 2));
    walls.push(wall);
    scene.add(wall);
    const b = batch(wall);
    const plaster = forge ? 0x64504d : fish ? 0xccd5c2 : mill ? 0xd4995b : 0xf0cea0;
    b.box(plaster, 0, 2.75, -0.13, w + 0.04, 5.52, 0.24);
    if (forge || green || fish) {
      for (let j = 0; j < (forge ? 13 : 3); j++) {
        for (let x = -w / 2 + 0.39 - (j % 2) * 0.4; x < w / 2 + 0.05; x += 0.81) {
          b.box(
            (forge ? 0x63565a : green ? 0xb79b77 : 0x69898a) + (Math.floor((x + 7) * 4 + j) % 4) * 0x060605,
            x,
            j * 0.39 + 0.2,
            0.072,
            0.8,
            0.382,
            0.17,
          );
        }
      }
    } else {
      for (let i = 0; i < w * 3; i++)
        b.wood(i % 2 ? 0x92512d : 0x894727, -w / 2 + (i + 0.5) / 3, 0.61, 0.092, 0.324, 1.22, 0.16);
    }
    for (const y of [0.12, 1.2, 4.64, 5.15]) b.wood(frame, 0, y, 0.16, w, 0.16, 0.22);
    b.bar(gold, 0, 1.28, 0.18, w, 0.037, 0.23);
    b.finish();
    // Walls cut away when the camera moves. Only the window framing casts
    // shadows, so the light reaching the floor stays independent of the camera.
    wall.children.forEach((mesh) => (mesh.castShadow = false));
    function window(x, width, h = 2.89, y = 2.95) {
      b.box(frame, x, y, 0.127, width + 0.24, h + 0.23, 0.16);
      const pane = new T.Mesh(new T.PlaneGeometry(width, h), sky);
      // Crop each opening to a different part of the panorama.
      const uv = pane.geometry.attributes.uv;
      const span = Math.min(1, width / (h * 2.75));
      const offset = x ? (x > 0 ? 0.89 : 0.08) : [0.44, 0.99, 0.5, 0.01][i];
      for (let v = 0; v < uv.count; v++) uv.setX(v, (1 - span) * offset + span * uv.getX(v));
      pane.position.set(x, y, 0.217);
      wall.add(pane);
      const count = Math.max(2, Math.round(width / 0.85));
      for (let j = 1; j < count; j++) b.box(frame, x + width * (j / count - 0.5), y, 0.25, 0.048, h, 0.08);
      for (const f of [-0.24, 0.24]) b.box(frame, x, y + h * f, 0.253, width, 0.052, 0.082);
      b.wood(frame, x, y - h / 2 - 0.065, 0.25, width + 0.38, 0.135, 0.46);
      if (!fish && !green && !forge) {
        for (const s of [-1, 1]) {
          b.span(
            frame,
            [x + (s * width) / 2, y + h * 0.21, 0.28],
            [x + s * width * 0.21, y + h / 2, 0.28],
            0.105,
          );
          for (let j = 0; j < 4; j++)
            b.box(
              inn ? (j % 2 ? 0x91332e : 0xb44634) : 0xad632e,
              x + s * (width / 2 - j * 0.071),
              y + 0.12,
              0.34 + 0.038 * (j % 2),
              0.106,
              h - 0.11,
              0.105,
              0,
              0,
              s * 0.045,
            );
          b.bar(gold, x + s * (width / 2 - 0.11), y - 0.49, 0.37, 0.37, 0.11, 0.13);
        }
      }
    }
    if (i === 0) {
      if (green || fish) window(0, 11.67, 3.93, 3.22);
      if (inn) window(0, 3.26, 2.59, 3.22);
      if (mill) for (const s of [-1, 1]) window(s * 4.13, 2.63, 2.84, 3.13);
      if (forge) window(3.8, 2.8, 1.69, 3.6);
    } else if (i === 2) {
      for (const s of [-1, 1]) window(s * 3.82, green ? 3.46 : 2.12);
      b.box(frame, 0, 1.64, 0.16, 2.76, 3.26, 0.36);
      for (let j = -3; j <= 3; j++)
        b.wood(j % 2 ? 0x935432 : 0x844627, j * 0.335, 1.51, 0.38, 0.329, 3, 0.17);
      for (const y of [0.38, 2.53]) b.bar(0x362b2b, 0, y, 0.51, 2.4, 0.14, 0.095);
      b.rim(gold, -0.69, 1.27, 0.58, 0.25);
      b.bar(gold, -0.69, 1.39, 0.5, 0.12, 0.14, 0.14);
      b.span(beam, [-1.07, 0.53, 0.49], [1.06, 2.39, 0.49], 0.15);
    } else {
      if (green || fish) window(0, 9.77, 3.86, 3.22);
      else for (const s of [-1, 1]) window(s * 2.44, forge ? 2.3 : 3.39, forge ? 1.76 : 2.7, 3.1);
    }
    for (const x of [-w / 2, 0, w / 2]) {
      if (!x && (i % 2 === 0 || green || fish)) continue;
      b.wood(frame, x, 2.54, 0.21, 0.28, 5.12, 0.36);
      for (const y of [0.25, 1.33, 4.17]) b.bar(forge ? 0x332d30 : gold, x, y, 0.213, 0.32, 0.098, 0.39);
    }
    b.finish();
    shade(wall, 0, 0.11, w * 1.6, 1.68, 0.053, 0.61);
  }
  for (const s of [-1, 1]) {
    for (const x of [2.03, 5.76]) {
      k.wood(frame, x * s, 2.6, -4.48, 0.27, 5.24, 0.32);
      k.wood(frame, x * s, 4.98, 0, 0.25, 0.26, 10.05);
      k.span(frame, [x * s, 3.84, -4.4], [(x - 1.09) * s, 4.94, -4.4], 0.16, 0.23);
      for (const y of [0.27, 1.39, 3.85, 4.63]) k.bar(gold, x * s, y, -4.48, 0.305, 0.102, 0.36);
    }
    lantern(k, scene, s * (green ? 2.04 : 1.94), green ? 3.74 : 3.35, -1.96, green ? 0.76 : 1.02);
  }
  k.finish();
  const overhead = new T.Group();
  scene.add(overhead);
  const beams = batch(overhead);
  for (const z of [-4.32, -1.93, 1.08, 4.47]) {
    beams.wood(frame, 0, 4.8, z, 12.15, 0.242, 0.24);
    for (const s of [-1, 1]) beams.span(frame, [s * 5.85, 3.64, z], [s * 4.68, 4.83, z], 0.18, 0.18);
  }
  beams.finish();
  // Interior roof and walls cut away independently for the orbit camera.
  const roof = new T.Group();
  scene.add(roof);
  const truss = batch(roof);
  for (const s of [-1, 1]) {
    truss.box(green ? 0x9fd6cf : 0x69412d, s * 3.05, 6.04, 0, 6.5, 0.12, 10.45, 0, 0, -s * 0.287);
    for (let j = -5; j <= 5; j++) truss.wood(frame, s * 3.06, 5.92, j, 6.45, 0.15, 0.13, 0, 0, -s * 0.287);
  }
  truss.finish();
  roof.children.forEach((mesh) => (mesh.castShadow = false));
  return { sky, walls, roof, overhead };
}
