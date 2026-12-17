import * as T from './vendor/three.module.min.js';
import { buildings, height } from './land.js';
import { forgeTools } from './frontage.js';
import { townscape } from './town.js';

const pi = Math.PI;
export const streetIds = new Set(['seabreeze_inn', 'blacksmith_shop']);

export function street(scene, library, world, place, add, sign) {
  const district = new T.Group();
  district.name = 'Inn Street';
  townscape(district, library, place, world, add, sign);
  const red = { MI_RoundTiles: 0xffb38b };
  const slate = { MI_RoundTiles: new T.Color(0.13, 0.68, 1.34) };
  const sea = { MI_WoodTrim: new T.Color(0.43, 1.29, 1.38) };
  function build([id, x, z, width, depth]) {
    const inn = id === 'seabreeze_inn';
    const base = height(x, z + depth / 2) + 0.045;
    const levels = inn ? 2 : 1;
    const span = inn ? 1 : width / 6;
    const top = levels * 3;
    const tone = inn ? red : slate;
    const part = (name, u, v, w, ...args) => place(name, x + u, base + v, z + w, ...args);
    const box = (color, u, v, w, ...args) => add('box', color, x + u, base + v, z + w, ...args);
    box(0x796455, 0, -0.8, 0, width + 0.03, 1.62, depth + 0.03);
    box(0x3e2619, 0, top / 2, 0, width - 0.7, top, depth - 0.7);
    function flowers(u, v, w, len) {
      box(0x285557, u, v, w, len, 0.28, 0.47);
      box(0x458072, u, v + 0.13, w, len + 0.06, 0.07, 0.52);
      for (let i = 0; i < len * 7; i++) {
        const px = x + u + i * 0.143 - len / 2 + 0.08,
          py = base + v + 0.22 + Math.sin(i * 6.89) * 0.06;
        add('leaf', i % 2 ? 0x688736 : 0x406937, px, py, z + w + 0.13, 0.39, 0.31, 0.48, 0, i);
        add(
          'stone',
          [0xff6842, 0xffdf9b, 0xff9588, 0xc8372f][i % 4],
          px,
          py + 0.1,
          z + w + 0.31,
          0.19,
          0.19,
          0.21,
          0,
          i,
        );
      }
    }
    // Run each wall in local coordinates, positive Z facing out.
    function side(angle, count, scale, offset, front, back) {
      for (let floor = 0; floor < levels; floor++) {
        for (let i = 0; i < count; i++) {
          const k = i - (count - 1) / 2;
          const u = 2 * k * scale,
            y = floor * 3;
          const wall = (name, dz = 0, dx = 0, palette) => {
            const a = (u + dx * scale) * Math.cos(angle) + (offset + dz) * Math.sin(angle);
            const b = (offset + dz) * Math.cos(angle) - (u + dx * scale) * Math.sin(angle);
            part(name, a, y, b, angle, scale, 1, 1, palette);
          };
          const style = inn ? 'Wall_Plaster_' : 'Wall_UnevenBrick_';
          if (front && !k && !floor) {
            wall(style + 'Door_Round');
            wall(inn ? 'DoorFrame_Round_WoodDark' : 'DoorFrame_Round_Brick');
            wall(inn ? 'Door_2_Round' : 'Door_8_Round', -0.08, -0.51, inn ? sea : undefined);
          } else if (
            (front && (inn ? Math.abs(k) === 1 || (floor && !k) : k !== 0)) ||
            (back && Math.abs(k) === 1) ||
            (!front && !back && k === 0)
          ) {
            wall(style + 'Window_Wide_Round');
            wall('Window_Wide_Round1', 0, 0, { MI_WindowGlass: inn ? 0x67959a : 0xf89d51 });
            if (inn && (!front || k)) wall('WindowShutters_Wide_Round_Open', 0, 0, sea);
          } else {
            wall(style + (inn ? (floor ? (k < 0 ? 'Straight_L' : 'Straight_R') : 'WoodGrid') : 'Straight'));
          }
        }
      }
    }
    side(0, inn ? 5 : 3, span, 3, true, false);
    side(pi, inn ? 5 : 3, span, 3, false, true);
    for (const s of [-1, 1]) {
      side((s * pi) / 2, 3, 1, width / 2, false, false);
      for (const end of [-1, 1]) part('Corner_Exterior_Wood', (s * width) / 2, 0, end * 3, 0, 1, levels, 1);
    }
    if (inn) {
      part('Roof_RoundTiles_6x10', 0, top, 0, pi / 2, 1, 0.91, 1, tone);
      for (const s of [-1, 1]) {
        part('Roof_Front_Brick6', s * 5, top, 0, (s * pi) / 2, 1, 0.91, 1);
        part('Roof_Dormer_RoundTile', s * 3.33, top + 0.43, 1.2, -pi / 2, 0.93, 0.88, 0.93, tone);
      }
      part('Roof_RoundTiles_4x4', 0, top, 1.35, 0, 0.84, 0.94, 1, tone);
      part('Roof_Front_Brick4', 0, top, 3.35, 0, 0.84, 0.94, 1);
      box(0x643821, 0, 3.07, 3.6, 6.33, 0.21, 1.47);
      for (const u of [-2, 0, 2]) part('Balcony_Cross_Straight', u, 3.1, 3.27);
      for (const s of [-1, 1]) {
        part('Balcony_Cross_Straight', s * 2, 3.1, 3.61, (s * pi) / 2, 0.64, 1, 1);
        part('Prop_Vine1', s * 4.47, 5.8, 3.16, 0, 1.22);
        part('Prop_Vine4', s * 2.22, 3.5, 4.4, 0, 0.74);
      }
      part('Prop_Chimney', -3.28, 8.58, -0.72);
      for (const s of [-1, 1]) {
        flowers(s * 2, 0.8, 3.37, 1.66);
        flowers(s * 1.94, 4.09, 4.32, 1.88);
        box(0x60371f, s * 3.04, 1.46, 4.06, 0.17, 3.25, 0.19);
        box(0x60371f, s * 2.78, 2.71, 4.06, 0.15, 0.86, 0.17, 0, 0, -s * 0.79);
        world.block(x + s * 3.04, z + 4.06, 0.21, 0.21, 3.3);
        for (let n = -5; n <= 5; n++) {
          const color = n % 2 ? 0xeee0bc : 0xb83423;
          const bx = s * 2 + n * 0.19;
          box(color, bx, 2.79, 3.64, 0.194, 0.076, 1.24, 0.37);
          box(color, bx, 2.47, 4.2, 0.194, 0.22, 0.082);
          add('pole', color, x + bx, base + 2.37, z + 4.2, 0.19, 0.082, 0.19, pi / 2);
        }
      }
    } else {
      part('Roof_RoundTiles_6x6', 0, top, 0, 0, span, 1, 1, tone);
      for (const s of [-1, 1]) part('Roof_Front_Brick6', 0, top, s * 3, s < 0 ? pi : 0, span, 1, 1);
      part('Prop_Chimney2', -1.61, 5.59, -0.46, 0, 1.34);
      part('Prop_Chimney2', -1.61, 3, -0.46, 0, 1.31);
      for (const s of [-1, 1]) {
        box(0x4f311b, s * 1.43, 1.79, 3.6, 0.14, 3.89, 0.15);
        world.block(x + s * 1.43, z + 3.6, 0.15, 0.15, 3.95);
      }
      part('Roof_Wooden_2x1', 0, 3.4, 3, 0, 1.57, 0.78, 0.93);
      forgeTools((type, c, u, v, b, ...args) => add(type, c, x + u, base + v, z + b, ...args), 3);
      world.block(x - 1.65, z + 3.36, 1.01, 0.73, 0.76);
      part('Prop_Vine2', -3.04, 2.85, 3.18);
    }
    sign(district, add, id, x, base, z + 3, width, true);
    for (const s of [-1, 1]) {
      const px = x + s * (width / 2 - 0.64),
        pz = z + 3.6;
      const py = height(px, pz);
      place('Prop_Crate', px, py - 0.05, pz, s * 0.17, 0.89);
      world.block(px, pz, 0.95, 0.95, 1.2);
      if (!inn && s > 0) place('Prop_Crate', px, py + 0.89, pz, -0.13, 0.65);
    }
  }
  for (const building of buildings) if (streetIds.has(building[0])) build(building);
  const cart = { x: -34.47, z: -39.22 };
  place('Prop_Wagon', cart.x, height(cart.x, cart.z), cart.z, 0.12, 0.84);
  world.block(cart.x - 0.13, cart.z - 0.93, 1.63, 3.4, 1.5);
  // A rope between the two buildings, with a shallow hanging curve.
  const curve = (t) =>
    new T.Vector3(-36.14 + t * 4.12, 16.68 - 0.89 * t - 0.84 * Math.sin(t * pi), -42.96 + t * 0.98);
  const cord = new T.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => curve(i / 8)));
  district.add(new T.Mesh(new T.TubeGeometry(cord, 20, 0.023, 6), new T.MeshLambertMaterial({ color: 0x493120 })));
  const verts = [],
    colors = [];
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9,
      c = new T.Color([0xbd4634, 0xffdf92, 0x317f82][i % 3]);
    const tip = curve(t);
    tip.y -= 0.49;
    tip.z += 0.09;
    for (const pt of [curve(t - 0.045), curve(t + 0.045), tip]) {
      verts.push(...pt.toArray());
      colors.push(...c.toArray());
    }
  }
  const cloth = new T.BufferGeometry();
  cloth.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  cloth.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  cloth.computeVertexNormals();
  const flags = new T.Mesh(cloth, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  district.add(flags);
  const smoke = Array.from({ length: 9 }, () => {
    const puff = new T.Mesh(
      new T.IcosahedronGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: 0xc2b6a4,
        transparent: true,
        depthWrite: false,
      }),
    );
    district.add(puff);
    return puff;
  });
  const flue = height(-29, -42) + 9.51;

  scene.add(district);
  return {
    update(time, p) {
      // Keep distant roofs in the skyline. Only update fine motion near the street.
      const nearby = Math.hypot(p.x + 36, p.z + 43) < 62;
      flags.visible = nearby;
      smoke.forEach((puff, i) => {
        puff.visible = nearby;
        if (!nearby) return;
        const f = (time * 0.21 + i / smoke.length) % 1;
        puff.position.set(-30.61 + f * f * 2.67, flue + f * 3.32, -45.46 + f * 0.43);
        puff.scale.setScalar(0.22 + 0.57 * f);
        puff.material.opacity = 0.33 * (1 - f);
      });
      if (!nearby) return;
      for (let i = 0; i < 9; i++)
        cloth.attributes.position.setZ(i * 3 + 2, verts[i * 9 + 8] + 0.15 * Math.sin(3 * time + 0.78 * i));
      cloth.attributes.position.needsUpdate = true;
    },
  };
}
