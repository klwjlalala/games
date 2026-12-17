import assert from 'node:assert/strict';
import * as T from '../src/open/vendor/three.module.min.js';
import { doors, landscape, resources } from '../src/open/land.js';
import { fleet, wharf } from '../src/open/harbor-craft.js';
import { street } from '../src/open/street.js';
import { kit } from '../src/open/scenery.js';

// Exercise actual placement and collision code without a DOM or texture loader.
const town = new T.Scene(), world = landscape();
const windows = new T.MeshLambertMaterial();
const batch = kit(town, true, windows);
const floor = { material: new T.MeshLambertMaterial() };
const library = { parts: new Map([['Floor_UnevenBrick', floor]]) };
const ignore = () => {};
street(town, library, world, ignore, batch.add, ignore);
wharf(batch.add);
batch.finish();
const panes = town.children.find((obj) => obj.material === windows);
assert.ok(panes.count >= 10, 'Missing lantern panes');
for (const obj of town.children) {
  if (!obj.isInstancedMesh) continue;
  assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
  assert.ok(obj.instanceColor.array.every(Number.isFinite));
}

const [x, z] = resources.pier_fish_trap_01;
const jetty = { x: 52, z: 23 };
for (const goal of [doors.fish_market, doors.port_warehouse, doors.blacksmith_shop, doors.seabreeze_inn, { x, z }]) {
  assert.ok(world.walkable(goal.x, goal.z), 'Blocked door or trap');
  const route = world.path(jetty, goal);
  assert.ok(route.length && route.every((p) => world.walkable(p.x, p.z)));
  assert.ok(Math.hypot(route.at(-1).x - goal.x, route.at(-1).z - goal.z) < 1.1);
}
for (const side of [-1, 1]) {
  assert.equal(world.walkable(52 + side * 2.218, 9.68), false, 'Walked into fish display');
  assert.ok(world.walkable(52 + side * 0.74, 9.68), 'Narrow market entrance');
}
for (let z = 19; z <= 38; z++) assert.ok(world.walkable(52, z));
console.log('Verified stalls, pier, fish trap and four storefront routes.');

const sea = new T.Scene(), update = fleet(sea);
const lines = sea.children.filter((obj) => obj.name === 'mooring');
const boats = sea.children.filter((obj) => obj.name.startsWith('harbor-'));
assert.equal(boats.length, 5);
assert.equal(lines.length, 4);
for (const { geometry } of boats) {
  const { position, color, normal } = geometry.attributes;
  assert.equal(position.count, color.count);
  assert.ok(position.count / 3 < 2500);
  for (const a of [position, color, normal]) assert.ok(a.array.every(Number.isFinite));
  geometry.computeBoundingBox();
  assert.ok(geometry.boundingBox.min.y < 0 && geometry.boundingBox.max.y > 2);
}
const point = new T.Vector3(), start = new T.Vector3();
let min = Infinity, max = -Infinity;
for (let i = 0; i < 240; i++) {
  const time = i / 12;
  update(time, i < 120 ? 0.95 : 1.4);
  for (const boat of boats) {
    assert.ok(Math.abs(boat.position.y) < 0.15);
    assert.ok(Math.abs(boat.rotation.x) < 0.12 && Math.abs(boat.rotation.z) < 0.12);
    min = Math.min(min, boat.position.y);
    max = Math.max(max, boat.position.y);
  }
  for (const [j, line] of lines.entries()) {
    const { position, normal, uv } = line.geometry.attributes;
    assert.ok(position.array.every(Number.isFinite));
    for (let k = 0; k < uv.count; k++) {
      point.fromBufferAttribute(position, k);
      assert.ok(line.geometry.boundingSphere.containsPoint(point));
      if (uv.getY(k) === 0) assert.ok(Math.abs(point.length() - 0.028) < 1e-5, 'Drifting post');
      if (uv.getY(k) === 1) {
        start.fromBufferAttribute(normal, k);
        point.addScaledVector(start, -0.028).add(line.position);
        const boat = boats[Math.floor(j / 2)];
        point.sub(boat.position).applyQuaternion(boat.quaternion.clone().invert()).divide(boat.scale);
        assert.ok(Math.abs(point.y - 1.039) < 1e-5 && Math.abs(point.x) < 2.62, 'Detached line');
      }
    }
  }
}
assert.ok(max - min > 0.15);
console.log('Verified five hulls and four moorings over 240 wave samples.');
