const { test, expect } = require('@playwright/test');

const base = 'http://127.0.0.1:4173/prototypes/whispering_coast_walk/?view=3d';
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, viewport: { width: 800, height: 540 } });
test.setTimeout(90000);

test('explore on foot, harvest, orbit, then restore the exact location', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await expect(page.locator('body')).toHaveClass(/exploring/);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  await expect(page.locator('#outdoors')).toHaveAttribute('data-nature', 'detailed');
  const pose = () => page.evaluate(async () => (await import('./src/state.js')).state.explorer.save());
  const start = await pose();
  await page.keyboard.down('w');
  await page.waitForFunction(async () => (await import('./src/state.js')).state.explorer.save().x > -54);
  await page.keyboard.up('w');
  await page.mouse.move(375, 240);
  await page.mouse.down();
  await page.mouse.move(490, 236);
  await page.mouse.up();
  expect((await pose()).yaw).toBeGreaterThan(start.yaw + 0.5);
  const result = await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const before = s.journal.flowersCollected;
    const { x, z, yaw } = s.explorer.save();
    const a = Math.atan2(-48 - x, z - 18) - yaw;
    // Walk towards the windflower patch using camera-relative input.
    s.joyVec.x = Math.sin(a);
    s.joyVec.y = -Math.cos(a);
    for (let i = 0; i < 60 && s.char.nearInteract?.ref.id !== 'f3'; i++) s.explorer.update(0.05);
    s.joyVec.x = s.joyVec.y = 0;
    s.explorer.interact();
    return s.journal.flowersCollected - before;
  });
  expect(result).toBeGreaterThan(0);
  await page.locator('#btnResetQuest').evaluate((button) => button.click());
  await page.waitForFunction(async () => {
    const { state: s } = await import('./src/state.js');
    return s.char.nearInteract?.ref === s.resourceNodes.find((node) => node.id === 'f3');
  });
  const beforeReload = await pose();
  await page.reload();
  await expect(page.locator('body')).toHaveClass(/exploring/);
  expect(await pose()).toEqual(beforeReload);
  expect(errors).toEqual([]);
});

test('all six roads in both directions, five interiors and their exits', async ({ page }) => {
  await page.goto(base);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const report = await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const { centers, doors, distance, ground } = await import('./src/open/land.js');
    const { SCENES } = await import('./src/config/scenes.js');
    const { update } = await import('./src/game/update.js');
    const { startSceneTransition } = await import('./src/game/dialogue.js');
    const { BUILDINGS } = await import('./src/world/definitions/buildings.js');
    const { walkTo } = await import('./src/game/travel.js');
    const ex = s.explorer;
    const pose = () => ex.save();
    let maxStep = 0;
    const advance = () => {
      update(0.05);
      ex.sync();
    };
    function walk(id) {
      walkTo(id);
      for (let i = 0; i < 1400; i++) {
        const prev = pose();
        advance();
        if (s.iris.active) break;
        const step = distance(prev, pose());
        maxStep = Math.max(maxStep, step);
        if (!step) break;
      }
    }
    const missed = [];
    let highest = 0;
    for (const id of [
      'town',
      'windmill_hill',
      'inn_street',
      'town',
      'old_pier',
      'coast',
      'old_pier',
      'town',
      'inn_street',
      'windmill_hill',
      'town',
      'coast',
    ]) {
      walk(id);
      const at = pose();
      highest = Math.max(highest, ground(at.x, at.z));
      if (s.currentSceneId !== id || s.iris.active || distance(at, centers[id]) > 1) missed.push(id);
    }
    const entered = [];
    for (const b of Object.values(BUILDINGS)) {
      if (!b.interiorSceneId) continue;
      walk(b.interiorSceneId);
      for (let i = 0; i < 22; i++) advance();
      if (s.currentSceneId !== b.interiorSceneId || !ex.active || !ex.indoor) break;
      entered.push(s.currentSceneId);
      const exit = SCENES[s.currentSceneId].portals.find((a) => a.kind === 'exit');
      startSceneTransition(exit.targetScene, exit.targetSpawn);
      for (let i = 0; i < 22; i++) advance();
      if (!ex.active || ex.indoor || distance(pose(), doors[b.id]) > 0.01) missed.push(b.id);
    }
    return { maxStep, missed, highest, entered };
  });
  expect(report.missed).toEqual([]);
  expect(report.highest).toBeGreaterThan(15);
  expect(report.maxStep).toBeLessThan(0.33);
  expect(report.entered).toHaveLength(5);
});

