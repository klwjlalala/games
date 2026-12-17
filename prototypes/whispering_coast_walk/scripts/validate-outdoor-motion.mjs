import assert from 'node:assert/strict';
import { Matrix4, Scene, Texture, Vector3 } from '../src/open/vendor/three.module.min.js';
import { kit } from '../src/open/scenery.js';
import { millWheel, beaconBeam, signalTower } from '../src/open/landmarks.js';
import { figure } from '../src/open/actor.js';
import { ground, height, landscape, pier, roadDistance, shore } from '../src/open/land.js';
import { meadow, wheatStalk } from '../src/open/meadow.js';
import { grove } from '../src/open/grove.js';
import { RESIDENT_DEFS } from '../src/config/residents.js';

const actor = figure();
for (const id of [undefined, ...RESIDENT_DEFS.map((resident) => resident.id)]) {
  const model = id ? figure(id) : actor;
  const mesh = model.root.children.find((child) => child.isSkinnedMesh);
  const geometry = mesh.geometry;
  const eyes = model.root.getObjectByName('eyelids');
  assert.equal(eyes.parent.name, 'head');
  const indices = geometry.attributes.skinIndex;
  const weight = geometry.attributes.skinWeight;
  assert.ok(!geometry.morphAttributes.position, 'Avoid oversized WebGL morph textures');
  assert.ok(geometry.index.array.every((i) => i < indices.count));
  assert.ok(indices.array.every((i) => i < mesh.skeleton.bones.length));
  assert.ok(geometry.index.count / 3 <= 25000, 'Unexpected triangle count on ' + (id ?? 'hero'));
  for (const attribute of Object.values(geometry.attributes)) {
    assert.ok(attribute.array.every(Number.isFinite), 'Invalid vertices on ' + (id ?? 'hero'));
  }

  // Inspect actual deformed eye vertices in head space, including during a delivery.
  const eyeVertices = [];
  for (let i = 0; i < indices.count; i++) {
    if (indices.getX(i) === eyes.userData.index) eyeVertices.push(i);
    assert.ok(Math.abs(weight.getX(i) + weight.getY(i) - 1) < 1e-6);
  }
  assert.ok(eyeVertices.length > 0);
  const v = new Vector3();
  let open = 0, closed = Infinity;
  for (let i = 0; i <= 108; i++) {
    const carrying = !!id && i > 54;
    model.animate(0.04, i < 27 ? 0 : carrying ? 2.1 : 5, i * 0.04, 0, 0, () => 0, carrying);
    model.root.updateMatrixWorld(true);
    const inverse = eyes.parent.matrixWorld.clone().invert();
    let top = -Infinity, bottom = Infinity;
    for (const j of eyeVertices) {
      mesh.getVertexPosition(j, v).applyMatrix4(mesh.matrixWorld).applyMatrix4(inverse);
      top = Math.max(top, v.y);
      bottom = Math.min(bottom, v.y);
    }
    open = Math.max(open, top - bottom);
    closed = Math.min(closed, top - bottom);
    if (i % 9 === 0) {
      for (let j = 0; j < indices.count; j++) {
        mesh.getVertexPosition(j, v);
        assert.ok(mesh.boundingSphere.containsPoint(v), 'Invalid pose or culling bounds on ' + (id ?? 'hero'));
      }
    }
  }
  assert.ok(open > 0.07 && closed < open * 0.3, 'Blink failed on ' + (id ?? 'hero'));
}
console.log('Checked skinned poses and blinks for the hero and all residents.');
const { root } = actor;
const skin = root.children.find((child) => child.isSkinnedMesh);
assert.ok(skin);
actor.animate(0, 0, 3.35);
assert.ok(root.getObjectByName('eyelids').scale.y < 0.1);
actor.animate(0, 0, 3.55);
assert.equal(root.getObjectByName('eyelids').scale.y, 1);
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
  inspect(24, -33);
  const beach = inspect(-50, 34.7);
  let duneRoots = 0;
  for (const { geometry } of scene.children) {
    const { position, flex } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      if (flex.getX(i) !== 0 || position.getY(i) > 1.45) continue;
      const x = position.getX(i), z = position.getZ(i);
      assert.ok(shore(x) - z > 4 && !pier(x, z) && roadDistance(x, z) > 2);
      assert.ok(Math.abs(position.getY(i) - height(x, z)) < 0.08);
      duneRoots++;
    }
  }
  assert.ok(duneRoots > 0, 'Missing upper beach vegetation');
  inspect(24, -33);
  assert.deepEqual(inspect(-50, 34.7), beach);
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

