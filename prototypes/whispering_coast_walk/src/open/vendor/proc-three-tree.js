// Adapted from SamG-Coder/ProcThreeTree @ d356b5c5124018a261aa0cd99e2758a0cb883e10
// Copyright (c) 2026 SamG-Coder and contributors. MIT, see assets/3d/nature/ProcThreeTree-MIT.txt.
// Keep just the two generators and their math helpers, using the game's local Three.js.
import { Vector3 } from './three.module.min.js'

// src/monterey.js
const radial = (angle) => new Vector3(Math.cos(angle), 0, Math.sin(angle))

// Exposure models accumulated coastal pruning, independently of animated wind.
// Keep the same branch order and random stream as the headland is exposed.
export function montereyBranch(p, trunk, wind, angle, u, { at, limb, spray, r, rows }) {
  const { height: h, coastalExposure: exposure } = p
  const base = at(trunk, p.start + u * (0.97 - p.start))
  const heading = radial(angle)
  const windward = Math.max(0, -heading.dot(wind))
  const damage = exposure * windward * (1.15 - 0.4 * u)
  const width = h * p.spread * (0.67 + 0.37 * exposure) * (1 - 0.68 * u)
  const reach = width * (0.82 + p.irregularity * 0.28 * r()) * (1 - 0.58 * damage)
  const arm = heading
    .multiplyScalar(reach)
    .addScaledVector(wind, width * exposure * (0.44 - 0.32 * windward))
  const crown = h * (0.54 + 0.41 * u - exposure * (0.045 + 0.16 * u) + 0.065 * r())
  arm.y = Math.max(0.04 * h, (crown - base.y) * (0.31 + 0.72 * p.lift) * (1 - 0.54 * damage))
  const radius = p.radius * (0.58 - 0.42 * u)
  const scaffold = limb(base, arm, radius, 16, rows === 3 ? 26 : 16, 1, 0.08 * r() - 0.085, 0.09)
  for (let f = 0; f < p.forks; f++) {
    const t = (f + 0.52 + 0.32 * r()) / p.forks
    const start = at(scaffold, 0.36 + 0.63 * t)
    const a = angle + (f % 2 ? 1 : -1) * (1.28 - 0.74 * t + 0.4 * r())
    const branch = radial(a)
    const burn = damage + exposure * Math.max(0, -wind.dot(branch)) * 0.23
    const vigour = Math.max(0, Math.min(1, 1.3 - 1.58 * burn + 0.22 * r()))
    const length = h * p.spread * (0.21 + 0.13 * r()) * (0.52 + 0.48 * vigour)
    branch.multiplyScalar(length).addScaledVector(wind, exposure * length * 0.74)
    branch.y = (crown - start.y + 0.05 * h * r()) * (0.38 + 0.57 * vigour)
    const fork = limb(start, branch, radius * (0.49 - t * 0.32), 8, 8, 2, 0.13 * r())
    const cluster = at(fork, 0.75)
    const tint = 0.72 + 0.36 * u + 0.18 * r()
    // Outermost sprays form flattened, broken pads. Suppressed windward
    // shoots leave exposed wood while the lee side keeps its foliage.
    for (let k = 0; k < 9; k++) {
      const anchor = at(fork, 0.41 + (k + 0.55 + 0.3 * r()) * 0.065)
      const shoot = radial(a + 2.4 * k + r() * 0.49)
      const span = h * (0.067 + 0.032 * r()) * (0.22 + 0.78 * vigour)
      shoot.multiplyScalar(span).addScaledVector(wind, span * exposure * 0.52)
      shoot.y = span * (0.55 + r() * 0.63 - 0.32 * exposure)
      const twig = limb(anchor, shoot, radius * 0.053, 4, 3, 3, 0.08)
      spray(twig, cluster, tint, vigour * 1.14)
    }
  }
}

// src/plants/fronds.js
const { sin, cos, PI, min, floor } = Math
const up = new Vector3(0, 1, 0)

// Follow the tangent of the curved frond instead of pitching every leaflet
// from a single fixed world direction. Pinnae stay in two ranks even on
// the nearly vertical fronds at the centre of the crown.
export function featherFrond(p, form, origin, azimuth, u, width, fern, { at, limb, blade, r, j }) {
  const horizontal = new Vector3(cos(azimuth), 0, sin(azimuth))
  const lateral = new Vector3(-horizontal.z, 0, horizontal.x)
  const pitch =
    form.low +
    (form.high - form.low) * u +
    0.72 * (p.lift - 0.54) -
    0.42 * (p.droop - 0.41) +
    0.124 * r()
  const span = p.height * p.spread * (1.02 - 0.29 * u ** 3) * (1 + 0.086 * r())
  const step = horizontal
    .clone()
    .multiplyScalar(span * cos(pitch))
    .addScaledVector(up, span * sin(pitch))
  const arch = form.arch * (0.69 + 0.76 * p.droop) * (1 - 0.82 * u * u)
  const line = limb(origin, step, p.radius * form.stalk, 22, 7, 1, arch, 0.055)
  const count = Math.round(p.density * (fern ? 12 + p.forks : 41 + 2 * p.forks))
  for (let m = 0; m < count; m++) {
    const h = (m + 0.5) / count
    for (const side of [-1, 1]) {
      const t = form.start + (0.992 - form.start) * (h + (0.14 * (side + j())) / count)
      const base = at(line, t)
      const k = min(line.length - 2, floor(t * (line.length - 1)))
      const along = line[k + 1].clone().sub(line[k]).normalize()
      const normal = lateral.clone().cross(along).normalize()
      const bank = form.pitch + form.scatter * j() - 0.43 * p.droop * t
      const sweep = fern ? 0.18 + 0.59 * h : 0.26 + 0.89 * h * h
      const dir = lateral
        .clone()
        .multiplyScalar(side * cos(bank))
        .addScaledVector(normal, sin(bank))
        .addScaledVector(along, sweep)
        .normalize()
      const across = along.addScaledVector(dir, -along.dot(dir)).normalize()
      const envelope = sin(PI * h) ** (fern ? 0.75 : 0.62)
      const length =
        p.height *
        0.1 *
        p.leafSize *
        (fern ? 0.48 + 4.68 * envelope : 0.62 + 2.47 * envelope) *
        (1 + j() * 0.088)
      blade(base, dir, across, length, origin, 0.81 + u * 0.33, width)
    }
  }
}
