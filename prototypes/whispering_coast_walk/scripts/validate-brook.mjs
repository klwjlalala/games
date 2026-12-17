import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bridges, buildings, ground, height, baseHeight, landscape, roads, resources, district } from '../src/open/land.js';
import { across, along, deckY, mouth, spring, streamX, waterY } from '../src/open/watershed.js';
import { ravine, streamMesh, spray } from '../src/open/brook.js';
import { terrainGrid } from '../src/open/scenery.js';

// Sample the renderer's actual two triangles per cell, not just the analytic
// height. A coarse mesh can close a stream even with a correct bed profile.
function surface(grid) {
  const p = grid.attributes.position, stride = grid.parameters.widthSegments + 1;
  return (x, z) => {
    let i = 0;
    while (p.getX(i + 1) < x) i++;
    while (p.getZ(i + stride) < z) i += stride;
    const a = (x - p.getX(i)) / (p.getX(i + 1) - p.getX(i));
    const b = (z - p.getZ(i)) / (p.getZ(i + stride) - p.getZ(i));
    const y = (dx, dz) => p.getY(i + dx + dz * stride);
    return a + b <= 1
      ? (1 - a - b) * y(0, 0) + a * y(1, 0) + b * y(0, 1)
      : (a + b - 1) * y(1, 1) + (1 - a) * y(0, 1) + (1 - b) * y(1, 0);
  };
}

for (const lite of [true, false]) test('Continuous downhill water and embedded banks, lite=' + lite, () => {
  const ocean = { tick: { value: 0 }, light: { value: 1 } };
  const land = terrainGrid(lite), terrain = surface(land);
  const stream = streamMesh(ocean, lite), drops = spray(ocean, lite);
  assert.equal(stream.material.uniforms.tick, drops.material.uniforms.tick);
  for (const g of [land, stream.geometry, drops.geometry]) {
    for (const attr of Object.values(g.attributes)) {
      assert.ok(attr.array.every(Number.isFinite));
      assert.equal(attr.count, g.attributes.position.count);
    }
    if (g.index) assert.ok(g.index.array.every((n) => n < g.attributes.position.count));
  }
  const p = stream.geometry.attributes.position;
  let stride = 1;
  while (p.getZ(stride) === p.getZ(0)) stride++;
  assert.ok(stride > 2 && p.count % stride === 0);
  assert.ok(waterY(mouth) < -0.14 && waterY(-13.4) - waterY(-10.6) > 3.8);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    if (i >= stride) assert.ok(y < p.getY(i - stride), 'Stream reversed at ' + z);
    if (z < spring + 1.6 || z > 40) continue;
    const offset = stream.geometry.attributes.uv.getX(i);
    if (Math.abs(offset) < 0.45) assert.ok(terrain(x, z) < y, 'Blocked channel at ' + z);
    if (Math.abs(offset) > 1.2) assert.ok(terrain(x, z) > y, 'Exposed seam at ' + z);
  }
});

test('Both crossings follow the roads and stay navigable in both directions', () => {
  const world = landscape(), boards = [];
  const add = (shape, color, x, y, z, w, h, d) => {
    if (shape === 'board') boards.push([x, y + h / 2, z]);
  };
  ravine(add, add, null, null, world);
  assert.equal(bridges.length, 2);
  assert.equal(boards.length, 56);
  for (const [x, y, z] of boards) assert.ok(Math.abs(y - ground(x, z)) < 1e-5);
  for (const b of bridges) {
    assert.ok(Math.abs(b.x - streamX(b.z)) < 0.001);
    for (let u = -b.half; u <= b.half; u += 0.125) {
      const x = b.x + u * b.c, z = b.z + u * b.s;
      assert.ok(world.walkable(x, z));
      assert.ok(Math.abs(ground(x, z) - deckY(b, u)) < 0.03);
      assert.ok(deckY(b, u) > height(x, z));
    }
    for (const side of [-1, 1])
      assert.ok(!world.walkable(b.x - b.s * b.width * side, b.z + b.c * b.width * side));
  }
  const visits = [0, 0];
  for (const road of roads) for (const line of [road, road.slice().reverse()]) {
    let from = line[0];
    for (const to of line.slice(1)) {
      const leg = world.path(from, to);
      assert.ok(leg.length, 'Unreachable road waypoint ' + JSON.stringify(to));
      for (const [i, b] of bridges.entries())
        if (leg.some((p) => Math.abs(along(b, p.x, p.z)) < 0.8 && Math.abs(across(b, p.x, p.z)) < b.width))
          visits[i]++;
      for (const p of leg) {
        const steps = Math.ceil(Math.hypot(p.x - from.x, p.z - from.z) / 0.16);
        for (let n = 1; n <= steps; n++) {
          const t = n / steps;
          const x = from.x + (p.x - from.x) * t, z = from.z + (p.z - from.z) * t;
          assert.ok(world.walkable(x, z), 'Route cut a railing at ' + [x, z]);
        }
        from = p;
      }
    }
  }
  assert.deepEqual(visits, [2, 2]);
  assert.ok(!world.walkable(streamX(-12), -12));
  for (const [, x, z] of buildings) assert.equal(height(x, z), baseHeight(x, z));
  for (const [x, z] of Object.values(resources)) assert.ok(world.walkable(x, z));
  for (const [x, z] of [[-36.75, -4.55], [-34.85, 6.2]]) {
    assert.equal(district({ x, z }), 'coast');
    assert.ok(world.walkable(x, z));
  }
});
