import * as T from './vendor/three.module.min.js';
import { kit } from './scenery.js';
import { getItemCount } from '../world/entities/inventory.js';
import { pickup } from './figures.js';
import { buildInterior } from './interiors.js';

const timber = 0x6e3c26,
  walnut = 0x43271f,
  oak = 0xb36d3b,
  pale = 0xffdf9d,
  brass = 0xe59a32;
const teal = 0x267a72,
  cloth = 0xb74131,
  iron = 0x41454c,
  white = 0xfff3cc;
export const entry = { x: 0, z: 2.5 };
export const exit = { x: 0, z: 4.3 };
const aisleHalfWidth = 4.12,
  sideStart = -0.14;
export const roomFloor = (x, z) => Math.abs(x) <= 5.49 && z >= -1.22 && z <= 4.49;
export const furnishedFloor = (x, z) => roomFloor(x, z) && (z <= sideStart || Math.abs(x) <= aisleHalfWidth);

// Both visitors and residents can reach the far side of the counter via the cross-aisle.
export function indoorPath(from, to, floor) {
  const points = [{ x: to.x, z: to.z }];
  const outer = Math.abs(from.x) > aisleHalfWidth ? from : to;
  if (floor === furnishedFloor && Math.abs(outer.x) > aisleHalfWidth && Math.max(from.z, to.z) > sideStart)
    points.unshift({ x: Math.sign(outer.x) * (aisleHalfWidth - 0.18), z: -0.73 });
  return points;
}
export const stationX = (x) => (x < 0.36 ? -4 : x > 0.64 ? 4 : 0);
export const flat = () => 0;

// The furniture line is behind the visitor aisle. All three service points have
// an unobstructed approach, irrespective of the order the player visits them in.
export function roomTargets(space, nodes) {
  const targets = space.hotspots.map((ref) => ({
    kind: 'lore',
    ref,
    label: ref.prompt,
    pos: { x: stationX(ref.x), z: -1.21 },
  }));
  const door = space.portals.find((a) => a.kind === 'exit');
  targets.push({ kind: 'portal', ref: door, label: door.prompt, pos: exit });
  for (const ref of nodes.filter((n) => n.sceneId === space.id)) {
    targets.push({ kind: 'resource', ref, label: ref.prompt, pos: { x: 5.26, z: -0.94 } });
  }
  return targets;
}