test('journal route to the 3D fish counter, purchase, reload and walk out', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  await page.click('#btnTownPanel');
  await page.click('[data-town-tab=supply]');
  await page.getByRole('button', { name: '步行前往旧港鱼市' }).click();
  const arrival = await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    for (let i = 0; i < 1400 && !s.dialogue.open; i++) update(0.05);
    return s.explorer.save();
  });
  expect(arrival.room).toBe('fish_market_interior');
  await expect(page.locator('#outdoors')).toBeVisible();
  await page.click('#dialogueBody');
  await page.getByRole('button', { name: /购买 鲜鱼/ }).click();
  await page.reload();
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const after = await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const { getItemCount } = await import('./src/world/entities/inventory.js');
    const { update } = await import('./src/game/update.js');
    const pos = s.explorer.save();
    s.keys.add('KeyD');
    for (let i = 0; i < 26; i++) update(0.05);
    s.keys.clear();
    s.keys.add('KeyS');
    for (let i = 0; i < 36; i++) update(0.05);
    s.keys.clear();
    const action = s.char.nearInteract?.ref.kind;
    s.explorer.interact();
    for (let i = 0; i < 24; i++) update(0.05);
    return {
      pos,
      action,
      location: s.currentSceneId,
      fish: getItemCount(s.inventory, 'fish_raw'),
      funds: s.economy.wallets.player.balance,
    };
  });
  expect(after).toEqual({ pos: arrival, action: 'exit', location: 'old_pier', fish: 1, funds: 68 });
  expect(errors).toEqual([]);
});

test('a resident walks between outdoor districts and stops at the destination before entering a shop', async ({
  page,
}) => {
  await page.goto(base);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const { commandResident, updateResidents } = await import('./src/game/residents.js');
    const { distance, doors } = await import('./src/open/land.js');
    const r = s.residents.find((a) => a.id === 'lina');
    commandResident('lina', { sceneId: 'fish_market_interior', poiId: 'fish_counter' });
    r.decisionTimer = 1000;
    let maxStep = 0,
      walked = 0,
      doorDistance = Infinity;
    for (let i = 0; i < 2000; i++) {
      const prev = r.walkPosition;
      updateResidents(0.05);
      const next = r.walkPosition;
      if (next.sceneId === 'fish_market_interior') {
        if (prev.sceneId !== next.sceneId) doorDistance = distance(prev, doors.fish_market);
        if (r.currentPoiId === 'fish_counter') break;
      } else {
        maxStep = Math.max(maxStep, distance(prev, next));
        walked += distance(prev, next);
      }
    }
    return { walked, maxStep, doorDistance, poi: r.currentPoiId };
  });
  expect(result.poi).toBe('fish_counter');
  expect(result.walked).toBeGreaterThan(90);
  expect(result.maxStep).toBeLessThan(0.2);
  expect(result.doorDistance).toBeLessThan(0.2);
});

test('street preview shares one GLB, preserves the main save and works with missing assets', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let requests = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/village.glb')) requests++;
  });
  const demo = base + '&demo=street';
  await page.addInitScript(() => localStorage.setItem('whispering-coast-walk.save', 'existing progress'));
  await page.goto(demo);
  await expect(page.locator('#outdoors')).toHaveAttribute('data-art', 'village', { timeout: 20000 });
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const report = await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const { loadVillage } = await import('./src/open/library.js');
    const { saveGame } = await import('./src/game/save.js');
    const { update } = await import('./src/game/update.js');
    const { walkTo } = await import('./src/game/travel.js');
    const lib = await loadVillage();
    const visited = [s.currentSceneId];
    for (const next of ['inn_interior', 'inn_street', 'blacksmith_interior', 'inn_street']) {
      walkTo(next);
      for (let i = 0; i < 300; i++) {
        update(0.05);
        s.explorer.sync();
        if (s.currentSceneId === next && !s.iris.active) break;
      }
      visited.push(s.currentSceneId);
    }
    saveGame();
    return [lib.parts.size, visited, localStorage.getItem('whispering-coast-walk.save')];
  });
  expect(report).toEqual([
    56,
    ['inn_street', 'inn_interior', 'inn_street', 'blacksmith_interior', 'inn_street'],
    'existing progress',
  ]);
  expect(requests).toBe(1);
  await page.route('**/village.glb', (route) => route.abort());
  await page.reload();
  await expect(page.locator('#outdoors')).toHaveAttribute('data-art', 'classic', { timeout: 20000 });
  await expect(page.locator('body')).toHaveClass(/exploring/);
  expect(errors).toEqual([]);
});

