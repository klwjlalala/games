// One unit is a metre. The illustrated map is north-up, as is negative Z here.
import { OUTDOOR_SPACES } from '../world/definitions/spaces.js';
import { SPACE_CONNECTIONS } from '../world/definitions/connections.js';
import { across, along, bankDistance, crossings, deckY, relief, spanAt } from './watershed.js';

export const project = (u, v) => ({ x: (u - 0.5) * 200, z: (v - 0.58) * 140 });
export const centers = Object.fromEntries(OUTDOOR_SPACES.map(({ id, mapPosition: p }) => [id, project(p.x, p.y)]));
export const roads = SPACE_CONNECTIONS.map((edge) => [
  centers[edge.from.spaceId],
  ...edge.mapWaypoints.map(([u, v]) => project(u, v)),
  centers[edge.to.spaceId],
]);
export const bridges = crossings(roads);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function district(p) {
  return OUTDOOR_SPACES.reduce((best, s) =>
    distance(p, centers[s.id]) < distance(p, centers[best.id]) ? s : best,
  ).id;
}

export const shore = (x) => 34 - 0.16 * x + 2.3 * Math.sin(x * 0.13) + 1.2 * Math.sin(x * 0.27);
export function baseHeight(x, z) {
  const d = shore(x) - z;
  const ridge = Math.exp(-((x - 23) ** 2 + (z + 49) ** 2) / 1300);
  const base =
    5 -
    0.132 * z +
    ridge * 8 +
    Math.sin(x * 0.11) * Math.sin(z * 0.15) * 1.05 +
    0.4 * Math.sin(z * 0.23 + x * 0.19) +
    0.16 * Math.sin(x * 0.46 - z * 0.22);
  const t = clamp((d - 3) / 19, 0, 1);
  const coast = Math.min(d * 0.2, 1.35);
  return coast + (base - coast) * t * t * (3 - 2 * t);
}
export const height = (x, z) => relief(x, z, baseHeight(x, z), bridges);
export const pier = (x, z) => Math.abs(x - 52) < 2.05 && z > 18 && z < 39;
export function ground(x, z) {
  const b = spanAt(bridges, x, z);
  if (b) return deckY(b, along(b, x, z));
  return pier(x, z) ? Math.max(height(x, z), 1.32) : height(x, z);
}
export function roadDistance(x, z) {
  let best = 1e6;
  for (const line of roads)
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        dx = b.x - a.x,
        dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      best = Math.min(best, (x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2);
    }
  return Math.sqrt(best);
}

export const buildings = [
  // ID, centre, width, depth, roof
  ['seabreeze_inn', -41, -46, 10, 6, 0xbc5036],
  ['blacksmith_shop', -29, -45, 7, 6, 0x735057],
  ['windmill_mill', 20, -49, 6, 6],
  ['herb_greenhouse', 33, -47, 9, 6],
  ['fish_market', 52, 6, 9, 6, 0xd36a37],
  ['port_warehouse', 63, 10, 7, 5, 0x477c79],
  ['horn_shop', -7, -3, 5, 3],
  ['well', 3, 3, 2.3, 2.3],
  ['beacon', 65, 18, 4, 4],
  ['home', 0, -10, 8, 5, 0xbf5231],
  ['home', -10, -12, 7, 6, 0xde843b],
  ['home', 7, -17, 6, 5, 0x43868b],
  ['home', 10, 6, 6, 5, 0xb14f36],
  ['home', -52, -38, 7, 5, 0x42858c],
  ['home', 41, 4, 6, 5, 0xaf5335],
  ['home', -15, 5, 7, 5, 0xc25732],
];
export const doors = Object.fromEntries(
  buildings.map(([id, x, z, , depth]) => [id, { x, z: z + depth / 2 + 1.15 }]),
);
export const resources = {
  f1: [-63, 17],
  f2: [-54, 24],
  f3: [-48, 18],
  pasture_wool_01: [40, -38],
  pasture_wool_02: [37, -33],
  pier_fish_trap_01: [53, 32],
  hill_wheat_plot_01: [29, -38],
  hill_wheat_plot_02: [33, -35],
  blacksmith_iron_crate_01: [-25, -39],
  blacksmith_timber_stack_01: [-22, -41],
};
export const arches = [
  [-60, 16, 5.6],
  [-66, 16, 3.4],
];

export function landscape() {
  const blocks = [];
  function block(x, z, w, d, h) {
    blocks.push({ x, z, w: w / 2, d: d / 2, top: height(x, z) + h });
  }
  for (const [id, x, z, w, d] of buildings) block(x, z, w, d, id === 'beacon' || id === 'windmill_mill' ? 14 : 7);
  for (const [x, z, w] of arches) for (const s of [-1, 1]) block(x + (s * w) / 2, z, 1.1, 1.2, 5);
  function free(x, z, r = 0.38, y = -Infinity) {
    return !blocks.some((b) => y < b.top && Math.abs(x - b.x) < b.w + r && Math.abs(z - b.z) < b.d + r);
  }
  function walkable(x, z) {
    // The shallows are fordable. Keep feet off the waterfall and the handrails.
    if (z > -13.5 && z < -10.5 && bankDistance(x, z) < 1.1) return false;
    const b = spanAt(bridges, x, z, 0.42);
    if (b && Math.abs(along(b, x, z)) < b.half - 0.15 && Math.abs(across(b, x, z)) > b.width - 0.42)
      return false;
    return Math.abs(x) < 89 && z > -70 && z < 54 && ground(x, z) > 0.09 && free(x, z);
  }
  // Breadth-first search on a metre grid. The same obstacles constrain manual movement.
  function path(from, to) {
    const key = (x, z) => (z + 71) * 181 + x + 90;
    const decode = (k) => ({ x: (k % 181) - 90, z: Math.floor(k / 181) - 71 });
    const prev = new Int32Array(181 * 127).fill(-1);
    const queue = [];
    const sx = Math.round(from.x),
      sz = Math.round(from.z);
    for (let x = sx - 1; x <= sx + 1; x++)
      for (let z = sz - 1; z <= sz + 1; z++) {
        if (!walkable(x, z) || !walkable((from.x + x) / 2, (from.z + z) / 2)) continue;
        const k = key(x, z);
        prev[k] = k;
        queue.push(k);
      }
    let end,
      nearest = Infinity;
    for (let i = 0; i < queue.length; i++) {
      const k = queue[i],
        p = decode(k),
        d = distance(p, to);
      if (d < nearest) {
        nearest = d;
        end = k;
      }
      if (d < 0.72) break;
      for (const dx of [-1, 0, 1])
        for (const dz of [-1, 0, 1]) {
          const x = p.x + dx,
            z = p.z + dz,
            n = key(x, z);
          if (prev[n] !== -1 || !walkable(x, z)) continue;
          if (dx && dz && (!walkable(x, p.z) || !walkable(p.x, z))) continue;
          // A metre step can straddle a narrow railing even with two legal ends.
          if (spanAt(bridges, x, z, 1.8) && !walkable(x - dx * 0.5, z - dz * 0.5)) continue;
          prev[n] = k;
          queue.push(n);
        }
    }
    if (nearest > 1.65) return [];
    const route = [];
    while (true) {
      route.push(decode(end));
      if (end === prev[end]) break;
      end = prev[end];
    }
    return route.reverse();
  }
  return { block, free, walkable, path };
}