function furnish(id, add, stock, turn) {
  const box = (...a) => add('box', ...a),
    pot = (...a) => add('tower', ...a),
    round = (...a) => add('pole', ...a);
  function counter(x, w = 3.1) {
    box(timber, x, 0.54, -2.78, w, 1.08, 1.92);
    for (let i = -4; i <= 4; i++)
      box(i % 2 ? 0x99512b : 0xa25d33, x + (i * w) / 9, 0.56, -1.803, w / 9 - 0.018, 0.88, 0.05);
    box(walnut, x, 0.16, -1.75, w + 0.03, 0.18, 0.12);
    box(oak, x, 1.12, -2.78, w + 0.16, 0.19, 2.13);
    box(brass, x, 1.02, -1.7, w + 0.11, 0.043, 0.035);
  }
  function bottle(x, y, z, c) {
    pot(c, x, y + 0.146, z, 0.21, 0.29, 0.21);
    round(c, x, y + 0.34, z, 0.098, 0.18, 0.098);
    round(timber, x, y + 0.443, z, 0.112, 0.06, 0.112);
    round(pale, x, y + 0.16, z, 0.203, 0.084, 0.203);
  }
  function potted(x, y, z, scale = 1) {
    pot(0xac5332, x, y + 0.22 * scale, z, 0.43 * scale, 0.44 * scale, 0.43 * scale, Math.PI);
    round(0xe28a49, x, y + 0.41 * scale, z, 0.49 * scale, 0.093 * scale, 0.49 * scale);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4;
      add(
        'leaf',
        j % 2 ? 0x518333 : 0x89ac38,
        x + Math.cos(a) * 0.165 * scale,
        y + 0.61 * scale,
        z - Math.sin(a) * 0.165 * scale,
        0.22 * scale,
        0.64 * scale,
        0.22 * scale,
        0,
        a,
        -0.68,
      );
    }
  }
  function sacks(x, z) {
    for (let i = 0; i < 4; i++) {
      const u = x + i * 0.56;
      add('leaf', i % 2 ? 0xf9d998 : 0xdfb474, u, 0.49, z, 0.77, 1.15, 0.79);
      pot(0xc89355, u, 1.01, z, 0.29, 0.24, 0.29, Math.PI);
      round(timber, u, 0.934, z, 0.29, 0.079, 0.29);
    }
  }
  if (id === 'seabreeze_inn') {
    counter(-4);
    box(teal, -4, 1.224, -2.66, 1.57, 0.023, 1.94);
    box(teal, -4, 0.798, -1.654, 1.57, 0.84, 0.03);
    box(pale, -4, 0.48, -1.623, 1.57, 0.057, 0.04);
    box(brass, -4, 0.846, -1.607, 0.34, 0.34, 0.04, 0, 0, Math.PI / 4);
    round(walnut, -3.04, 1.24, -2.19, 0.44, 0.07, 0.44);
    add('leaf', brass, -3.04, 1.34, -2.19, 0.37, 0.32, 0.37);
    round(brass, -3.04, 1.51, -2.19, 0.086, 0.077, 0.086);
    for (let i = 0; i < 4; i++) bottle(-5.24 + 0.32 * i, 1.21, -3.24, [teal, cloth, brass, teal][i]);
    for (let i = -1; i <= 1; i++) {
      const x = -4 + i * 0.5;
      stock('pole', white, x, 1.26, -2.48, 0.47, 0.065, 0.47);
      stock('leaf', brass, x, 1.37, -2.48, 0.32, 0.24, 0.32);
    }
    counter(0, 2.28);
    for (const s of [-1, 1]) {
      box(cloth, s * 0.35, 1.283, -2.42, 0.78, 0.1, 0.98, 0.22, 0, -s * 0.07);
      box(white, s * 0.35, 1.351, -2.42, 0.692, 0.09, 0.916, 0.22, 0, -s * 0.07);
      for (let i = 0; i < 4; i++)
        box(0x8c6447, s * 0.36, 1.454 - i * 0.033, -2.66 + i * 0.15, 0.45, 0.012, 0.032, 0.22);
    }
    potted(0.74, 1.22, -3.35, 0.8);
    box(timber, 4, 0.4, -3.39, 2.82, 0.62, 3.04);
    box(white, 4, 0.81, -3.39, 2.69, 0.32, 3.01);
    box(0xc7452e, 4, 1.018, -2.96, 2.73, 0.19, 2.09);
    box(pale, 4, 1.124, -2.48, 2.74, 0.044, 0.17);
    box(timber, 4, 1.24, -4.79, 2.82, 1.19, 0.16);
    for (const s of [-1, 1]) add('leaf', white, 4 + s * 0.62, 1.15, -4.14, 1.33, 0.48, 0.92, 0.16);
    potted(1.91, 0, -2.65, 1.67);
  } else if (id === 'blacksmith_shop') {
    box(0x66463c, -4, 2.55, -3.67, 1.9, 5.1, 1.83);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++)
        box((j + i) % 2 ? 0x84564a : 0x744034, -5.1 + i * 0.74, 0.15 + 0.29 * j, -2.87, 0.725, 0.276, 1.93);
    box(0x321d1b, -4, 1.99, -2.78, 2.96, 1.66, 0.2);
    for (const s of [-1, 1]) box(iron, -4 + s * 1.27, 1.99, -2.53, 0.42, 1.67, 0.74);
    pot(iron, -4, 3.21, -2.89, 3.46, 1.24, 2.21);
    for (let i = 0; i < 9; i++)
      turn(
        'cone',
        i % 2 ? 0xffb32d : 0xe54816,
        (i - 4) * 0.19,
        0.27,
        -0.04,
        0.44,
        0.67 + (i % 3) * 0.21,
        0.46,
        0,
        0,
        0.19 * Math.cos(i),
      );
    round(timber, 0, 0.54, -2.53, 1.43, 1.08, 1.43);
    for (const y of [0.25, 0.87]) round(iron, 0, y, -2.53, 1.46, 0.14, 1.46);
    box(iron, 0, 1.18, -2.55, 1.4, 0.21, 0.81);
    box(iron, 0, 1.51, -2.55, 0.73, 0.58, 0.56);
    box(0x64707f, 0, 1.87, -2.55, 1.66, 0.25, 0.84);
    add('cone', iron, -1.14, 1.83, -2.55, 0.72, 0.85, 0.62, 0, 0, Math.PI / 2);
    counter(4);
    for (let i = 0; i < 3; i++) {
      box(oak, 3.12 + i * 0.8, 1.31, -2.62, 0.11, 0.14, 1.11, 0, 0.22);
      box(iron, 3 + i * 0.8, 1.38, -3.09, 0.51, 0.34, 0.32);
      stock('box', 0xaeb9c2, 3 + i * 0.73, 1.31, -1.96, 0.59, 0.21, 0.25);
    }
  } else if (id === 'fish_market') {
    for (const x of [-4, 0, 4]) {
      counter(x);
      box(0x396867, x, 0.62, -1.73, 2.85, 0.65, 0.08);
      for (let i = 0; i < 5; i++)
        box(i % 2 ? teal : white, x + (i - 2) * 0.61, 2.98, -3.56, 0.613, 0.12, 1.82, 0.32);
      for (const s of [-1, 1]) round(timber, x + s * 1.48, 2, -3.49, 0.11, 2.02, 0.11);
      box(walnut, x, 1.255, -2.57, 2.56, 0.096, 1.35);
      for (let i = 0; i < 10; i++)
        add(
          'stone',
          i % 2 ? 0xa3d7e8 : 0xdef3fc,
          x + ((i % 5) - 2) * 0.48,
          1.37,
          -2.29 - 0.59 * Math.floor(i / 5),
          0.57,
          0.29,
          0.63,
          0,
          i,
        );
    }
    for (let i = 0; i < 4; i++) {
      const x = -4.82 + i * 0.56;
      stock('leaf', i % 2 ? 0x4984a0 : 0x6ba9b2, x, 1.53, -2.47, 0.41, 0.26, 1.01);
      stock('cone', teal, x, 1.5, -3, 0.35, 0.34, 0.26, Math.PI / 2);
      stock('stone', walnut, x - 0.09, 1.61, -2.14, 0.075, 0.074, 0.082);
    }
    box(pale, 0, 1.54, -2.46, 2.28, 0.13, 0.95);
    round(iron, 0, 1.61, -2.48, 0.74, 0.13, 0.74);
  } else if (id === 'windmill_mill') {
    counter(-4);
    counter(4);
    pot(oak, -4, 1.85, -2.78, 2.38, 1.25, 1.77, Math.PI);
    round(brass, -4, 2.46, -2.78, 2.04, 0.07, 1.53);
    round(timber, 0, 0.41, -2.86, 2.6, 0.82, 2.6);
    round(0x806f5d, 0, 1.02, -2.86, 2.43, 0.46, 2.43);
    turn('pole', 0xb0a694, 0, 0, 0, 2.34, 0.54, 2.34);
    turn('box', timber, 0, 0.35, 0, 2.94, 0.19, 0.23);
    turn('pole', timber, 0, 1.55, 0, 0.34, 3.16, 0.34);
    for (let j = 0; j < 12; j++)
      turn(
        'box',
        0x7a5d40,
        Math.cos((j * Math.PI) / 6),
        0.282,
        Math.sin((j * Math.PI) / 6),
        0.19,
        0.023,
        0.081,
        0,
        (-j * Math.PI) / 6,
      );
    for (let j = 0; j < 3; j++) stock('leaf', white, 3.24 + j * 0.76, 1.65, -2.64, 0.91, 1.12, 0.91);
    sacks(2.81, -4.4);
    sacks(-5, -4.4);
  } else {
    for (const x of [-4, 0, 4]) {
      counter(x);
      for (let j = 0; j < 5; j++) {
        potted(x - 1.07 + j * 0.535, 1.23, -3.19, 0.81 + j * 0.075);
        if (x === 0) bottle(x - 1 + j * 0.41, 1.22, -2.28, j % 2 ? teal : 0x5389b7);
        else potted(x - 1 + j * 0.49, 1.23, -2.33, 0.68);
      }
    }
    for (const x of [-1.98, 1.98]) potted(x, 0, -3.5, 1.91);
    for (let j = 0; j < 3; j++) stock('pole', 0x37cbcf, j * 0.5 - 0.5, 1.62, -2.89, 0.2, 0.57, 0.2);
  }
}