test('the town gallery pairs every photo with its playable stop and classic view', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto(new URL('docs/visual-review/town.html', base).href);
  const stops = page.locator('nav button');
  await expect(stops).toHaveCount(14);
  for (const button of await stops.all()) {
    const id = await button.getAttribute('value');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#play')).toHaveAttribute('href', '../../?view=3d&demo=' + id);
    await expect(page.locator('#old')).toHaveAttribute('href', '../../?view=3d&demo=' + id + '&art=classic');
    await page.locator('img').evaluate((img) => img.decode());
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.locator('#play').click();
  await expect(page.locator('#outdoors')).toHaveAttribute('data-art', 'village', { timeout: 20000 });
  expect(await page.evaluate(async () => (await import('./src/state.js')).state.explorer.save().room)).toBe(
    'fish_market_interior',
  );
});

test('preview the nine characters and compare the same woodland and shore views', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto(new URL('docs/visual-review/people.html', base).href);
  await expect(page.locator('option')).toHaveCount(9);
  await expect(page.locator('canvas')).toHaveAttribute('data-engine', /three/);
  await page.selectOption('select', 'lina');
  await expect(page.locator('h2')).toContainText('莉娜');
  for (const selector of ['#frame button[value="face"]', '#motion button[value="2.7"]']) {
    await page.locator(selector).click();
    await expect(page.locator(selector)).toHaveAttribute('aria-pressed', 'true');
  }
  for (const id of ['cast', 'woods', 'reef', 'coast', 'shore']) {
    await page.locator('#tabs button[value="' + id + '"]').click();
    await expect(page.locator('#compare')).toBeVisible();
    await expect(page.locator('#old')).toHaveAttribute(
      'src',
      id === 'cast' ? 'evolution/cast-before.jpg' : 'nature/' + id + '.jpg',
    );
    if (id !== 'cast')
      await expect(page.locator('#start')).toHaveAttribute('href', '../../?view=3d&demo=' + id);
    await page.locator('#split button[value="0"]').click();
    await expect(page.locator('input')).toHaveValue('0');
    await page.locator('figure img').evaluateAll((imgs) => Promise.all(imgs.map((i) => i.decode())));
  }
  await page.setViewportSize({ width: 375, height: 780 });
  await page.locator('#tabs button[value="live"]').click();
  await expect(page.locator('canvas')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  expect(errors).toEqual([]);
});

test('reef demo loads local scans and still opens if the nature pack is missing', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /WebGL|Shader Error/i.test(m.text())) errors.push(m.text());
  });
  const requests = [];
  page.on('request', (request) => {
    if (request.url().endsWith('shore.glb')) requests.push(request.url());
  });
  await page.goto(base + '&demo=reef');
  const canvas = page.locator('#outdoors');
  await expect(canvas).toHaveAttribute('data-nature', 'detailed', { timeout: 20000 });
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const pose = await page.evaluate(async () => (await import('./src/state.js')).state.explorer.save());
  expect(pose.x).toBeCloseTo(-48.6);
  expect(pose.z).toBeCloseTo(37.6);
  expect(requests).toHaveLength(1);
  await page.route('**/shore.glb', (route) => route.abort());
  await page.reload();
  await expect(canvas).toHaveAttribute('data-nature', 'basic', { timeout: 20000 });
  await expect(canvas).toHaveAttribute('data-art', 'village');
  await expect(page.locator('body')).toHaveClass(/exploring/);
  expect(errors).toEqual([]);
});