// Wind pruning must survive simplification, without detached crowns or a
// second geometry allocation for trees of the same kind in another cell.
for (const lite of [true, false]) {
  const scene = new Scene(), texture = new Texture(), p = new Vector3(-50, 2, 34);
  const forest = grove(scene, {}, {
    bark: texture, barkNormal: texture, pine: texture, oak: texture, ash: texture,
  }, lite, { value: new Vector3() });
  forest.plant(-47, 1, 34, 6, false);
  forest.plant(-67, 2, 27, 10, false);
  forest.plant(-67, 1, 39, 5, false);
  forest.bush(-49, 2, 30, 1, true);
  forest.finish();
  const fern = scene.getObjectByName('fern-leaves');
  const crowns = scene.children.filter((m) => m.name.endsWith('cypress-leaves'));
  assert.equal(crowns.length, 3);
  assert.equal(crowns[0].geometry, crowns[2].geometry);
  assert.ok(fern.geometry.index.count / 3 <= (lite ? 200 : 450));
  const original = scene.children.map((mesh) => mesh.geometry);
  const near = original.map((g) => g.index.count);
  for (const far of [false, true, false]) {
    forest.update(p, { position: far ? new Vector3(100, 5, 80) : p });
    assert.equal(fern.visible, !far);
    for (const [i, mesh] of scene.children.entries()) {
      const g = mesh.geometry;
      if (!far) assert.equal(g, original[i]);
      else if (mesh !== fern) assert.ok(g.index.count < near[i] * 0.4);
      const count = g.attributes.position.count;
      assert.ok(g.index.array.every((v) => v < count));
      for (const attr of Object.values(g.attributes))
        assert.ok(attr.count === count && attr.array.every(Number.isFinite));
      const v = new Vector3(), instance = new Matrix4();
      mesh.getMatrixAt(0, instance);
      for (let j = 0; j < count; j++) {
        v.fromBufferAttribute(g.attributes.position, j).applyMatrix4(instance);
        assert.ok(mesh.boundingSphere.distanceToPoint(v) < 1e-5, 'Foliage outside culling bounds');
      }
    }
    const lean = crowns.map(({ geometry }) => {
      const pos = geometry.attributes.position;
      let sum = 0;
      for (let i = 0; i < pos.count; i++) sum += pos.getX(i);
      return sum / pos.count;
    });
    assert.ok(lean[0] > lean[1] + 0.1 && lean[1] > 0, 'Lost the windswept crown');
  }
}
console.log('Verified coastal cypresses, fern beds and shared geometry in both detail modes.');


// The four sails share one surface. Every horizontal rib must remain pinned
// while the centre of each section bulges out of the plane.
const rotor = new Scene();
millWheel(rotor, kit(rotor));
const sails = rotor.getObjectByName('windmill-linen');
assert.equal(sails.count, 4);
const { position, uv } = sails.geometry.attributes;
let raised = 0;
for (let i = 0; i < position.count; i++) {
  const row = uv.getY(i) * 5;
  if (Math.abs(row - Math.round(row)) < 1e-5)
    assert.ok(Math.abs(position.getZ(i) + 0.068) < 1e-5, 'Detached sail');
  if (position.getZ(i) > 0.1) raised++;
}
assert.ok(raised > 0);
const beacon = new Scene();
const panes = {};
const tower = kit(beacon, true, panes);
signalTower(tower.add, 13, 0x376275);
tower.finish();
assert.equal(beacon.children.find((part) => part.material === panes).count, 10);
for (const part of [...beacon.children, ...rotor.children])
  assert.ok(part.instanceMatrix.array.every(Number.isFinite));
const sweep = beaconBeam(beacon, 0, 14, 0);
const light = beacon.getObjectByName('lighthouse-beam');
const camera = { position: new Vector3(0, 2, 20) };
sweep(0, 0, 0, camera);
assert.equal(light.visible, false);
sweep(0, 1, 0, camera);
assert.equal(light.visible, true);
const heading = light.rotation.y;
sweep(2, 1, 0.8, camera);
assert.notEqual(light.rotation.y, heading);
camera.position.z = 150;
sweep(2, 1, 0.8, camera);
assert.equal(light.visible, false);
console.log('Verified the four sails, lantern panes and moving beam.');

for (const lite of [true, false]) {
  const grain = wheatStalk(lite);
  const count = grain.index.count / 3;
  assert.ok(count > 0 && count <= (lite ? 32 : 68));
  assert.equal(grain.attributes.position.count, grain.attributes.color.count);
  grain.computeBoundingBox();
  assert.ok(grain.boundingBox.min.y < 0 && grain.boundingBox.max.y >= 1);
  console.log('Verified wheat in', lite ? 'lite' : 'full', 'mode:', count, 'triangles per stalk.');
}
