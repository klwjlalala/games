// Local coordinates are measured from the centre of each existing collision footprint.
// Doors stay on +Z, even when we turn the roof ridge through 90 degrees.
import * as T from './vendor/three.module.min.js';
import { cottage, fishStalls, cargoLoft } from './frontage.js';
import { height, arches, buildings } from './land.js';

const pi = Math.PI;
const teal = { MI_RoundTiles: new T.Color(0.095, 0.93, 1.45) };
const rust = { MI_RoundTiles: 0xffab72 };
const greenWood = { MI_WoodTrim: new T.Color(0.34, 1.23, 1.18) };
const blueWood = { MI_WoodTrim: new T.Color(0.42, 0.88, 1.76) };

export const modular = new Set(['home', 'fish_market', 'port_warehouse', 'herb_greenhouse', 'horn_shop', 'well']);

// Reuse the kit's original stone texture on the cylindrical silhouettes.
function masonry(parent, library, x, y, z, r, h, taper, tint) {
  const source = library.parts.get('Floor_UnevenBrick').material;
  const material = source.clone();
  material.color.set(tint);
  material.side = T.FrontSide;
  const geometry = new T.CylinderGeometry(r * taper, r, h, 28);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * Math.max(2, Math.round(r * 2.2)), (uv.getY(i) * h) / 2.7);
  const mesh = new T.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(x, y + h / 2, z);
  parent.add(mesh);
}

