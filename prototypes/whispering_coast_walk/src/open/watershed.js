// World coordinates in metres. The brook runs south (+Z). Terrain, vegetation,
// water and walking surfaces all sample the same cross sections.
function smooth(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
const bell = (u, v) => Math.exp(-u * u - v * v);
export const spring = -16;
export const mouth = 43;

export function streamX(z) {
  return -31.6 + 1.83 * Math.sin((z - 5) * 0.32) + 0.84 * Math.sin((z + 2) * 0.45)
    - 4 * (1 - smooth(-10, 0, z));
}
export function streamWidth(z) {
  return 1.56 + 0.21 * Math.sin(z * 0.62) + 0.14 * Math.cos(z * 1.07)
    + 1.16 * bell((z + 8.6) / 2.5, 0) + 0.79 * smooth(30, 40, z);
}
export function waterY(z) {
  // A monotone long profile, including the main fall, two riffles and a
  // shallow outflow that continues below even the troughs of the sea.
  return 0.075 * (40.7 - z) + 1.72 * (1 - smooth(5, 24, z))
    + 3.82 * (1 - smooth(-13.4, -10.6, z)) + 0.5 * (1 - smooth(-3, -0.6, z))
    + 0.22 * (1 - smooth(9, 12, z));
}
export function bankDistance(x, z) {
  if (x < -46 || x > -20 || z < spring - 2 || z > mouth) return Infinity;
  return Math.abs(x - streamX(z)) - streamWidth(z);
}

// Locate each deck where the existing road segment meets the meander.
export function crossings(roads) {
  return roads.flatMap((road) => {
    const spans = [];
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1], b = road[i];
      if (Math.max(a.z, b.z) < spring || Math.min(a.z, b.z) > mouth) continue;
      if ((a.x - streamX(a.z)) * (b.x - streamX(b.z)) >= 0) continue;
      const angle = Math.atan2(b.z - a.z, b.x - a.x);
      const c = Math.cos(angle), s = Math.sin(angle);
      let lo = 0, hi = Math.hypot(b.x - a.x, b.z - a.z);
      for (let j = 0; j < 20; j++) {
        const mid = (lo + hi) / 2;
        if ((a.x + mid * c - streamX(a.z + mid * s)) * c < 0) lo = mid;
        else hi = mid;
      }
      const x = a.x + lo * c, z = a.z + lo * s;
      if (z > spring && z < mouth)
        spans.push({ x, z, c, s, angle, half: 5, width: 1.72, y: waterY(z) + 0.57 });
    }
    return spans;
  });
}

export const along = (b, x, z) => (x - b.x) * b.c + (z - b.z) * b.s;
export const across = (b, x, z) => (z - b.z) * b.c - (x - b.x) * b.s;
export const deckY = (b, u) => b.y + 0.38 * (1 - (u / b.half) ** 2) - 0.13 * b.s * u;

export function spanAt(bridges, x, z, margin = 0) {
  if (x < -45 || x > -20) return;
  for (const b of bridges)
    if (Math.abs(along(b, x, z)) <= b.half + margin && Math.abs(across(b, x, z)) <= b.width + margin)
      return b;
}

// Raise the western tree line into a broken rock shelf. Taper away before
// the inn street, the town and the coast so their foundations stay put.
export function relief(x, z, base, bridges) {
  if (x < -20 && z < 2 && z > -32) {
    const ridge = -17 + 2.2 * Math.sin(x * 0.27) - 1.5 * Math.cos(x * 0.11);
    const crest = bell((z - ridge) / 5.4, (x + 61) / 27);
    const shelf = 4.9 * bell((x + 34) / 9, (z + 16) / 5.4);
    const shoulder = 1.7 * bell((x + 49) / 13, (z + 8) / 6);
    const lines = 6.7 + 1.1 * Math.sin(x * 0.47) + 0.68 * Math.cos(z * 0.83 + x * 0.69);
    base += (shelf + crest * lines + shoulder) * smooth(-30, -22, z)
      * (1 - smooth(-7, 1, z)) * (1 - smooth(-30, -20, x));
  }
  if (x > 48 && z < -10) {
    const t = (x - 76 + Math.sin(z * 0.23) * 3.5) / 14;
    base += (10 + 2.6 * Math.cos(z * 0.34 + t) + 0.86 * Math.sin(x * 0.86)) *
      bell(t, (z + 48) / 29) * smooth(48, 61, x) * (1 - smooth(-32, -10, z));
  }
  if (x < -46 || x > -20 || z < spring - 4 || z > mouth + 2) return base;
  const d = Math.abs(x - streamX(z)), w = streamWidth(z);
  const apron = smooth(spring - 4, spring - 1.5, z) * (1 - smooth(mouth - 1, mouth + 2, z));
  const depth = 0.25 + 0.25 * bell((z + 8.8) / 2.1, 0);
  const rise = 0.42 + 0.075 * Math.sin(x * 1.66 + z * 0.98);
  const bed = waterY(z) - depth * (1 - smooth(0.33 * w, w + 0.18, d))
    + rise * smooth(w - 0.12, w + 1.05, d) + 0.69 * (1 - smooth(spring, spring + 1.4, z));
  base += (bed - base) * apron * (1 - smooth(w + 1.1, w + 4.1, d));

  // Seat the ends of the bridge in the path, leaving the channel open below.
  const b = spanAt(bridges, x, z, 2.5);
  if (b) {
    const u = along(b, x, z), v = across(b, x, z);
    const seat = smooth(b.half - 1.6, b.half, Math.abs(u))
      * (1 - smooth(b.half, b.half + 2.5, Math.abs(u)))
      * (1 - smooth(b.width, b.width + 1.6, Math.abs(v)));
    const end = deckY(b, Math.sign(u) * b.half) - 0.025;
    base += (end - base) * seat;
  }
  return base;
}