export function createRoom(space, state, library) {
  if (library) return buildInterior(space, state, library, roomTargets(space, state.resourceNodes));
  const id = space.buildingId,
    green = id === 'herb_greenhouse',
    forge = id === 'blacksmith_shop';
  const scene = new T.Scene(),
    walls = [],
    layout = kit(scene),
    add = layout.add;
  scene.background = new T.Color(green ? 0xb3cdb5 : 0x233235);
  const floor = green ? 0xbfa378 : forge ? 0x726865 : 0xb2784e;
  const beam = green ? 0x29695f : walnut;
  add('box', walnut, 0, -0.26, 0, 12.43, 0.38, 10.34);
  const panes = new T.MeshLambertMaterial({ color: 0xffffff });
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 4; j++)
      add(
        'box',
        floor + ((i * 7 + j * 5) % 4) * 0x040302,
        -4.5 + 3 * j,
        -0.058,
        -4.75 + 0.5 * i,
        2.987,
        0.116,
        0.485,
      );
  for (const [i, w] of [12, 10, 12, 10].entries()) {
    const wall = new T.Group();
    scene.add(wall);
    wall.rotation.y = (-i * Math.PI) / 2;
    wall.position.set(Math.sin((i * Math.PI) / 2) * 6, 0, -Math.cos((i * Math.PI) / 2) * 5);
    walls.push(wall);
    const parts = kit(wall, true, panes),
      panel = (...a) => parts.add('box', ...a);
    panel(green ? 0xaad8cf : forge ? 0x977563 : 0xefd29a, 0, 2.54, 0, w, 5.12, 0.18);
    for (const y of [0.26, 1.17, 4.33, 5.03]) panel(beam, 0, y, 0.11, w, 0.17, 0.18);
    for (let k = -1; k <= 1; k++) {
      const x = (k * w) / 3;
      for (const s of [-1, 1]) panel(beam, x + (s * w) / 6, 2.5, 0.16, 0.21, 5.05, 0.23);
      if (i === 2 && k === 0) {
        panel(walnut, 0, 1.53, 0.14, 2.52, 3.07, 0.24);
        panel(teal, 0, 1.47, 0.3, 2.22, 2.94, 0.15);
        for (let j = -2; j <= 2; j++) panel(0x215449, j * 0.4, 1.45, 0.38, 0.034, 2.86, 0.04);
        for (const y of [0.35, 2.56]) panel(brass, 0, y, 0.41, 2.29, 0.09, 0.046);
        parts.add('leaf', brass, -0.8, 1.41, 0.51, 0.19, 0.19, 0.19);
      } else {
        const width = green ? w / 3 - 0.32 : 2.08;
        panel(beam, x, 2.82, 0.132, width + 0.18, 2.35, 0.19);
        panel(0x376275, x, 2.82, 0.24, width, 2.15, 0.1);
        panel(pale, x, 2.82, 0.32, 0.075, 2.14, 0.065);
        for (const y of [2.53, 3.26]) panel(pale, x, y, 0.32, width, 0.064, 0.07);
        panel(oak, x, 1.65, 0.27, width + 0.31, 0.16, 0.51);
        if (!green)
          for (const s of [-1, 1])
            panel(
              forge ? iron : id === 'fish_market' ? teal : cloth,
              x + s * 0.99,
              2.86,
              0.42,
              0.33,
              2.31,
              0.15,
              0,
              0,
              -s * 0.067,
            );
      }
    }
    parts.finish();
  }
  for (const s of [-1, 1]) {
    for (const y of [4.56, 4.94]) add('box', beam, s * 2.06, y, 0, 0.19, 0.21, 10.13);
    add('pole', beam, s * 2.07, 3.99, -2.1, 0.048, 1.05, 0.048);
    add('pole', brass, s * 2.07, 3.45, -2.1, 0.54, 0.13, 0.54);
    add('tower', pale, s * 2.07, 3.14, -2.1, 0.45, 0.52, 0.45);
    add('pole', brass, s * 2.07, 2.86, -2.1, 0.49, 0.1, 0.49);
  }
  const rug = {
    seabreeze_inn: cloth,
    blacksmith_shop: 0x5f524b,
    windmill_mill: 0xc68332,
    fish_market: 0x23516c,
    herb_greenhouse: 0x498249,
  }[id];
  add('box', rug, 0, 0.012, 1.11, 4.17, 0.023, 4.06);
  for (const s of [-1, 1]) {
    add('box', pale, s * 1.94, 0.027, 1.11, 0.054, 0.008, 3.84);
    add('box', pale, 0, 0.027, 1.11 + s * 1.86, 3.91, 0.008, 0.064);
    for (let j = -4; j <= 4; j++)
      add('box', pale, 0.382 * j, 0.028, 1.11 + s * 1.63, 0.137, 0.011, 0.137, 0, Math.PI / 4);
  }
  add('box', oak, 0, 0.021, 4.37, 2.54, 0.039, 0.96);
  for (const s of [-1, 1]) add('box', white, s * 0.147, 0.047, 4.33, 0.114, 0.013, 0.54, 0, -s * 0.74);
  // Repeated floor inlays distinguish the workshops from the guest rooms.
  if (id === 'fish_market') {
    for (let j = -4; j <= 4; j++) {
      add('leaf', 0x8dcabf, j * 0.36, 0.047, 1.1, 0.37, 0.027, 0.17, 0, 0, 0.02);
      add('leaf', 0xffffff, j * 0.36, 0.047, 0.72, 0.37, 0.027, 0.17, 0, 0, 0.02);
    }
  } else if (id === 'windmill_mill' || forge) {
    for (let i = 0; i < (forge ? 12 : 4); i++) {
      const a = (i * Math.PI) / (forge ? 6 : 2);
      add(
        'box',
        pale,
        0.68 * Math.cos(a),
        0.045,
        1.11 + 0.68 * Math.sin(a),
        forge ? 0.36 : 1.22,
        0.014,
        forge ? 0.21 : 0.38,
        0,
        -a,
      );
    }
  } else if (green) {
    for (let i = -3; i <= 3; i++)
      for (const side of [-1, 1])
        add('leaf', pale, i * 0.36, 0.048, 1.11 + side * 0.21, 0.29, 0.029, 0.51, 0, -side * 0.52);
  }
  const stock = new T.Group(),
    motion = new T.Group(),
    goods = kit(stock),
    moving = kit(motion);
  scene.add(stock, motion);
  furnish(id, add, goods.add, moving.add);
  layout.finish();
  goods.finish();
  moving.finish();
  motion.position.set(forge ? -4 : 0, forge ? 1.15 : 1.54, forge ? -2.44 : -2.86);
  // Day and night share the room lights. The panes follow the outside time.
  const ambient = new T.HemisphereLight(0xfff7df, 0xffcca0, 1.42);
  const sun = new T.DirectionalLight(0xffedba, 1.86);
  sun.position.set(-4, 9, 4);
  const lamps = new T.PointLight(0xffac58, 19, 11, 1.65);
  lamps.position.set(0, 3.85, -1.8);
  scene.add(ambient, sun, lamps);
  if (forge) {
    const fire = new T.PointLight(0xff5e1b, 7, 4);
    fire.position.set(-4, 1.81, -1.89);
    scene.add(fire);
  }
  const targets = roomTargets(space, state.resourceNodes);
  for (const t of targets)
    if (t.kind === 'resource') {
      t.model = pickup(t.ref);
      t.model.position.set(t.pos.x, 1.24, -2.12);
      scene.add(t.model);
    }
  function light(camera, dt) {
    const { x, z } = camera.position;
    walls[0].visible = z > -4.6;
    walls[1].visible = x < 5.55;
    walls[2].visible = z < 4.6;
    walls[3].visible = x > -5.55;
    const night = state.timeIndex === 2;
    panes.emissive.set(night ? 0x07172d : state.timeIndex === 1 ? 0xf28953 : 0x76c5ef);
    ambient.intensity = night ? 0.84 : 1.42;
    sun.intensity = night ? 0.48 : 1.86;
    lamps.intensity = night ? 32 : 18;
    if (space.stockDisplay)
      stock.visible = getItemCount(state.inventories.buildings[id], space.stockDisplay.item) > 0;
    if (forge)
      motion.scale.y = 0.86 + 0.19 * Math.sin(state.elapsed * 13) + 0.13 * Math.sin(state.elapsed * 7);
    else if (state.productionJobs.some((j) => j.buildingId === id && j.status !== 'blocked'))
      motion.rotation.y += dt * 1.75;
  }
  return { scene, targets, light };
}