test('furnished interiors keep every station reachable, update inventory and pause the mill when blocked', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(base + '&demo=inn');
  await expect(page.locator('body')).toHaveClass(/inside3d/, { timeout: 20000 });
  const cameraButton = page.locator('#btnRoomView');
  await page.keyboard.press('v');
  await expect(cameraButton).toHaveAttribute('aria-pressed', 'true');
  await cameraButton.click();
  await expect(cameraButton).toHaveAttribute('aria-pressed', 'false');
  const report = await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const { SCENES } = await import('./src/config/scenes.js');
    const { applySceneSwitch } = await import('./src/game/dialogue.js');
    const { loadVillage } = await import('./src/open/library.js');
    const { createRoom, entry, exit, indoorPath, furnishedFloor, roomFloor } =
      await import('./src/open/rooms.js');
    const lib = await loadVillage();
    const camera = { position: { x: 0, y: 3, z: 7 } };
    const missed = [];
    const checked = [];
    for (const space of Object.values(SCENES).filter((space) => space.type === 'interior')) {
      const id = space.buildingId;
      const inventory = { items: [] };
      const state = {
        inventories: { buildings: { [id]: inventory } },
        elapsed: 1,
        timeIndex: 0,
        productionJobs: [],
        resourceNodes: s.resourceNodes,
      };
      const room = createRoom(space, state, lib);
      const basic = createRoom(space, state, null);
      basic.light(camera, 0.04);
      room.light(camera, 0.04);
      const stock = room.scene.getObjectByName('inventory');
      if (stock.visible || !stock.children.length) missed.push(id + '/empty');
      inventory.items.push({ itemId: space.stockDisplay.item, quantity: 1 });
      state.timeIndex = 2;
      room.light(camera, 0.04);
      if (!stock.visible) missed.push(id + '/full');
      room.scene.traverse((obj) => {
        if (obj.instanceMatrix && !obj.instanceMatrix.array.every(Number.isFinite))
          missed.push(id + '/geometry');
      });
      if (id === 'windmill_mill') {
        const stone = room.scene.getObjectByName('millstone');
        const gears = room.scene.getObjectsByProperty('name', 'gear');
        state.productionJobs.push({ buildingId: id, status: 'running' });
        room.light(camera, 0.04);
        const angle = stone.rotation.y;
        if (!(angle > 0 && gears.length === 2 && gears[0].rotation.z * gears[1].rotation.z < 0))
          missed.push('motion');
        state.productionJobs[0].status = 'blocked';
        room.light(camera, 0.04);
        if (stone.rotation.y !== angle) missed.push('blocked');
      }
      applySceneSwitch(space.id, space.spawnDefault);
      s.explorer.sync();
      s.explorer.update(0.01);
      if (document.querySelector('#btnRoomView').getAttribute('aria-pressed') !== 'false')
        missed.push(id + '/reset');
      s.explorer.toggleRoomView();
      s.explorer.draw();
      for (const target of room.targets) {
        let start = s.explorer.save();
        for (const point of indoorPath(start, target.pos, furnishedFloor)) {
          const dx = point.x - start.x,
            dz = point.z - start.z;
          const steps = Math.ceil(Math.hypot(dx, dz) / 0.15);
          s.joyVec.x = dx / (steps * 0.155);
          s.joyVec.y = dz / (steps * 0.155);
          for (let i = 0; i < steps; i++) s.explorer.update(0.05);
          s.joyVec.x = s.joyVec.y = 0;
          start = s.explorer.save();
        }
        if (s.char.nearInteract?.ref.id !== target.ref.id) missed.push(target.ref.id);
        checked.push(target.kind);
      }
    }
    if (furnishedFloor(5, 1) || !roomFloor(5, 1)) missed.push('aisle');
    const node = { x: 5.26, z: -0.94 };
    for (const [a, b] of [
      [entry, node],
      [node, exit],
    ]) {
      let start = a;
      for (const point of indoorPath(a, b, furnishedFloor)) {
        for (let i = 0; i <= 30; i++) {
          if (
            !furnishedFloor(
              start.x + ((point.x - start.x) * i) / 30,
              start.z + ((point.z - start.z) * i) / 30,
            )
          )
            missed.push('side path');
        }
        start = point;
      }
    }
    return { missed, checked };
  });
  expect(report.missed).toEqual([]);
  expect(report.checked.filter((k) => k === 'lore')).toHaveLength(15);
  expect(report.checked.filter((k) => k === 'portal')).toHaveLength(5);
  expect(report.checked).toContain('resource');
  expect(errors).toEqual([]);
});

test('room comparison pairs all day, night and earlier views with their playable interiors on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto(new URL('docs/visual-review/rooms.html#mill', base).href);
  await expect(page.locator('nav [value=mill]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('nav button')).toHaveCount(5);
  for (const button of await page.locator('nav button').all()) {
    const id = await button.getAttribute('value');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    for (const mode of ['day', 'compare', 'night']) {
      await page.locator('section [value=' + mode + ']').click();
      await expect(page.locator('#play')).toHaveAttribute(
        'href',
        '../../?view=3d&demo=' + id + (mode === 'night' ? '&light=night' : ''),
      );
      await page.locator('#current').evaluate((img) => img.decode());
      if (mode === 'compare') {
        await page.locator('#old').evaluate((img) => img.decode());
        await page.locator('input').fill('64');
        await expect(page.locator('#photo')).toHaveCSS('--cut', '64%');
      }
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});

test('room view works in the fallback village and returns to third person at the door', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + '&demo=inn&art=classic');
  await expect(page.locator('body')).toHaveClass(/inside3d/, { timeout: 20000 });
  await expect(page.locator('#outdoors')).toHaveAttribute('data-art', 'classic');
  const button = page.locator('#btnRoomView');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    s.keys.add('KeyS');
    for (let i = 0; i < 12; i++) update(0.05);
    s.keys.clear();
    s.explorer.interact();
    for (let i = 0; i < 23; i++) update(0.05);
    s.explorer.sync();
  });
  await expect(button).toBeHidden();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('body')).not.toHaveClass(/inside3d/);
  expect(errors).toEqual([]);
});
