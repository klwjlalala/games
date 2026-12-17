import { Color, Vector3 } from './vendor/three.module.min.js';
import { featherFrond, montereyBranch } from './vendor/proc-three-tree.js';

const turn = Math.PI * (3 - Math.sqrt(5));

function at(path, t) {
  const u = t * (path.length - 1);
  const i = Math.min(Math.floor(u), path.length - 2);
  return path[i].clone().lerp(path[i + 1], u - i);
}

// The same skeleton drives both detail levels. Scale the upstream metre-based
// preset to a unit tree, then let the instance transform set the final height.
export function cypress(exposure, phase, r, wood, spray) {
  const p = {
    height: 1, radius: 0.047, start: 0.22, spread: 0.54, lift: 0.51,
    irregularity: 0.78, coastalExposure: exposure, forks: 4,
  };
  const wind = new Vector3(1, 0, 0);
  const trunk = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    return new Vector3(
      exposure * t * (0.36 * t + 0.045 * Math.sin(8 * t + phase)),
      t * (0.98 - 0.19 * exposure),
      0.044 * Math.sin(t * 7 + phase) * t,
    );
  });
  wood(
    [new Vector3(0, -0.07, 0), ...trunk],
    [0.095, 0.074, 0.047, 0.041, 0.036, 0.032, 0.027, 0.022, 0.017, 0.012, 0.008, 0.003],
    12,
  );

  function limb(base, delta, radius, _steps, _sides, order, bend) {
    const end = base.clone().add(delta);
    // The last twig is already depicted by the stem of the needle texture.
    if (order === 3) return [base, end];
    const side = new Vector3(-delta.z, 0, delta.x).multiplyScalar((r() - 0.5) * 0.36);
    const path = [base];
    for (const t of [0.34, 0.7]) {
      const q = base.clone().lerp(end, t).addScaledVector(side, Math.sin(t * Math.PI));
      q.y += Math.sin(t * Math.PI) * bend * delta.length();
      path.push(q);
    }
    path.push(end);
    wood(path, [radius, radius * 0.81, radius * 0.5, radius * 0.1], order === 1 ? 7 : 5);
    return path;
  }
  function pad([base, tip], cluster, tint, vigour) {
    if (vigour < 0.12) return;
    const dir = tip.clone().sub(base);
    const span = dir.length() + 0.08 * vigour;
    // Keep the lower edge level, with shorter, darker shoots inside each fan.
    const slope = Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 0.69;
    const roll = (r() - 0.5) * 1.76;
    const light = tint * (0.94 + 1.7 * tip.distanceTo(cluster));
    spray(base, Math.atan2(dir.x, dir.z), slope, span, span * 1.18, roll, light);
  }
  const tools = { at, limb, spray: pad, r };
  for (let i = 0; i < 12; i++)
    montereyBranch(p, trunk, wind, phase + i * turn + 0.23 * r(), i / 11, tools);
}

// A rosette of arched fronds. The two rows of leaflets follow the local
// tangent of the stem, with younger fronds standing upright in the middle.
export function fern(surface, r, lite) {
  const p = { height: 1, spread: 0.81, lift: 0.54, droop: 0.41, radius: 0.07,
    leafSize: 0.31, density: lite ? 0.4 : 0.61, forks: 3 };
  const form = { low: 0.16, high: 1.29, arch: 0.28, start: 0.17, pitch: 0.11, scatter: 0.17, stalk: 0.12 };
  const origin = new Vector3(0, -0.045, 0);
  const shade = new Color(0x246642), sun = new Color(0xb3cf55);
  function vertex(pos, light) {
    const h = Math.max(0, pos.y);
    const tint = shade.clone().lerp(sun, Math.min(1, 0.12 + h)).multiplyScalar(light);
    const normal = new Vector3(pos.x, 0.67, pos.z).normalize();
    surface.vertex(pos, normal, 0, 0, tint, h * 1.74);
  }
  function limb(base, delta, radius, _steps, _sides, _order, arch) {
    const side = new Vector3(-delta.z, 0, delta.x).normalize();
    const path = [];
    const steps = lite ? 4 : 6;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const q = base.clone().addScaledVector(delta, t);
      q.y += arch * 4 * t * (1 - t);
      path.push(q);
      const k = surface.flex.length;
      for (const s of [-1, 1]) vertex(q.clone().addScaledVector(side, s * radius * (1 - 0.74 * t)), 1.21);
      if (i) surface.indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
    return path;
  }
  function blade(base, dir, across, length, _origin, tint, width) {
    const k = surface.flex.length;
    const mid = base.clone().addScaledVector(dir, length * 0.44);
    mid.y += length * 0.11;
    vertex(base, tint * 0.71);
    vertex(mid.clone().addScaledVector(across, width * length), tint);
    vertex(mid.clone().addScaledVector(across, -width * length), tint * 0.86);
    vertex(base.clone().addScaledVector(dir, length), tint * 1.33);
    surface.indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }
  const tools = { at, limb, blade, r, j: () => 2 * r() - 1 };
  const count = lite ? 6 : 9;
  for (let i = 0; i < count; i++)
    featherFrond(p, form, origin, i * turn, i / (count - 1), lite ? 0.28 : 0.19, true, tools);
  return surface.build();
}