export function townscape(parent, library, place, world, add, sign) {
  function prop(name, x, z, scale, angle = 0, w = 0, d = w) {
    place(name, x, height(x, z) - 0.035, z, angle, scale);
    if (w) world.block(x, z, w, d, 1.4);
  }
  for (const [id, x, z, w, d, roof] of buildings) {
    if (id === 'seabreeze_inn' || id === 'blacksmith_shop') continue;
    const Y = height(x, z + d / 2) + 0.025;
    const front = d / 2;
    const part = (name, u, v, b, ...a) => place(name, x + u, Y + v, z + b, ...a);
    const shape = (type, c, u, v, b, ...a) => add(type, c, x + u, Y + v, z + b, ...a);
    const box = (...a) => shape('box', ...a);
    const market = id === 'fish_market',
      warehouse = id === 'port_warehouse',
      mill = id === 'windmill_mill';
    function door(scale = 1) {
      part('DoorFrame_Round_WoodDark', 0, 0, front, 0, scale, 1, 1);
      part('Door_2_Round', -0.51 * scale, 0, front - 0.055, 0, scale, 1, 1, greenWood);
    }
    function awning(width, color, level, depth = 1.35) {
      for (let j = -7; j <= 7; j++) {
        const c = j % 2 ? color : 0xffedc6,
          u = (j * width) / 15;
        box(c, u, level, front + depth * 0.46, width / 15 + 0.008, 0.09, depth, 0.25);
        box(c, u, level - depth * 0.13, front + depth * 0.92, width / 15 + 0.008, 0.16, 0.09);
        shape(
          'pole',
          c,
          u,
          level - depth * 0.13 - 0.08,
          front + depth * 0.92,
          width / 15,
          0.09,
          width / 15,
          pi / 2,
        );
      }
    }
    if (mill || id === 'beacon') {
      const h = mill ? 11 : 13;
      const y = height(x, z);
      masonry(parent, library, x, y - 2, z, w / 2, h + 2, 0.73, mill ? 0xffe8cb : 0xfff9ee);
      place(
        'Roof_Tower_RoundTiles',
        x,
        y + h + (mill ? 0 : 2.19),
        z,
        0,
        mill ? 1.04 : 0.69,
        mill ? 0.6 : 0.3,
        mill ? 1.04 : 0.69,
        rust,
      );
      door(1.24);
      for (let i = 0; i < 8; i++) {
        const a = (pi * i) / 4;
        const r = mill ? 2.59 : 1.72;
        for (const level of [3.1, 6.32]) {
          if (!mill && level > 6) continue;
          const radius = r - (level > 6 ? 0.19 : 0);
          place(
            'Window_Wide_Round1',
            x + Math.sin(a) * radius,
            y + level,
            z + Math.cos(a) * radius,
            a,
            0.78,
            0.87,
            1,
          );
        }
        const deck = mill ? 3.09 : 2.19;
        place(
          'Balcony_Cross_Straight',
          x + Math.sin(a) * (deck - 1),
          y + h,
          z + Math.cos(a) * (deck - 1),
          a,
          deck * 0.417,
          0.92,
          1,
        );
      }
      if (mill) {
        shape('pole', 0x583921, 0, y - Y + h - 0.1, 0, 6.7, 0.28, 6.7);
        for (const s of [-1, 1]) part('banner_red', s * 1.58, 3.27, 1.87, s * 0.61, 0.76);
        prop('wheelbarrow', x - 3.8, z + 2.23, 4.55, -0.16, 1.2, 2.14);
        prop('sack', x + 2.61, z + 3.44, 6.7, 0.79, 0.65, 0.89);
      }
      continue;
    }
    if (id === 'well') {
      masonry(parent, library, x, Y - 1, z, 1.2, 1.95, 1, 0xf8d8b9);
      shape('pole', 0x4d989f, 0, 0.99, 0, 2.22, 0.07, 2.22);
      for (const s of [-1, 1]) part('Corner_Exterior_Wood', s * 1.04, 0.72, 0, 0, 1, 0.78, 1);
      part('Roof_RoundTiles_4x4', 0, 3.07, 0, pi / 2, 0.56, 0.39, 0.61, teal);
      shape('pole', 0x87542f, 0, 2.15, 0, 0.21, 2.74, 0.21, 0, 0, pi / 2);
      shape('pole', 0xd49354, 0, 1.86, 0, 0.055, 0.6, 0.055);
      for (let j = 0; j < 16; j++) {
        const a = j * pi / 8;
        box(j % 2 ? 0xcfae89 : 0xe8cfaa, 1.092 * Math.sin(a), 1.006,
          1.092 * Math.cos(a), 0.414, 0.171, 0.355, 0, a);
      }
      for (let i = -4; i <= 4; i++)
        shape('pole', 0xdfae62, i * 0.054, 2.15, 0, 0.288, 0.046, 0.288, 0, 0, pi / 2);
      shape('pole', 0x473426, 1.291, 2.15, 0, 0.391, 0.134, 0.391, 0, 0, pi / 2);
      box(0x553120, 1.382, 1.947, 0, 0.089, 0.496, 0.107);
      shape('pole', 0xca8539, 1.523, 1.743, 0, 0.105, 0.34, 0.105, 0, 0, pi / 2);
      part('bucket_water', 0, 1.07, 0, 0, 4.4);
      part('Prop_Vine4', -1, 2.82, 0.05, 0, 0.73);
      continue;
    }
    if (modular.has(id)) sign(parent, add, id, x, Y, z + front, w, id !== 'horn_shop');
    if (id === 'horn_shop') {
      for (const s of [-1, 1]) for (const end of [-1, 1]) part('Corner_Exterior_Wood', s * 2.3, 0, end * 1.18);
      for (let i = -2; i <= 2; i++) {
        part('Prop_Crate', i, 0.01, 0.64, 0, 0.9);
        part('crate_long_C', i, 0.96, 0.64, 0, 2.36);
        for (let k = -2; k <= 2; k++)
          shape('leaf', [0xda4630, 0xeeb232, 0x81ac41][(i + 2) % 3], i + 0.16 * k, 1.43, 0.71, 0.24, 0.25, 0.26);
      }
      part('Roof_RoundTiles_4x4', 0, 3.1, 0, pi / 2, 0.74, 0.49, 1.28, rust);
      awning(5.17, 0xd86e35, 3.26, 0.94);
      part('barrel_large', -1.48, 0, -0.69, 0, 0.67);
      part('barrel_small_stack', 1.1, 0, -0.67, 0, 0.88);
      continue;
    }
    box(0x795d4a, 0, -0.84, 0, w + 0.08, 1.71, d + 0.08);
    if (id === 'herb_greenhouse') {
      // Glazed bays are translucent. The planting benches are visible from both sides.
      const panes = new T.MeshPhysicalMaterial({
        color: 0x74dace,
        transparent: true,
        opacity: 0.36,
        roughness: 0.33,
        depthWrite: false,
        side: T.DoubleSide,
      });
      const frame = 0x235950;
      function pane(u, y, b, sx, sy, angle, tilt = 0) {
        const panel = new T.Mesh(new T.PlaneGeometry(sx, sy), panes);
        panel.position.set(x + u, Y + y, z + b);
        panel.rotation.set(tilt, angle, 0);
        parent.add(panel);
      }
      box(frame, 0, 0.37, 0, w, 0.74, d);
      for (const s of [-1, 1]) {
        pane(s * 2.72, 2, front, 3.56, 3.66, 0);
        if (s === 1) pane(0, 2, -front, w, 3.66, pi);
        pane((s * w) / 2, 2, 0, d, 3.66, (s * pi) / 2);
        pane(0, 4.57, s * 1.5, w, 3.36, 0, -s * 1.107);
        for (let i = -3; i <= 3; i++) box(frame, (s * w) / 2, 2, i, 0.11, 3.9, 0.125);
        for (const y of [0.75, 2.56, 3.82]) {
          box(frame, 0, y, front * s, w, 0.14, 0.14);
          box(frame, (s * w) / 2, y, 0, 0.14, 0.14, d);
        }
        for (let i = -4; i <= 4; i++) {
          box(frame, i * 1.11, 2, s * front, 0.117, 3.76, 0.126);
          box(frame, i * 1.11, 4.57, s * 1.5, 0.124, 0.135, 3.47, s * 0.464);
        }
        for (let j = -3; j <= 3; j++) {
          const u = s * 2.9 + 0.37 * Math.sin(j * 3.84);
          part('waterplant_B', u, 0.99, j * 0.69, 0, 7.4 + Math.cos(j) * 2.31);
          shape('leaf', j % 2 ? 0xf6ae46 : 0xe681af, u, 2.18, j * 0.69, 0.44, 0.53, 0.45);
        }
        box(0x8d5836, s * 2.91, 0.87, 0, 1.93, 0.33, 5.3);
        part('Prop_Vine1', s * 4.07, 3.72, 3.15, 0, 1.13);
      }
      box(frame, 0, 5.34, 0, w + 0.23, 0.17, 0.18);
      box(frame, 0, 1.82, front - 0.3, 2.14, 3.59, 0.24);
      door(1.3);
      continue;
    }
    // Shared half-timbered bays. Narrow cottages face the street gable-first.
    const lengthwise = w >= 8,
      stone = warehouse || roof === 0x43868b;
    const levels = !market && !warehouse && (x === 0 || x === 10 || x === -52) ? 2 : 1;
    const color =
      market || roof === 0x42858c || roof === 0x43868b
        ? teal
        : warehouse
          ? { MI_RoundTiles: new T.Color(0.17, 0.47, 0.74) }
          : roof === 0xde843b
            ? { MI_RoundTiles: 0xffcb6b }
            : rust;
    const top = 3 * levels;
    const bays = lengthwise ? 5 : 3;
    box(0x35251e, 0, top / 2, 0, w - 0.72, top, d - 0.72);
    for (let i = 0; i < 4; i++) {
      const a = (i * pi) / 2,
        face = i % 2 === 0,
        count = face ? bays : 3;
      const span = (face ? w : d) / count / 2,
        offset = (face ? d : w) / 2;
      for (let row = 0; row < levels; row++)
        for (let j = 0; j < count; j++) {
          const k = j - (count - 1) / 2;
          const u = 2 * k * span;
          const wall = (name, palette) =>
            part(
              name,
              Math.cos(a) * u + Math.sin(a) * offset,
              row * 3,
              Math.cos(a) * offset - Math.sin(a) * u,
              a,
              span,
              1,
              1,
              palette,
            );
          const type = stone ? 'Wall_UnevenBrick_' : 'Wall_Plaster_';
          if (i === 0 && !k && !row) {
            wall(type + 'Door_Round');
            door(span);
          } else if ((face && Math.abs(k) === 1) || (!face && !k) || (i === 0 && !k)) {
            wall(type + 'Window_Wide_Round');
            wall('Window_Wide_Round1', { MI_WindowGlass: market ? 0x74b8c4 : 0x55818a });
            if (!warehouse && k) wall('WindowShutters_Wide_Round_Open', market ? blueWood : greenWood);
          } else wall(type + (stone ? 'Straight' : k < 0 ? 'Straight_L' : 'Straight_R'));
        }
    }
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) part('Corner_Exterior_Wood', (s * w) / 2, 0, (e * d) / 2, 0, 1, levels, 1);
      if (lengthwise) part('Roof_Front_Brick6', (s * w) / 2, top, 0, (s * pi) / 2, d / 6, 0.8, 1);
      else part('Roof_Front_Brick6', 0, top, s * front, s > 0 ? 0 : pi, w / 6, 0.82, 1);
    }
    if (lengthwise) part('Roof_RoundTiles_6x10', 0, top, 0, pi / 2, d / 6, 0.8, w / 10, color);
    else part('Roof_RoundTiles_6x6', 0, top, 0, 0, w / 6, 0.82, d / 6, color);
    if (market) {
      fishStalls(shape, front);
      awning(w + 0.22, 0x197781, 2.94, 1.53);
      for (const s of [-1, 1]) {
        part('Roof_Dormer_RoundTile', s * 2.18, top + 0.38, 1.32, -pi / 2, 0.8, 0.78, 0.85, color);
        part('banner_patternA_blue', s * 3.74, 0.23, front - 0.2, 0, 0.68);
        prop('barrel_large', x + s * 3.85, z + front + 0.78, 0.57, 0.13, 1.04);
        world.block(x + s * 2.218, z + front + 0.684, 1.923, 0.951, 1.01);
      }
    } else if (warehouse) {
      cargoLoft(shape, front);
      part('Roof_Wooden_2x1', 0, 3.45, front, 0, 1.55, 0.85, 1);
      prop('crates_stacked', x + 2.8, z + front + 0.77, 0.76, 0, 1.6, 1.63);
      prop('barrel_small_stack', x - 2.67, z + front + 0.56, 0.81, 0, 1.49, 0.86);
    } else {
      cottage(shape, w, front, levels, roof === 0xde843b ? 2 : stone || roof === 0x42858c ? 1 : 0);
      part('Prop_Chimney', -1.38, top + 1.02, -0.91);
      part('Prop_Vine2', w / 2 - 0.45, top - 0.2, front + 0.13);
      if (lengthwise) part('Roof_Dormer_RoundTile', 0, top + 0.33, 1.11, -pi / 2, 0.83, 0.81, 0.94, color);
    }
  }
  for (const [x, z, w] of arches) {
    for (const s of [-1, 1]) {
      place('Prop_Vine1', x + s * w * 0.5, height(x, z) + w * 0.55, z + 0.67, 0, 1.27);
      place('waterplant_B', x + s * (w * 0.5 + 0.43), height(x, z), z + 0.45, s, 4);
    }
  }
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) place('Floor_WoodLight', 52 + s, 1.31, 19 + i * 2);
  for (const s of [-1, 1]) prop('barrel_large', 52 + s * 1.37, 20, 0.51, 0, 0.91);
}
