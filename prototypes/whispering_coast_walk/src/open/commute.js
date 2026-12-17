import { SCENES } from '../config/scenes.js';
import { SPACE_CONNECTIONS } from '../world/definitions/connections.js';
import { centers, doors, resources, distance, roads, ground } from './land.js';
import { entry, exit, roomFloor, stationX, indoorPath } from './rooms.js';

const workplaces = {
  market_stall: doors.horn_shop,
  inn_front: doors.seabreeze_inn,
  blacksmith_front: doors.blacksmith_shop,
  windmill_yard: doors.windmill_mill,
  mill_workbench: doors.windmill_mill,
  herb_greenhouse: doors.herb_greenhouse,
  fish_market: doors.fish_market,
  warehouse_door: doors.port_warehouse,
  lighthouse_base: doors.beacon,
  well_side: doors.well,
  east_arch: { x: -60, z: 16 },
  fishing_spot_west: 'pier_fish_trap_01',
  wheat_field: 'hill_wheat_plot_01',
  sheep_pasture: 'pasture_wool_01',
  iron_ore_crate: 'blacksmith_iron_crate_01',
  blacksmith_timber_stack: 'blacksmith_timber_stack_01',
  west_flowers: 'f1',
  lina_meadow: 'f3',
};
export function onRoad(from, to) {
  const i = SPACE_CONNECTIONS.findIndex(
    (e) => [e.from.spaceId, e.to.spaceId].includes(from) && [e.from.spaceId, e.to.spaceId].includes(to),
  );
  if (i < 0) return [];
  const line = roads[i];
  return SPACE_CONNECTIONS[i].from.spaceId === from ? line : line.slice().reverse();
}

function atPoi(r, poiId, world) {
  const space = SCENES[r.sceneId],
    poi = space.pois[poiId];
  if (space.type === 'interior') {
    if (!poi) return entry;
    return { x: stationX(poi.x) + (poi.x > 0.6 ? -0.94 : 0.94), z: -0.72 };
  }
  const base = centers[r.sceneId];
  if (!poi) return base;
  const dest = workplaces[poiId];
  if (typeof dest === 'string') {
    const [x, z] = resources[dest];
    return { x, z };
  }
  if (dest) return dest;
  let x = base.x + (poi.x - 0.5) * 21,
    z = base.z + (poi.y - 0.72) * 18;
  for (let j = 0; j < 9 && !world.walkable(x, z); j++) {
    x += (base.x - x) * 0.32;
    z += (base.z - z) * 0.32;
  }
  return { x, z };
}

// At a door the local room origin changes. Between outdoor districts the
// coordinates stay continuous, including when the schedule changes mid-trip.
export function commutes(people, world, floor = roomFloor) {
  const byId = new Map(people.map((t) => [t.ref.id, t]));
  function place(t, point) {
    const indoor = SCENES[t.ref.sceneId].type === 'interior';
    t.pos.set(point.x, indoor ? 0 : ground(point.x, point.z), point.z);
    t.ref.walkPosition = { x: point.x, z: point.z, sceneId: t.ref.sceneId };
  }
  for (const t of people) {
    const r = t.ref,
      at = r.walkPosition;
    const valid =
      at?.sceneId === r.sceneId &&
      Number.isFinite(at.x) &&
      Number.isFinite(at.z) &&
      (centers[r.sceneId] ? world.walkable : floor)(at.x, at.z);
    place(t, valid ? at : atPoi(r, r.currentPoiId, world));
    t.actor.root.rotation.y = Math.PI;
  }
  // Reserve distinct standing places without changing the POI used by the economy.
  function reserve(t, dest) {
    const space = t.ref.sceneId;
    const walkable = centers[space] ? world.walkable : floor;
    const others = people.filter((other) => other !== t && other.ref.sceneId === space && other.slot);
    for (let i = 0; i < 25; i++) {
      const radius = i === 0 ? 0 : i <= 8 ? 0.98 : 1.86;
      const a = (i * Math.PI) / (i <= 8 ? 4 : 8);
      const candidate = { x: dest.x + radius * Math.cos(a), z: dest.z + radius * Math.sin(a) };
      if (walkable(candidate.x, candidate.z) && others.every((o) => distance(o.slot, candidate) > 0.84))
        return candidate;
    }
    return dest;
  }
  function plan(t, step) {
    const r = t.ref;
    t.slot = null;
    if (step?.kind === 'exit') return indoorPath(t.pos, exit, floor);
    let dest =
      step?.kind === 'door' ? doors[SCENES[step.toSceneId].buildingId] : atPoi(r, r.targetPoiId, world);
    if (!step) dest = t.slot = reserve(t, dest);
    if (!centers[r.sceneId]) return indoorPath(t.pos, dest, floor);
    let stops = [dest];
    if (step?.kind === 'path') {
      const line = onRoad(r.sceneId, step.toSceneId);
      let nearest = 0;
      for (let i = 1; i < line.length; i++)
        if (distance(t.pos, line[i]) < distance(t.pos, line[nearest])) nearest = i;
      stops = line.slice(nearest);
    }
    const waypoints = [];
    let start = t.pos;
    for (const end of stops) {
      if (distance(start, end) < 0.05) continue;
      const leg = world.path(start, end);
      if (!leg.length) return null;
      waypoints.push(...leg);
      start = leg.at(-1);
      if (world.walkable(end.x, end.z) && world.walkable((start.x + end.x) / 2, (start.z + end.z) / 2)) {
        waypoints.push(end);
        start = end;
      }
    }
    return waypoints;
  }
  function advance(r, step, minutes, enter) {
    const t = byId.get(r.id);
    const key = r.sceneId + '/' + (step?.portalId || r.targetPoiId);
    if (t.key !== key) {
      t.key = key;
      t.path = plan(t, step);
      if (!t.path) {
        console.warn('无法抵达居民目标', r.id, key);
        r.isMoving = false;
        return;
      }
    }
    if (!t.path) return;
    let remaining = minutes * (centers[r.sceneId] ? 3.8 : 2.65);
    const x = t.pos.x,
      z = t.pos.z;
    while (remaining > 0 && t.path.length) {
      const dest = t.path[0],
        d = distance(t.pos, dest);
      if (d <= remaining) {
        place(t, dest);
        t.path.shift();
      } else
        place(t, {
          x: t.pos.x + ((dest.x - t.pos.x) * remaining) / d,
          z: t.pos.z + ((dest.z - t.pos.z) * remaining) / d,
        });
      remaining -= d;
    }
    const dx = t.pos.x - x,
      dz = t.pos.z - z;
    if (Math.hypot(dx, dz) > 0.0001) {
      const turn = Math.atan2(-dx, -dz) - t.actor.root.rotation.y;
      t.actor.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-17 * minutes));
    }
    r.isMoving = !!t.path.length;
    r.animState = r.isMoving ? 'walk' : 'idle';
    if (r.isMoving) {
      r.currentPoiId = null;
      return;
    }
    if (step) {
      enter(r, step);
      t.key = null;
      place(
        t,
        step.kind === 'door'
          ? entry
          : step.kind === 'exit'
            ? doors[SCENES[step.fromSceneId].buildingId]
            : t.pos,
      );
      return;
    }
    const poi = SCENES[r.sceneId].pois[r.targetPoiId];
    if (poi) {
      r.currentPoiId = r.targetPoiId;
      r.x = poi.x;
      r.y = poi.y;
      if (!centers[r.sceneId]) t.actor.root.rotation.y = Math.PI;
    }
  }
  return advance;
}
