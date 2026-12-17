import assert from 'node:assert/strict';
import { Scene, Texture, Vector3 } from '../src/open/vendor/three.module.min.js';
import { figure } from '../src/open/actor.js';
import { ground, landscape } from '../src/open/land.js';
import { meadow } from '../src/open/meadow.js';
import { grove } from '../src/open/grove.js';
import { RESIDENT_DEFS } from '../src/config/residents.js';

const actor = figure();
for (const id of [undefined, ...RESIDENT_DEFS.map((resident) => resident.id)]) {
  const model = id ? figure(id) : actor;
  const mesh = model.root.children.find((child) => child.isSkinnedMesh);
  const geometry = mesh.geometry;
  const blink = geometry.morphAttributes.position[0];
  assert.equal(blink.count, geometry.attributes.position.count);
  assert.ok(
    blink.array.some((value) => value !== 0),
    'Missing eyelid motion',
  );
  for (const attribute of [...Object.values(geometry.attributes), blink]) {
    assert.ok(attribute.array.every(Number.isFinite), 'Invalid vertices on ' + (id ?? 'hero'));
  }
}
const { root } = actor;
const skin = root.children.find((child) => child.isSkinnedMesh);
assert.ok(skin);
actor.animate(0, 0, 3.35);
assert.ok(skin.morphTargetInfluences[0] > 0.9);
actor.animate(0, 0, 3.55);
assert.equal(skin.morphTargetInfluences[0], 0);
const weight = skin.geometry.attributes.skinWeight;
let blended = 0;
for (let i = 0; i < weight.count; i++) {
  assert.ok(Math.abs(weight.getX(i) + weight.getY(i) - 1) < 1e-6);
  if (weight.getY(i) > 0 && weight.getX(i) > 0) blended++;
}
assert.ok(blended > 0, 'The cloak must deform between the shoulder and hem bones.');
const ankles = ['ankleL', 'ankleR'].map((name) => root.getObjectByName(name));
let samples = 0,
  worst = 0;
for (const speed of [0, 2.1, 4.8, 8.8]) {
  for (const yaw of [0, Math.PI, 0.77, -0.77]) {
    root.rotation.y = yaw;
    for (let i = 0; i < 120; i++) {
      const t = i / 60,
        x = 18 - Math.sin(yaw) * speed * t,
        z = -30 - Math.cos(yaw) * speed * t;
      root.position.set(x, ground(x, z), z);
      actor.animate(1 / 60, speed, t);
      root.updateMatrixWorld(true);
      const clearance = ankles.map((ankle) => {
        const foot = ankle.getWorldPosition(new Vector3());
        return foot.y - 0.114 - ground(foot.x, foot.z);
      });
      const lowest = Math.min(...clearance);
      assert.ok(lowest > -0.002, 'Sole under terrain');
      if (speed < 3) assert.ok(lowest < 0.002, 'No grounded foot at walking speed');
      worst = Math.max(worst, Math.abs(lowest));
      samples++;
    }
  }
}
actor.animate(1 / 60, 0, 1, 1);
assert.ok(
  ankles.every((ankle) => ankle.getWorldPosition(new Vector3()).y > root.position.y + 1),
  'Jump failed',
);
console.log(
  'Verified',
  samples,
  'pose samples. Maximum nearest sole clearance including flight:',
  worst.toFixed(3),
  'm.',
);

// Visit two disjoint regions and come back. Geometry should be regenerated
// deterministically and old tiles must leave the scene in both detail modes.
for (const lite of [true, false]) {
  const scene = new Scene();
  const refresh = meadow(scene, landscape(), lite, {}, true);
  function inspect(x, z) {
    refresh({ x, z });
    const tiles = scene.children;
    assert.ok(tiles.length > 0 && tiles.length <= (lite ? 9 : 25));
    return tiles.map(({ geometry }) => {
      const vertices = geometry.attributes.position.count;
      assert.ok(geometry.index.array.every((index) => index < vertices));
      for (const attribute of Object.values(geometry.attributes)) {
        assert.equal(attribute.count, vertices);
        assert.ok(attribute.array.every(Number.isFinite));
      }
      return [vertices, geometry.index.count];
    });
  }
  const coast = inspect(-59, 22);
  inspect(24, -33);
  assert.deepEqual(inspect(-59, 22), coast);
}
console.log('Verified grass and flower tiles in both detail modes.');

// Switch to simplified crowns, then walk back to verify the original geometry
// and instance transforms are restored without rebuilding the forest.
{
  const scene = new Scene(),
    texture = new Texture(),
    origin = new Vector3();
  const forest = grove(
    scene,
    {},
    { bark: texture, barkNormal: texture, oak: texture, pine: texture, ash: texture },
    true,
    { value: new Vector3() },
  );
  forest.plant(0, 0, 0, 6, false);
  forest.plant(3, 0, 0, 6, false);
  forest.plant(6, 0, 0, 6, true);
  forest.finish();
  const inspect = (x) => {
    forest.update(origin, { position: new Vector3(x, 0, 0) });
    return scene.children.map((mesh) => {
      const { geometry } = mesh;
      const count = geometry.attributes.position.count;
      assert.ok(geometry.index.array.every((i) => i < count));
      for (const attr of Object.values(geometry.attributes)) {
        assert.equal(attr.count, count);
        assert.ok(attr.array.every(Number.isFinite));
      }
      return geometry.index.count / 3;
    });
  };
  const near = inspect(0),
    far = inspect(110);
  assert.equal(near.length, 6);
  assert.ok(near.every((triangles, i) => far[i] > 0 && far[i] < triangles));
  assert.deepEqual(inspect(0), near);
  console.log('Verified tree detail tiers. Triangles per trunk and crown:', near, far);
}
