// Closed shutters, lanterns and produce share the village's instanced batches.
// Local +Z faces the street. Measurements are relative to the door threshold.
const timber = 0x623b29, trim = 0x99522d, iron = 0x34343a, gilt = 0xe5a342;
const cream = 0xffe1a0, teal = 0x246063, berry = 0xaf4130, hemp = 0xc28d54;
const quarter = Math.PI / 2;
export const lampPane = 0xffb957;

export function lantern(add, x, y, z, size = 1) {
  const part = (shape, c, u, v, w, a, b, d) =>
    add(shape, c, x + size * u, y + size * v, z + size * w, a * size, b * size, d * size);
  part('box', lampPane, 0, 0, 0, 0.277, 0.37, 0.277);
  for (const s of [-1, 1]) {
    part('box', iron, 0, s * 0.206, 0, 0.366, 0.066, 0.366);
    part('box', gilt, 0, s * 0.16, 0, 0.321, 0.026, 0.321);
    for (const t of [-1, 1]) part('box', iron, s * 0.141, 0, t * 0.141, 0.029, 0.38, 0.029);
  }
  part('cone', 0x285452, 0, 0.314, 0, 0.546, 0.214, 0.546);
  part('stone', gilt, 0, 0.433, 0, 0.105, 0.116, 0.105);
  part('stone', gilt, 0, -0.265, 0, 0.113, 0.142, 0.113);
}

function flowerBox(part, x, y, z, length, style) {
  const colors = [[0xd84136, 0xffb562], [0x6c88dc, 0xfff2c9], [0xe8758d, 0xffdc7b]][style];
  const paint = [teal, trim, 0x466473][style];
  part('box', paint, x, y, z, length, 0.244, 0.395);
  part('box', 0x402f24, x, y + 0.128, z, length - 0.05, 0.023, 0.341);
  for (const s of [-1, 1]) {
    part('box', timber, x + s * length * 0.36, y - 0.172, z - 0.045, 0.084, 0.252, 0.301, -0.56);
    part('box', gilt, x, y + 0.086 * s, z + 0.196, length + 0.01, 0.025, 0.026);
  }
  const n = Math.floor(length * 7);
  for (let i = 0; i < n; i++) {
    const u = x + length * ((i + 0.5) / n - 0.5);
    const v = y + 0.25 + 0.067 * Math.sin(7 * i + x);
    part('leaf', i % 2 ? 0x578135 : 0x38704a, u, v - 0.065, z + 0.099, 0.283, 0.264, 0.336, 0, i);
    part('stone', colors[i % 2], u, v + 0.027, z + 0.18, 0.163, 0.157, 0.18, i);
    if (i % 3 === 1) {
      for (let j = 0; j < 3; j++)
        part('leaf', 0x527637, u + 0.04 * Math.sin(i + j), y + 0.09 - j * 0.113, z + 0.229,
          0.16 - j * 0.02, 0.204, 0.108, 0, 0, 0.6 * Math.sin(i + j));
    }
  }
}

export function cottage(part, w, front, levels, style) {
  const box = (...a) => part('box', ...a);
  const paint = [teal, berry, 0x355379][style];
  const bay = w / (w >= 8 ? 5 : 3);
  for (const s of [-1, 1]) {
    flowerBox(part, s * bay, 0.805, front + 0.255, Math.min(1.57, bay * 0.81), style);
    if (levels === 2)
      flowerBox(part, s * bay, 3.805, front + 0.255, 1.235, (style + 1) % 3);
    // Split knee braces carry the projecting porch roof.
    box(timber, s * 0.82, 2.467, front + 0.468, 0.107, 0.11, 1.031);
    box(timber, s * 0.82, 2.219, front + 0.369, 0.091, 0.1, 0.759, -0.739);
    box(gilt, s * 0.82, 2.468, front + 0.972, 0.117, 0.12, 0.052);
    const u = s * (w / 2 - 0.14);
    box(paint, u, 1.442, front + 0.14, 0.208, 0.48, 0.122);
    box(gilt, u, 1.442, front + 0.208, 0.112, 0.112, 0.033, 0, 0, 0.785);
    if (levels === 2) {
      box(timber, u, 2.76, front + 0.084, 0.185, 0.589, 0.319);
      box(paint, u, 2.94, front + 0.171, 0.26, 0.113, 0.287);
    }
  }
  if (levels === 2) {
    box(timber, 0, 3, front + 0.111, w + 0.071, 0.138, 0.189);
    box(paint, 0, 3.106, front + 0.168, w + 0.121, 0.084, 0.112);
  }
  box(iron, 0, 2.704, front + 0.463, 2.15, 0.086, 1.144, 0.345);
  for (let i = -5; i <= 5; i++) {
    const color = i % 2 === 0 ? paint : [0x317d7c, 0xc35132, 0x45698a][style];
    box(color, i * 0.194, 2.765, front + 0.46, 0.184, 0.091, 1.134, 0.345);
  }
  box(gilt, 0, 2.544, front + 1.004, 2.17, 0.041, 0.064);
  box(iron, -0.808, 2.394, front + 0.87, 0.057, 0.213, 0.058);
  lantern(part, -0.808, 2.013, front + 0.87, 0.674);
}

