import * as T from './vendor/three.module.min.js';

// The two wings flex at the shoulder and wrist. The flock shares a single draw.
export function gulls(scene) {
  const count = 9;
  const positions = new T.BufferAttribute(new Float32Array(count * 14 * 3), 3);
  const colors = [],
    indices = [];
  for (let bird = 0; bird < count; bird++) {
    const base = bird * 14;
    for (let i = 0; i < 14; i++)
      colors.push(...new T.Color(i === 5 || i === 11 ? 0x364859 : i === 13 ? 0xffac42 : 0xfff8e9).toArray());
    for (const offset of [0, 6]) {
      const k = base + offset;
      for (const i of [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 4, 5]) indices.push(k + i);
    }
    for (const i of [0, 6, 12, 0, 6, 13, 6, 7, 12, 0, 1, 12, 1, 7, 13]) indices.push(base + i);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const birds = new T.Mesh(geometry, mat);
  birds.frustumCulled = false;
  scene.add(birds);
  return function fly(t, p, light) {
    birds.visible = p.z > -12;
    if (!birds.visible) return;
    mat.color.setScalar(0.13 + 0.75 * light);
    for (let i = 0; i < count; i++) {
      const phase = t * (0.17 + 0.013 * (i % 3)) + i * 2.12;
      const a = Math.cos(phase),
        b = Math.sin(phase),
        r = 8 + (i % 3) * 2.5;
      const x = [-40, -5, 53][Math.floor(i / 3)] + a * r,
        z = 43 + 10 * Math.sin(i * 4.1) + b * r;
      const y = 5 + 1.64 * Math.sin(1.6 * phase) + 0.54 * (i % 3);
      const beat = Math.sin(t * 6 + i) * Math.max(0, Math.sin(0.91 * t + i));
      const set = (k, u, v, w) =>
        positions.setXYZ(14 * i + k, x + a * u - b * w, y + v + 0.18 * u, z + b * u + a * w);
      for (const s of [-1, 1]) {
        const k = s === 1 ? 0 : 6;
        set(k, s * 0.052, 0, -0.14);
        set(k + 1, s * 0.05, 0.06, 0.14);
        set(k + 2, s * 0.396, 0.118 + beat * 0.21, -0.09);
        set(k + 3, s * 0.42, 0.14 + beat * 0.21, 0.16);
        set(k + 4, s * 0.59, 0.091 + beat * 0.38, -0.13);
        set(k + 5, s * 0.88, -0.085 + beat * 0.52, -0.28);
      }
      set(12, 0, 0.025, -0.394);
      set(13, 0, 0.069, 0.273);
    }
    positions.needsUpdate = true;
  };
}
