import * as T from './vendor/three.module.min.js';
import { SCENES } from '../config/scenes.js';
import { BUILDINGS } from '../world/definitions/buildings.js';
import { createRoom, roomFloor, furnishedFloor, indoorPath, entry, flat } from './rooms.js';
import { commutes, onRoad } from './commute.js';
import { dom, state, tour, curScene, showToast } from '../state.js';
import { buildNavGrid } from '../engine/nav.js';
import { updateTimeHeaderUI, updateQuestUI, updateQuickWarpUI } from '../game/dialogue.js';
import { interactWith } from '../game/combat.js';
import { routeTo } from '../game/travel.js';
import { landscape, centers, doors, resources, district, clamp, distance, ground } from './land.js';
import { loadVillage } from './library.js';
import { loadNature } from './nature.js';
import { scenery } from './scenery.js';
import { hasResidentWorkCargo } from '../world/simulation/resident-work.js';
import { figure } from './actor.js';
import { pickup } from './figures.js';

export async function createExplorer() {
  let library = null,
    nature = null;
  if (new URLSearchParams(location.search).get('art') !== 'classic') {
    try {
      [library, nature] = await Promise.all([
        loadVillage(),
        loadNature().catch((error) => {
          console.warn('Using basic trees and shore.', error);
          return null;
        }),
      ]);
    } catch (err) {
      nature = null;
      console.warn('Village models unavailable, using procedural buildings.', err);
      showToast('街区素材加载失败，已切换到基础建筑。', 4500);
    }
  }
  const canvas = document.querySelector('#outdoors');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const gl = renderer.getContext(),
    debug = gl.getExtension('WEBGL_debug_renderer_info');
  const lite =
    innerWidth < 780 ||
    !!(debug && /swiftshader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)));
  renderer.shadowMap.enabled = !lite;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.055, 350);
  const world = landscape();
  const sky = scenery(scene, world, lite, library, nature);
  canvas.dataset.nature = nature ? 'detailed' : 'basic';
  canvas.dataset.art = library ? 'village' : 'classic';
  const hero = figure();
  scene.add(hero.root);
  const p = hero.root.position;
  const rooms = new Map();
  let room = null;
  let yaw = 1.25;
  let pitch = 0.155,
    zoom = 7.6,
    drag = null,
    air = 0,
    vertical = 0,
    fast = false;
  let trail = [],
    goal = null,
    near = null,
    steer = false;

  const people = state.residents.map((ref) => {
    const actor = figure(ref.id);
    scene.add(actor.root);
    return { actor, ref, kind: 'npc', label: '与' + ref.shortName + '交谈', pos: actor.root.position };
  });
  const floor = library ? furnishedFloor : roomFloor;
  const advanceResident = commutes(people, world, floor);
  const things = [];
  for (const building of Object.values(BUILDINGS)) {
    const space = SCENES[building.exteriorSceneId];
    const enter = !!building.interiorSceneId;
    const ref = enter
      ? space.portals.find((a) => a.id === building.entrancePortalId)
      : space.hotspots.find((a) => a.id === building.exteriorPoiId);
    things.push({
      pos: doors[building.id],
      ref,
      kind: enter ? 'portal' : 'lore',
      label: (enter ? '进入' : '查看') + building.name,
    });
  }
  things.push({
    pos: doors.well,
    ref: SCENES.town.hotspots.find((a) => a.healWell),
    kind: 'lore',
    label: '汲取井水',
  });
  // The same log can be read on foot in both map views.
  const log = SCENES.old_pier.hotspots.find(a => a.id === 'lighthouse_log');
  const desk = new T.Group();
  const board = (w, h, d, color, x, y, z, angle = 0) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color }));
    mesh.position.set(x, y, z);
    mesh.rotation.z = angle;
    mesh.castShadow = true;
    desk.add(mesh);
  };
  board(.19, 1.08, .19, 0x694029, 0, .54, 0);
  board(1.1, .11, .72, 0x874d2e, 0, 1.06, 0);
  board(1.14, .04, .75, 0xba873d, 0, 1.13, 0);
  for (const sign of [-1, 1]) board(.43, .06, .56, 0xffedb9, sign * .214, 1.205, 0, sign * .12);
  board(.043, .016, .64, 0xba4421, .04, 1.235, .05);
  const logMarker = new T.Mesh(new T.OctahedronGeometry(.14), new T.MeshBasicMaterial({ color: 0xffdf76 }));
  desk.add(logMarker);
  desk.position.set(62, ground(62, 20), 20);
  scene.add(desk);
  things.push({ pos: { x: 61.25, z: 20.6 }, ref: log, kind: 'lore', label: log.prompt });
  for (const ref of state.resourceNodes) {
    if (!resources[ref.id]) continue;
    const [x, z] = resources[ref.id],
      model = pickup(ref);
    scene.add(model);
    model.position.set(x, ground(x, z), z);
    things.push({ ref, model, pos: model.position, kind: 'resource', label: ref.prompt });
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, lite ? Math.min(1, (tour ? 1280 : 900) / innerWidth) : 1.5),
    );
    renderer.setSize(innerWidth, innerHeight, false);
  }
  resize();
  window.addEventListener('resize', resize);
  const blocked = () => state.dialogue.open || state.worldMapOpen || dom.townPanel.open || state.iris.active;
  canvas.addEventListener('pointerdown', (e) => {
    if (blocked() || drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    steer = false;
    yaw += (e.clientX - drag.x) * 0.006;
    pitch = clamp(pitch + (e.clientY - drag.y) * 0.005, -0.32, 1.15);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  canvas.addEventListener('lostpointercapture', () => (drag = null));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (inspecting) return;
      zoom = clamp(zoom + e.deltaY * 0.009, 1.46, 15);
      e.preventDefault();
    },
    { passive: false },
  );
  const marker = document.createElement('span');
  marker.id = 'outdoorPosition';
  marker.setAttribute('aria-label', '旅人位置');
  document.querySelector('.world-map-canvas').append(marker);
  const art = document.querySelector('.world-map-art');
  art.loading = 'eager';
  function minimap() {
    const ctx = dom.mctx;
    if (state.worldMapOpen) {
      const location = room ? doors[curScene().buildingId] : p;
      marker.style.left = (location.x / 200 + 0.5) * 100 + '%';
      marker.style.top = (location.z / 140 + 0.58) * 100 + '%';
    }
    if (!art.naturalWidth) return;
    ctx.save();
    ctx.fillStyle = '#527c83';
    ctx.fillRect(0, 0, 120, 120);
    if (room) {
      ctx.fillStyle = '#aa7249';
      ctx.fillRect(8, 10, 104, 100);
      ctx.fillStyle = '#ffe6a1';
      for (const t of room.targets) {
        ctx.fillRect(57 + t.pos.x * 8, 42 + t.pos.z * 12, 7, 7);
      }
      ctx.translate(60 + p.x * 8, 45 + p.z * 12);
    } else {
      ctx.drawImage(
        art,
        (p.x / 200 + 0.5) * art.naturalWidth - 240,
        (p.z / 140 + 0.58) * art.naturalHeight - 240,
        480,
        480,
        0,
        0,
        120,
        120,
      );
      ctx.translate(60, 60);
      ctx.fillStyle = '#fff1a3';
      for (const a of trail) ctx.fillRect((a.x - p.x) * 1.98, (a.z - p.z) * 1.77, 2, 2);
    }
    ctx.rotate(yaw);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1b333c';
    ctx.stroke();
    ctx.fillStyle = 'white';
    ctx.fill();
    ctx.restore();
  }
  function cancel() {
    trail = [];
    goal = null;
  }
  function navigate(sceneId, stop) {
    cancel();
    const target = SCENES[sceneId],
      outside = target.exteriorSceneId || sceneId;
    if (room) {
      const leaving = state.currentSceneId !== sceneId;
      const item = leaving
        ? room.targets.find((t) => t.kind === 'portal')
        : stop?.residentId
          ? people.find((t) => t.ref.id === stop.residentId && t.ref.sceneId === sceneId)
          : room.targets.find((t) => t.ref.id === (stop?.nodeId || stop?.hotspotId));
      if (!item) return showToast('目标已离开，请重新查看小镇手记。');
      if (item.kind === 'resource' && item.ref.collected)
        return showToast('这里已被采过，请查看委托里的最新货源。');
      trail = indoorPath(p, item.pos, floor);
      goal = { item, sceneId, stop };
      return;
    }
    const route = routeTo(outside);
    if (!route) return;
    const via = [];
    for (const step of route) {
      via.push(...onRoad(step.fromSpaceId, step.toSpaceId).slice(1));
    }
    const item = target.buildingId
      ? things.find((t) => t.ref.targetScene === sceneId)
      : stop?.residentId
        ? people.find((t) => t.ref.id === stop.residentId)
        : things.find((t) => t.ref.id === (stop?.nodeId || stop?.hotspotId));
    if (stop?.nodeId && (!item || item.ref.collected))
      return showToast('这里已被采过，请查看委托里的最新货源。');
    via.push(item?.pos || centers[outside]);
    let start = p;
    for (const dest of via) {
      if (distance(start, dest) < 0.8) continue;
      const segment = world.path(start, dest);
      if (!segment.length) {
        cancel();
        showToast('找不到通路，请靠近后再试。');
        return;
      }
      trail.push(...segment);
      start = segment.at(-1);
    }
    goal = { item, sceneId, stop };
    steer = true;
    showToast('步行前往' + target.name + ' · 手动移动可取消');
  }
  function changeDistrict(id) {
    if (id === state.currentSceneId) return;
    state.currentSceneId = id;
    const loc = curScene().spawnDefault;
    Object.assign(state.char, { x: loc.x, y: loc.y, nearInteract: null });
    buildNavGrid();
    updateTimeHeaderUI();
    updateQuestUI();
    updateQuickWarpUI();
  }
  function move(dt) {
    const key = (k) => Number(state.keys.has(k));
    let right = key('KeyD') - key('KeyA') + key('ArrowRight') - key('ArrowLeft') + state.joyVec.x;
    let ahead = key('KeyW') - key('KeyS') + key('ArrowUp') - key('ArrowDown') - state.joyVec.y;
    let dx = right * Math.cos(yaw) + ahead * Math.sin(yaw),
      dz = right * Math.sin(yaw) - ahead * Math.cos(yaw);
    let length = Math.hypot(dx, dz);
    const run = fast || key('ShiftLeft') || key('ShiftRight');
    let step = dt * (room ? (run ? 5.1 : 3.1) : run ? 8.8 : 4.8);
    if (length > 0.06) cancel();
    else if (trail.length) {
      const at = trail[0];
      if (steer && !drag && trail.length > 2) {
        const lead = trail[Math.min(6, trail.length - 1)];
        const turn = Math.atan2(lead.x - p.x, p.z - lead.z) - yaw;
        yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-3 * dt));
      }
      dx = at.x - p.x;
      dz = at.z - p.z;
      length = Math.hypot(dx, dz);
      step = Math.min(6.3 * dt, length);
      if (length <= step + 0.001) trail.shift();
    } else return 0;
    if (length < 0.001) return 0;
    const x = p.x + (dx * step) / length,
      z = p.z + (dz * step) / length;
    const beforeX = p.x,
      beforeZ = p.z;
    const walkable = room ? floor : world.walkable;
    if (walkable(x, p.z)) p.x = x;
    if (walkable(p.x, z)) p.z = z;
    if (!room && trail.length && distance(p, trail[0]) > 3) cancel();
    const a = Math.atan2(-dx, -dz) - hero.root.rotation.y;
    hero.root.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * (1 - Math.exp(-16 * dt));
    if (!room) changeDistrict(district(p));
    return Math.hypot(p.x - beforeX, p.z - beforeZ) / Math.max(dt, 0.001);
  }
  const viewButton = document.querySelector('#btnRoomView');
  let inspecting = false,
    orbitPitch = 0;
  function setView(firstPerson) {
    inspecting = firstPerson;
    viewButton.textContent = inspecting ? '第三人称' : '第一人称';
    viewButton.setAttribute('aria-pressed', String(inspecting));
  }
  function toggleRoomView() {
    if (!room || blocked()) return;
    if (!inspecting) orbitPitch = pitch;
    pitch = inspecting ? orbitPitch : 0.079;
    setView(!inspecting);
  }
  viewButton.addEventListener('click', toggleRoomView);
  function orbit() {
    const eyeLevel = T.MathUtils.lerp(
      1.55,
      room ? (library ? 1.68 : 1.27) : 1.91,
      T.MathUtils.smoothstep(zoom, 1.55, 4.4),
    );
    const aim = new T.Vector3(p.x, p.y + eyeLevel + air * 0.7, p.z);
    const direction = new T.Vector3(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );
    if (inspecting) {
      hero.root.visible = false;
      // Keep the lens on the room side of the raised door latch.
      camera.position.set(p.x, p.y + 1.87 + air, Math.min(p.z, 4.21));
      camera.lookAt(aim.copy(camera.position).sub(direction));
      return;
    }
    let radius = zoom;
    // The workstation is solid behind the traveler. Stop the camera on the
    // aisle side when looking back toward the door, including at close range.
    if (room && library && direction.z < -0.01) {
      radius = Math.min(radius, Math.max(0.31, (p.z + 1.46) / -direction.z));
    }
    if (room && direction.y < 0) radius = Math.min(radius, (aim.y - 0.22) / -direction.y);
    for (let r = 0.2; !room && r <= zoom; r += 0.16) {
      const x = aim.x + direction.x * r,
        z = aim.z + direction.z * r,
        y = aim.y + direction.y * r;
      if (!world.free(x, z, 0.18, y) || y < ground(x, z) + 0.28) {
        radius = Math.max(0.26, r - 0.22);
        break;
      }
    }
    hero.root.visible = radius > 1.13;
    camera.position.copy(aim).addScaledVector(direction, radius);
    if (room && library) {
      // Let the visitor see the work surface past the traveler's shoulder.
      const slide =
        1.18 *
        T.MathUtils.smoothstep(radius, 1.5, 3.4) *
        Math.max(0, direction.z) *
        (1 - T.MathUtils.smoothstep(Math.abs(p.x), 2, 4.1)) *
        Math.min(1, camera.aspect);
      camera.position.x += slide;
      aim.x += slide * 0.48;
    }
    camera.lookAt(aim);
  }
  function residents(dt) {
    for (const t of people) {
      const { ref: r, actor, pos } = t;
      const inside = !!SCENES[r.sceneId].buildingId;
      actor.root.visible = room ? r.sceneId === state.currentSceneId : !inside;
      if (!actor.root.visible) continue;
      const parent = room?.scene || scene;
      if (actor.root.parent !== parent) parent.add(actor.root);
      if (state.dialogue.open && state.dialogue.residentId === r.id)
        actor.root.rotation.y = Math.atan2(pos.x - p.x, pos.z - p.z);
      const busy = !r.isMoving && r.currentPoiId && r.workId;
      actor.animate(
        dt,
        r.isMoving ? (inside ? 2.65 : 3.8) : 0,
        state.elapsed,
        0,
        busy ? 0.19 * (1 + Math.sin(state.elapsed * 4)) : 0,
        room ? flat : ground,
        hasResidentWorkCargo(state, r.id),
      );
    }
  }
  function valid(t) {
    return (
      t?.pos &&
      distance(t.pos, p) < (room ? 1.47 : 2.35) &&
      (t.kind !== 'npc' || t.actor.root.visible) &&
      (t.kind !== 'resource' || !t.ref.collected) &&
      (t.kind === 'npc' || !t.ref.sceneId || t.ref.sceneId === state.currentSceneId)
    );
  }
  function interact(t, arrival) {
    if (!valid(t)) return showToast('目标已离开，请在手记中查看位置。');
    cancel();
    near = t;
    state.char.nearInteract = t;
    interactWith(t);
    if (t.kind === 'resource' && t.ref.collected) showToast('已收取 · ' + t.ref.name);
    if (t.kind === 'portal' && state.iris.active && arrival && (room || arrival.stop))
      state.iris.destination = { sceneId: arrival.sceneId, stop: arrival.stop };
  }
  function update(dt) {
    logMarker.visible = state.harbor.stage === 'log';
    logMarker.position.y = 1.8 + .12 * Math.sin(state.elapsed * 2.8);
    logMarker.rotation.y = state.elapsed;
    const speed = blocked() ? 0 : move(dt);
    p.y = room ? 0 : ground(p.x, p.z);
    vertical -= dt * 18;
    air = Math.max(0, air + vertical * dt);
    if (!air) vertical = 0;
    const gather =
      state.char.actionName === 'gather'
        ? Math.sin((Math.PI * state.char.actionTimer) / state.char.actionDuration)
        : 0;
    hero.animate(dt, speed, state.elapsed, air, gather, room ? flat : ground);
    residents(dt);
    near = null;
    for (const t of [...(room?.targets || things), ...people]) {
      if (t.model) t.model.visible = !t.ref.collected;
      if (valid(t) && (!near || distance(t.pos, p) < distance(near.pos, p))) near = t;
    }
    state.char.nearInteract = near;
    dom.btnInteract.classList.toggle('glow', !!near);
    if (!blocked() && goal && !trail.length) {
      const arrived = goal;
      cancel();
      const person = arrived.stop?.residentId && people.find(t => t.ref.id === arrived.stop.residentId);
      if (person && (person.ref.sceneId !== arrived.sceneId || (person === arrived.item && !valid(person))) &&
          (arrived.stop.retries || 0) < 5) {
        navigate(person.ref.sceneId, { ...arrived.stop, retries: (arrived.stop.retries || 0) + 1 });
      } else if (arrived.item) interact(arrived.item, arrived);
      else showToast('已抵达 · ' + curScene().name);
    }
    dom.worldPrompt.classList.toggle('visible', !!near && !blocked());
    if (near) dom.worldPromptText.textContent = near.label;
    state.particles.length = state.floatingTexts.length = 0;
  }
  function draw() {
    orbit();
    if (room) room.light(camera, Math.max(0, Math.min(0.05, state.elapsed - lastDraw)));
    else sky(state.elapsed, p, camera, state.worldClock.minuteOfDay, state.weather);
    lastDraw = state.elapsed;
    renderer.shadowMap.enabled = !lite || !!(room && library);
    renderer.render(room?.scene || scene, camera);
    minimap();
  }
  let lastScene = null,
    lastDraw = 0;
  function sync() {
    const space = curScene();
    if (lastScene === space.id) return;
    const previous = SCENES[lastScene];
    lastScene = space.id;
    if (previous && !previous.buildingId && !space.buildingId) return;
    const initial = previous ? null : state.savedOutdoor;
    if (space.buildingId) {
      if (!rooms.has(space.id)) rooms.set(space.id, createRoom(space, state, library));
      room = rooms.get(space.id);
      room.scene.add(hero.root);
      const spawn = initial?.room === space.id && floor(initial.x, initial.z) ? initial : entry;
      p.set(spawn.x, 0, spawn.z);
      yaw = Number.isFinite(spawn.yaw) ? spawn.yaw : 0;
      pitch = library ? 0.31 : 0.35;
      zoom = library ? 5.86 : 6.3;
    } else {
      room = null;
      scene.add(hero.root);
      const restored =
        initial && !initial.room && world.walkable(initial.x, initial.z) && district(initial) === space.id;
      const spawn = restored ? initial : doors[previous?.buildingId] || centers[space.id];
      p.set(spawn.x, ground(spawn.x, spawn.z), spawn.z);
      yaw = Number.isFinite(spawn.yaw) ? spawn.yaw : previous ? 0 : 1.25;
      pitch = tour && !previous ? tour[4] : 0.155;
      zoom = tour && !previous ? tour[5] : 7.6;
    }
    setView(false);
    hero.root.rotation.y = previous && !room ? Math.PI : -yaw;
    document.body.classList.add('exploring');
    document.body.classList.toggle('inside3d', !!room);
    dom.worldPrompt.classList.remove('visible');
    dom.btnDash.title = '按住奔跑 [Shift]';
    dom.btnDash.querySelector('.skill-name').textContent = '奔跑';
    fast = false;
    air = vertical = 0;
    near = null;
    state.keys.clear();
    cancel();
    residents(0);
  }
  sync();
  return {
    active: true,
    get indoor() {
      return !!room;
    },
    advanceResident,
    toggleRoomView,
    sync,
    draw,
    update,
    navigate,
    cancel,
    save: () => ({ x: p.x, z: p.z, yaw, ...(room ? { room: state.currentSceneId } : {}) }),
    valid,
    jump() {
      if (!air && !blocked()) vertical = 6.4;
    },
    setRun(on) {
      fast = on;
    },
    interact() {
      if (near && !blocked()) interact(near);
    },
  };
}