// A tilted display of iced silver fish. Both counters stop short of the door.
export function fishStalls(part, front) {
  for (const s of [-1, 1]) {
    const x = s * 2.218, z = front + 0.684;
    for (const u of [-0.74, 0.74]) {
      for (const v of [-0.33, 0.33])
        part('box', timber, x + u, 0.199, z + v, 0.11, 1.283, 0.119);
      part('box', trim, x + u, 0.36, z, 0.09, 0.103, 0.707);
    }
    part('box', teal, x, 0.762, z, 1.92, 0.138, 0.925, 0.235);
    part('box', 0xb1ddd4, x, 0.842, z, 1.802, 0.072, 0.845, 0.235);
    for (const t of [-1, 1]) {
      part('box', trim, x + t * 0.924, 0.844, z, 0.094, 0.223, 0.968, 0.235);
      part('box', trim, x, 0.837 - 0.103 * t, z + 0.441 * t, 1.924, 0.203, 0.079);
    }
    for (let j = -2; j <= 2; j++) {
      const a = x + j * 0.332, c = j % 2 ? 0x38758f : 0x689b9c;
      part('leaf', 0xfae8bf, a, 0.921, z + 0.079, 0.219, 0.15, 0.588, 0.23);
      part('leaf', c, a, 0.967, z + 0.075, 0.211, 0.125, 0.567, 0.23);
      for (const t of [-1, 1]) {
        part('stone', c, a + t * 0.059, 1.023, z - 0.228, 0.097, 0.087, 0.213, 0, -t * 0.68);
        part('stone', iron, a + t * 0.072, 0.935, z + 0.255, 0.048, 0.048, 0.048);
      }
    }
    // Drying line under the outer end of the canopy.
    for (let i = 0; i < 4; i++) {
      const u = s * (2.09 + i * 0.421), v = 2.079 + 0.092 * Math.cos(i * 2.4);
      part('pole', hemp, u, (v + 2.83) / 2, z + 0.348, 0.023, 2.83 - v, 0.023);
      part('leaf', i % 2 ? 0x688693 : 0xa6afa8, u, v, z + 0.348, 0.177, 0.487, 0.13, 0, 0, 0.1);
      for (const k of [-1, 1])
        part('stone', 0x457580, u + k * 0.056, v + 0.235, z + 0.348, 0.077, 0.168, 0.084, 0, 0, -k * 0.593);
      part('stone', iron, u, v - 0.127, z + 0.407, 0.041, 0.041, 0.041);
    }
  }
}

export function cargoLoft(part, front) {
  const z = front + 0.21;
  for (const s of [-1, 1]) {
    // Boarded half-doors and a projecting cantilever with a suspended block.
    part('box', timber, s * 0.542, 4.381, z, 1.083, 1.491, 0.174);
    for (let n = 0; n < 5; n++)
      part('box', n % 2 ? 0x356762 : 0x427775, s * (0.127 + n * 0.204), 4.381, z + 0.098,
        0.192, 1.331, 0.074);
    part('box', timber, s * 0.538, 4.38, z + 0.157, 0.094, 1.606, 0.072, 0, 0, s * 0.583);
    part('box', timber, s * 1.111, 4.38, z, 0.139, 1.747, 0.337);
  }
  part('box', trim, 0, 5.205, z, 2.507, 0.176, 0.343);
  part('box', timber, 0, 5.389, z + 0.747, 0.158, 0.177, 2.015);
  for (const u of [-0.11, 0.11])
    part('pole', iron, u, 5.212, z + 1.528, 0.341, 0.056, 0.341, 0, 0, quarter);
  part('pole', gilt, 0, 5.212, z + 1.528, 0.126, 0.33, 0.126, 0, 0, quarter);
  part('pole', hemp, 0, 4.741, z + 1.639, 0.047, 0.989, 0.047);
  part('pole', iron, 0, 4.212, z + 1.639, 0.233, 0.148, 0.233, quarter);
  part('pole', gilt, 0, 4.212, z + 1.639, 0.096, 0.168, 0.096, quarter);
}

export function forgeTools(part, front) {
  const z = front + 0.33;
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 4 - j; i++) {
      const x = -2.026 + 0.251 * (i + 0.5 * j);
      const y = 0.057 + j * 0.216;
      part('pole', timber, x, y, z, 0.263, 0.792, 0.263, quarter);
      part('pole', 0xe6a669, x, y, z + 0.398, 0.202, 0.026, 0.202, quarter);
      part('pole', trim, x, y, z + 0.419, 0.083, 0.018, 0.083, quarter);
    }
  }
  for (const x of [-2.013, -1.285]) {
    part('box', timber, x, -0.139, z, 0.153, 0.228, 0.826);
    part('box', iron, x, -0.048, z, 0.18, 0.04, 0.844);
  }
  // The metalwork silhouette reads at street distance even behind the cart.
  part('box', iron, 0, 4.58, z, 0.924, 0.167, 0.102);
  part('cone', iron, -0.614, 4.58, z, 0.221, 0.343, 0.102, 0, 0, quarter);
  part('tower', iron, 0, 4.402, z, 0.442, 0.31, 0.108);
  part('box', iron, 0, 4.236, z, 0.781, 0.117, 0.111);
  for (const s of [-1, 1]) {
    part('box', 0xc77432, s * 0.185, 4.974, z, 0.075, 0.636, 0.103, 0, 0, -s * 0.679);
    part('box', iron, s * 0.364, 5.19, z, 0.412, 0.147, 0.118, 0, 0, -s * 0.679);
  }
}
