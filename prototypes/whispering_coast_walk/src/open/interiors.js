import * as T from './vendor/three.module.min.js';
import { villageBatch } from './library.js';
import { batch } from './interior-kit.js';
import { shell } from './interior-shell.js';
import { furnishRoom } from './workshops.js';
import { pickup } from './figures.js';
import { getItemCount } from '../world/entities/inventory.js';

export function buildInterior(space, state, library, targets) {
  const id = space.buildingId,
    scene = new T.Scene(),
    animations = [];
  const forge = id === 'blacksmith_shop',
    green = id === 'herb_greenhouse',
    fish = id === 'fish_market';
  scene.background = new T.Color(0x25383d);
  const decor = villageBatch(library, scene);
  const { walls, roof, sky, overhead } = shell(scene, id, decor);
  const stock = new T.Group();
  stock.name = 'inventory';
  scene.add(stock);
  const goods = batch(stock);
  furnishRoom(id, scene, decor, goods, animations);
  goods.finish();
  decor.finish();
  for (const target of targets)
    if (target.kind === 'resource') {
      target.model = pickup(target.ref);
      target.model.position.set(target.pos.x, 0.874, -2.291);
      scene.add(target.model);
    }
  const ambient = new T.HemisphereLight(0xe3ecff, 0xe5b7a8, 1.43);
  const sun = new T.DirectionalLight(green || fish ? 0xfff4d5 : 0xffe3af, 1.71);
  sun.position.set(-8, 9, -4);
  sun.castShadow = true;
  const resolution = window.innerWidth < 780 ? 512 : 1024;
  sun.shadow.mapSize.set(resolution, resolution);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.2, far: 27 });
  sun.shadow.normalBias = 0.022;
  sun.shadow.bias = -0.00023;
  sun.shadow.intensity = 0.86;
  const lamps = new T.PointLight(0xffb35f, 12, 10, 1.5);
  lamps.position.set(0, 3.41, -1.24);
  const fill = new T.DirectionalLight(0xffebd4, 0.64);
  fill.position.set(3.5, 4, 5);
  scene.add(ambient, sun, lamps, fill);
  function light(camera, dt) {
    const { x, y, z } = camera.position;
    walls[0].visible = z > -4.4;
    walls[1].visible = x < 5.54;
    walls[2].visible = z < 4.57;
    walls[3].visible = x > -5.54;
    roof.visible = y < 4.83;
    overhead.visible = y < 4.36;
    const night = state.timeIndex === 2,
      sunset = state.timeIndex === 1;
    sky.color.set(night ? 0x365385 : sunset ? 0xffaa76 : 0xffffff);
    ambient.intensity = night ? 0.64 : forge ? 0.82 : 1.04;
    sun.intensity = night ? 0.27 : sunset ? 1.59 : forge ? 1.48 : 2.71;
    fill.intensity = night ? 0.28 : green || fish ? 0.92 : 0.72;
    lamps.intensity = night ? 29 : forge ? 12 : 15;
    stock.visible = getItemCount(state.inventories.buildings[id], space.stockDisplay.item) > 0;
    const working = state.productionJobs.some((job) => job.buildingId === id && job.status === 'running');
    for (const animate of animations) animate(state.elapsed, dt, working);
  }
  return { scene, targets, light };
}
