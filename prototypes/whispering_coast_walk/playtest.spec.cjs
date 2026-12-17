const { test, expect } = require('@playwright/test');

const URL = 'http://127.0.0.1:4173/prototypes/whispering_coast_walk/';

test('Whispering Coast boots, reports autonomous weather and opens the world map', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto(URL);
  await page.waitForTimeout(1000);
  const boot = await page.evaluate(() => ({
    hasWorldHook: Boolean(window.__WHISPERING_WORLD__),
    loadingStatus: document.querySelector('#loadingStatus')?.textContent,
    loadingClass: document.querySelector('#loadingOverlay')?.className,
    canvasPresent: Boolean(document.querySelector('#scene')),
    bodyText: document.body.innerText.slice(0, 300)
  }));
  if (!boot.hasWorldHook) {
    throw new Error('Whispering Coast initialization failed: ' + JSON.stringify({
      boot,
      pageErrors,
      consoleErrors
    }));
  }

  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  await expect(page.locator('#scene')).toBeVisible();

  const residents = await page.evaluate(() => window.__WHISPERING_WORLD__.getResidents());
  expect(residents).toHaveLength(8);

  await page.locator('#btnWeather').click();
  await expect(page.locator('#statusToast')).toContainText('强度');
  await expect(page.locator('#btnWeather')).toContainText(/晴朗|阴天|降雨|大风|海雾/);

  await page.locator('#btnWorldMap').click();
  await expect(page.locator('#worldMapOverlay')).toHaveClass(/visible/);
  await expect(page.locator('.world-map-node')).toHaveCount(5);
  await expect(page.locator('#worldMapLines polyline')).toHaveCount(6);
  await expect.poll(() => page.locator('.world-map-art').evaluate(img => img.naturalWidth)).toBe(1586);
  const map = page.getByRole('dialog', { name: '风车港地图' });
  await expect(map.getByRole('button', { name: '风吟海岸' })).toHaveAttribute('aria-current', 'location');
  await map.getByRole('button', { name: '风车高地' }).click();
  await expect(page.locator('#worldMapLines .on-route')).toHaveCount(2);
  await expect(page.locator('#worldMapStatus')).toContainText('风吟海岸 → 风车广场 → 风车高地');
  expect(await map.evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await expect(map.getByRole('button', { name: '风吟海岸' })).toHaveAttribute('aria-current', 'location');

  expect(pageErrors).toEqual([]);
});

test('the illustrated map opens directly and all locations remain tappable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(URL + '#world-map');
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const map = page.getByRole('dialog', { name: '风车港地图' });
  await expect(map).toBeVisible();

  for (const name of ['风吟海岸', '风车广场', '旅馆与铁匠街', '旧港码头', '风车高地']) {
    const marker = map.getByRole('button', { name, exact: true });
    await marker.click();
    await expect(marker).toHaveAttribute('aria-pressed', 'true');
  }
  expect(await map.evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await map.getByRole('button', { name: '关闭世界地图' }).click();
  await expect(map).toBeHidden();
  await expect(page.locator('#btnWorldMap')).toBeFocused();
});

async function openEmptySupplyWorld(page) {
  await page.goto(URL);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { restoreInventory } = await import('./src/world/entities/inventory.js');
    for (const id of ['seabreeze_inn', 'fish_market', 'windmill_mill']) {
      restoreInventory(state.inventories.buildings[id], []);
    }
    for (const id of ['finn', 'orin', 'mara']) restoreInventory(state.inventories.residents[id], []);
    state.weather = 'clear';
    state.weatherState.remainingMinutes = 2000;
  });
}

test('residents harvest, carry, trade and cook repeatedly from empty building stocks', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await openEmptySupplyWorld(page);
  const outcome = await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    const { getItemCount } = await import('./src/world/entities/inventory.js');
    const { buildings, residents, player } = state.inventories;
    const byId = Object.fromEntries(state.residents.map(resident => [resident.id, resident]));
    const count = (inventory, item) => getItemCount(inventory, item);
    const totalMoney = () => Object.values(state.economy.wallets).reduce((sum, wallet) => sum + wallet.balance, 0);
    const beforeMoney = totalMoney();
    const beforeItems = JSON.stringify(player.items);
    const observations = { fishCarried: false, wheatCarried: false, fishInTransit: false, flourInTransit: false };
    let mealsProduced = 0;

    for (let tick = 0; tick < 2500 && mealsProduced < 4; tick++) {
      const previous = count(buildings.seabreeze_inn, 'prepared_meal');
      update(0.25);
      mealsProduced += Math.max(0, count(buildings.seabreeze_inn, 'prepared_meal') - previous);
      observations.fishCarried ||= count(residents.finn, 'fish_raw') > 0 && byId.finn.sceneId === 'old_pier'
        && count(buildings.fish_market, 'fish_raw') === 0;
      observations.wheatCarried ||= count(residents.orin, 'wheat_grain') > 0 && byId.orin.sceneId === 'windmill_hill'
        && count(buildings.windmill_mill, 'wheat_grain') === 0;
      observations.fishInTransit ||= count(residents.mara, 'fish_raw') > 0
        && ['old_pier', 'town', 'inn_street'].includes(byId.mara.sceneId)
        && count(buildings.seabreeze_inn, 'fish_raw') === 0;
      observations.flourInTransit ||= count(residents.mara, 'flour') > 0
        && ['windmill_hill', 'inn_street'].includes(byId.mara.sceneId)
        && count(buildings.seabreeze_inn, 'flour') === 0;
    }
    return {
      observations, mealsProduced, ledger: state.economy.ledger,
      stableMoney: totalMoney() === beforeMoney,
      unaffectedPlayer: state.currentSceneId === 'coast' && JSON.stringify(player.items) === beforeItems
    };
  });
  expect(outcome.observations).toEqual({ fishCarried: true, wheatCarried: true, fishInTransit: true, flourInTransit: true });
  expect(outcome.mealsProduced).toBeGreaterThanOrEqual(4);
  expect(outcome.stableMoney).toBe(true);
  expect(outcome.unaffectedPlayer).toBe(true);
  const fishDeliveries = outcome.ledger.filter(trade => trade.residentId === 'finn');
  const fishPurchases = outcome.ledger.filter(trade => trade.residentId === 'mara' && trade.itemId === 'fish_raw');
  const flourPurchases = outcome.ledger.filter(trade => trade.residentId === 'mara' && trade.itemId === 'flour');
  expect(fishDeliveries.length).toBeGreaterThanOrEqual(2);
  expect(fishPurchases.length).toBeGreaterThanOrEqual(2);
  expect(flourPurchases.length).toBeGreaterThanOrEqual(2);
  expect(fishDeliveries.every(trade => trade.sceneId === 'fish_market_interior' && trade.poiId === 'ice_storage')).toBe(true);
  expect(fishPurchases.every(trade => trade.poiId === 'fish_counter' && trade.buyerInventoryId === 'resident:mara')).toBe(true);
  expect(flourPurchases.every(trade => trade.sceneId === 'windmill_mill_interior'
    && trade.poiId === 'flour_station' && trade.sellerWalletId === 'building:windmill_mill')).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('Mara resumes transporting a paid purchase after reloading without paying again', async ({ page }) => {
  await openEmptySupplyWorld(page);
  const saved = await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    const { getItemCount } = await import('./src/world/entities/inventory.js');
    const mara = state.residents.find(resident => resident.id === 'mara');
    const cargo = state.inventories.residents.mara;
    for (let tick = 0; tick < 1000; tick++) {
      update(0.25);
      if (getItemCount(cargo, 'fish_raw') === 1 && mara.sceneId === 'old_pier') {
        const purchases = state.economy.ledger.filter(trade => trade.residentId === 'mara' && trade.itemId === 'fish_raw');
        return {
          saved: window.__WHISPERING_WORLD__.saveGame(),
          purchases: purchases.map(trade => trade.id), wallet: state.economy.wallets['building:seabreeze_inn'].balance
        };
      }
    }
    return null;
  });
  expect(saved?.saved).toBe(true);
  expect(saved.purchases).toHaveLength(1);
  await page.reload();
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const recovered = await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    const { getItemCount } = await import('./src/world/entities/inventory.js');
    const cargo = state.inventories.residents.mara;
    const inn = state.inventories.buildings.seabreeze_inn;
    const before = getItemCount(cargo, 'fish_raw');
    for (let tick = 0; tick < 500 && getItemCount(inn, 'fish_raw') === 0; tick++) update(0.25);
    return {
      before, delivered: getItemCount(inn, 'fish_raw'), carrying: getItemCount(cargo, 'fish_raw'),
      purchases: state.economy.ledger.filter(trade => trade.residentId === 'mara' && trade.itemId === 'fish_raw').map(trade => trade.id),
      wallet: state.economy.wallets['building:seabreeze_inn'].balance
    };
  });
  expect(recovered).toEqual({ before: 1, delivered: 1, carrying: 0, purchases: saved.purchases, wallet: saved.wallet });
});

test('a resident meal creates demand and triggers another delivery to the inn', async ({ page }) => {
  await openEmptySupplyWorld(page);
  const evidence = await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    const { addItem, getItemCount } = await import('./src/world/entities/inventory.js');
    const inn = state.inventories.buildings.seabreeze_inn;
    const nia = state.residents.find(resident => resident.id === 'nia');
    addItem(inn, 'prepared_meal', 8);
    nia.needs.hunger = 78;
    let served = false;
    let mealsBeforeRefill = 8;
    for (let tick = 0; tick < 1800; tick++) {
      update(0.25);
      if (nia.memory.some(entry => entry.text === '在海风旅馆吃了一份热餐。')) served = true;
      const meals = getItemCount(inn, 'prepared_meal');
      mealsBeforeRefill = Math.min(mealsBeforeRefill, meals);
      if (served && meals > 8) {
        return {
          served, mealsBeforeRefill, mealsAfterRefill: meals,
          innPurchases: state.economy.ledger.filter(trade => trade.residentId === 'mara')
            .map(trade => trade.itemId).sort()
        };
      }
    }
    return { served, mealsBeforeRefill, mealsAfterRefill: getItemCount(inn, 'prepared_meal'), innPurchases: [] };
  });
  expect(evidence).toEqual({ served: true, mealsBeforeRefill: 7, mealsAfterRefill: 9, innPurchases: ['fish_raw', 'flour'] });
});

test('all goods, receipts, funding and imports reconcile over thirty game days', async ({ page }) => {
  test.setTimeout(90000);
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  // This case advances update() manually. Live frames during setup would consume
  // a variable number of random draws before the first of the 216,000 ticks.
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  await page.addInitScript(() => {
    let seed = 87239;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  });
  await openEmptySupplyWorld(page);
  const result = await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    const { PRODUCTION_RECIPES } = await import('./src/world/simulation/production.js');
    const { getResourceYield } = await import('./src/world/simulation/weather.js');
    const { RESOURCE_DEFS } = await import('./src/world/definitions/resources.js');
    const { getItemCount, transferItems } = await import('./src/world/entities/inventory.js');
    const { buildings, residents, player } = state.inventories;
    const inventories = [player, ...Object.values(buildings), ...Object.values(residents)];
    const { ITEMS } = await import('./src/world/definitions/items.js');
    const items = Object.keys(ITEMS);
    const total = id => inventories.reduce((sum, inventory) => sum + getItemCount(inventory, id), 0);
    const expectedItems = Object.fromEntries(items.map(id => [id, total(id)]));
    const expectedWallets = Object.fromEntries(Object.entries(state.economy.wallets)
      .map(([id, wallet]) => [id, wallet.balance]));
    const recipes = {};
    const weather = new Set();
    const failedPaths = new Set();
    const tradeIds = new Set();
    const clock = state.worldClock;
    clock.timeScale = 4;
    const startDay = clock.dayIndex;
    const startMinute = clock.minuteOfDay;
    state.weatherState.remainingMinutes = 240;
    let mealsEaten = 0;
    let tradeIndex = state.economy.ledger.length;
    let maintenance = 0;
    let arrivals = 0;
    const shiftPayments = new Set();
    const recentCustomers = new Set();
    let firstMismatch = null;
    const withdrawals = [];
    let toolInTransit = false;

    const dt = 0.05; // Runtime frame time cap.
    const ticks = Math.round(30 * 1440 / (dt * clock.timeScale));
    for (let tick = 0; tick < ticks; tick++) {
      const jobsBefore = new Set(state.productionJobs.map(job => job.id));
      const activeJobs = state.productionJobs.slice();
      const collectedBefore = new Set(state.resourceNodes.filter(node => node.collected).map(node => node.id));
      const hungerBefore = state.residents.map(resident => resident.needs.hunger);
      const comfortBefore = state.residents.map(resident => resident.needs.comfort);
      update(dt);

      if (state.townLife.maintenance > maintenance) {
        maintenance++;
        expectedItems.repair_tools--;
      }
      for (; arrivals < state.townLife.imports.length; arrivals++) {
        const ship = state.townLife.imports[arrivals];
        if (ship.day !== clock.dayIndex || ship.day < (state.townLife.imports[arrivals - 1]?.day || 0) + 2 ||
            !Object.keys(ship.manifest).length) firstMismatch ||= { tick, ship };
        for (const [id, quantity] of Object.entries(ship.manifest)) {
          if (!Number.isInteger(quantity) || quantity < 1 ||
              !(quantity <= { iron_ore: 4, timber: 4, glass_bottle: 6 }[id])) firstMismatch ||= { tick, ship };
          expectedItems[id] += quantity;
        }
      }

      weather.add(state.weather);
      const jobsAfter = new Set(state.productionJobs.map(job => job.id));
      for (const job of activeJobs) {
        if (jobsAfter.has(job.id)) continue;
        recipes[job.recipeId] = (recipes[job.recipeId] || 0) + 1;
        for (const [id, amount] of Object.entries(PRODUCTION_RECIPES[job.recipeId].outputs)) expectedItems[id] += amount;
      }
      for (const job of state.productionJobs) {
        if (jobsBefore.has(job.id)) continue;
        for (const [id, amount] of Object.entries(PRODUCTION_RECIPES[job.recipeId].inputs)) expectedItems[id] -= amount;
      }
      for (const node of state.resourceNodes) {
        const resource = RESOURCE_DEFS[node.resourceId];
        if (node.collected && !collectedBefore.has(node.id)) {
          expectedItems[resource.itemId] += getResourceYield(resource.id, resource.yield, state.weatherState);
        }
      }
      for (const [index, resident] of state.residents.entries()) {
        if (resident.workId && resident.pathFailedTargetKey) failedPaths.add(resident.pathFailedTargetKey);
        if (hungerBefore[index] - resident.needs.hunger > 60) {
          if (!state.economy.ledger.slice(tradeIndex).some(tx => tx.residentId === resident.id &&
            tx.itemId === 'prepared_meal' && tx.total === 8)) firstMismatch ||= { tick, meal: resident.id };
          if (clock.dayIndex >= startDay + 23) recentCustomers.add(resident.id);
          mealsEaten += 1;
          expectedItems.prepared_meal -= 1;
        }
        if (resident.needs.comfort - comfortBefore[index] > 35) {
          if (!state.economy.ledger.slice(tradeIndex).some(tx => tx.residentId === resident.id &&
            tx.itemId === 'windflower_potion' && tx.total === 15)) firstMismatch ||= { tick, remedy: resident.id };
          expectedItems.windflower_potion--;
        }
      }
      const orin = state.residents.find(resident => resident.id === 'orin');
      toolInTransit ||= orin.sceneId === 'inn_street' && getItemCount(residents.orin, 'repair_tools') === 1
        && getItemCount(buildings.windmill_mill, 'repair_tools') === 0;
      // Retrieve each delivered spare via the existing inventory transfer, leaving demand for one more.
      if (withdrawals.length < 2 && clock.dayIndex >= startDay + 2 + withdrawals.length * 3 &&
          getItemCount(buildings.windmill_mill, 'repair_tools') === 1) {
        withdrawals.push(transferItems(buildings.windmill_mill, player, 'repair_tools', 1));
      }

      for (; tradeIndex < state.economy.ledger.length; tradeIndex++) {
        const trade = state.economy.ledger[tradeIndex];
        if (trade.reason === '值勤餐补') {
          const key = trade.dayIndex + '/' + trade.sellerWalletId;
          if (shiftPayments.has(key) || trade.total !== 8) firstMismatch ||= { tick, key };
          shiftPayments.add(key);
        }
        const valid = trade.type === 'payment' ? Number.isInteger(trade.total) && trade.total > 0 && trade.reason
          : trade.total === trade.quantity * trade.unitPrice;
        if (tradeIds.has(trade.id) || !valid) {
          firstMismatch ||= { tick, tradeId: trade.id };
        }
        tradeIds.add(trade.id);
        expectedWallets[trade.buyerWalletId] -= trade.total;
        expectedWallets[trade.sellerWalletId] += trade.total;
      }
      const wrongItem = items.find(id => total(id) !== expectedItems[id] || expectedItems[id] < 0);
      const wrongWallet = Object.entries(state.economy.wallets)
        .find(([id, wallet]) => wallet.balance !== expectedWallets[id] || wallet.balance < 0);
      if (wrongItem || wrongWallet) {
        firstMismatch ||= { tick, wrongItem, wrongWallet };
        break;
      }
    }

    const toolTrades = state.economy.ledger.filter(trade => trade.itemId === 'repair_tools');
    return {
      days: clock.dayIndex - startDay, clockDrift: clock.minuteOfDay - startMinute, weather: [...weather].sort(),
      firstMismatch, failedPaths: [...failedPaths], recipes, mealsEaten,
      arrivals, maintenance, shifts: shiftPayments.size, customers: [...recentCustomers],
      recentMeals: state.economy.ledger.filter(t => t.itemId === 'prepared_meal' && t.dayIndex >= startDay + 23).length,
      wool: state.economy.ledger.filter(t => t.itemId === 'wool').length,
      tradeCount: tradeIds.size, toolTrades, toolInTransit, withdrawals,
      millTools: getItemCount(buildings.windmill_mill, 'repair_tools'),
      smithTools: getItemCount(buildings.blacksmith_shop, 'repair_tools'),
      playerTools: getItemCount(player, 'repair_tools'),
      finiteNodes: state.resourceNodes.filter(node => node.id.startsWith('blacksmith_'))
        .map(node => ({ collected: node.collected, regrowRemaining: node.regrowRemaining })),
      innBalance: state.economy.wallets['building:seabreeze_inn'].balance,
      innFish: getItemCount(buildings.seabreeze_inn, 'fish_raw'),
      innFlour: getItemCount(buildings.seabreeze_inn, 'flour'),
      innMeals: getItemCount(buildings.seabreeze_inn, 'prepared_meal')
    };
  });
  expect(result.firstMismatch).toBeNull();
  expect(result.days).toBe(30);
  expect(result.clockDrift).toBeCloseTo(0);
  expect(result.weather).toEqual(['clear', 'cloudy', 'fog', 'rain', 'windy']);
  expect(result.failedPaths).toEqual([]);
  expect(result.recipes.inn_meal).toBeGreaterThanOrEqual(10);
  expect(result.recipes.windmill_flour).toBeGreaterThanOrEqual(result.recipes.inn_meal);
  expect(result.mealsEaten + result.innMeals).toBe(result.recipes.inn_meal * 2);
  expect(result.mealsEaten).toBeGreaterThan(100);
  expect(result.recentMeals).toBeGreaterThan(20);
  expect(result.customers).toHaveLength(8);
  expect(result.tradeCount).toBeGreaterThanOrEqual(400);
  expect(result.innBalance).toBeGreaterThanOrEqual(14);
  expect(result.shifts).toBeGreaterThan(0);
  expect(result.arrivals).toBeGreaterThanOrEqual(5);
  expect(result.wool).toBeGreaterThanOrEqual(3);
  expect(result.recipes.greenhouse_potion).toBeGreaterThanOrEqual(3);
  expect(result.recipes.blacksmith_repair_tools).toBeGreaterThan(2);
  expect(result.maintenance).toBeGreaterThanOrEqual(3);
  expect(result.toolInTransit).toBe(true);
  expect(result.withdrawals).toEqual([1, 1]);
  expect(result.playerTools).toBe(2);
  expect(result.finiteNodes).toEqual([
    { collected: true, regrowRemaining: null }, { collected: true, regrowRemaining: null }
  ]);
  expect(result.toolTrades.length).toBeGreaterThanOrEqual(result.maintenance + 2);
  for (const trade of result.toolTrades) {
    expect(trade).toMatchObject({
      residentId: 'orin', sceneId: 'blacksmith_interior', poiId: 'tool_bench',
      sellerWalletId: 'building:blacksmith_shop', buyerWalletId: 'building:windmill_mill',
      buyerInventoryId: 'resident:orin', quantity: 1, total: 24
    });
  }
  expect(pageErrors).toEqual([]);
});

test('a saved forge job completes on reload and its tool is delivered once', async ({ page }) => {
  await openEmptySupplyWorld(page);
  const saved = await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    const { getItemCount } = await import('./src/world/entities/inventory.js');
    const shop = state.inventories.buildings.blacksmith_shop;
    for (let tick = 0; tick < 1000; tick++) {
      update(0.25);
      const job = state.productionJobs.find(candidate => candidate.recipeId === 'blacksmith_repair_tools');
      if (job) return {
        jobId: job.id, remaining: job.remainingMinutes,
        stock: ['iron_ore', 'timber', 'repair_tools'].map(id => getItemCount(shop, id)),
        saved: window.__WHISPERING_WORLD__.saveGame()
      };
    }
    return null;
  });
  expect(saved).toMatchObject({ remaining: 40, stock: [1, 2, 0], saved: true });
  await page.reload();
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const recovered = await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    const { getItemCount } = await import('./src/world/entities/inventory.js');
    const { blacksmith_shop: shop, windmill_mill: mill } = state.inventories.buildings;
    const job = state.productionJobs.find(candidate => candidate.recipeId === 'blacksmith_repair_tools');
    const stock = ['iron_ore', 'timber', 'repair_tools'].map(id => getItemCount(shop, id));
    for (let tick = 0; tick < 2500 && !getItemCount(mill, 'repair_tools'); tick++) update(0.25);
    return {
      jobId: job?.id, stock, completed: job?.status === 'completed',
      delivered: getItemCount(mill, 'repair_tools'),
      purchases: state.economy.ledger.filter(trade => trade.itemId === 'repair_tools').length
    };
  });
  expect(recovered).toEqual({ jobId: saved.jobId, stock: saved.stock, completed: true, delivered: 1, purchases: 1 });
});

test('a V10 save advances an active forge across midnight and commits the catch-up once', async ({ page }) => {
  await openEmptySupplyWorld(page);
  const key = 'whispering-coast-walk.save';
  const save = await page.evaluate(async key => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    for (let tick = 0; tick < 1500; tick++) {
      update(0.1);
      if (!state.productionJobs.some(job => job.recipeId === 'blacksmith_repair_tools')) continue;
      state.worldClock.minuteOfDay = 1430;
      if (!window.__WHISPERING_WORLD__.saveGame()) throw new Error('save failed');
      return JSON.parse(localStorage.getItem(key));
    }
  }, key);
  expect(save.version).toBe(10);
  const job = save.productionJobs.find(job => job.recipeId === 'blacksmith_repair_tools');
  // Re-open a copy of the same save. Only the wall clock timestamp changes.
  await page.addInitScript(({ key, save }) => {
    if (sessionStorage.getItem('restored')) return;
    sessionStorage.setItem('restored', '1');
    save.savedAt = Date.now() - 45000;
    localStorage.setItem(key, JSON.stringify(save));
  }, { key, save });
  for (let visit = 0; visit < 2; visit++) {
    await page.reload();
    await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
    const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
    expect(after.worldClock.dayIndex).toBe(save.worldClock.dayIndex + 1);
    expect(after.worldClock.minuteOfDay).toBeGreaterThanOrEqual(35 - 0.01);
    expect(after.worldClock.minuteOfDay).toBeLessThan(43);
    expect(after.productionJobs.some(entry => entry.id === job.id)).toBe(false);
    expect(after.inventories.buildings.blacksmith_shop).toContainEqual({ itemId: 'repair_tools', quantity: 1 });
    expect(after.economy.ledger.filter(entry => entry.itemId === 'repair_tools')).toHaveLength(0);
    expect(after.townLife.imports).toEqual(save.townLife.imports);
  }
});

test('mobile journal, clock and backpack reflect the running simulation', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true });
  const failures = [];
  page.on('response', response => { if (response.status() >= 400) failures.push(response.url()); });
  page.on('pageerror', error => failures.push(error.message));
  await page.goto(URL);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  await page.tap('#btnTimeCycle');
  await expect(page.locator('#timeRate')).toHaveText('×4');
  await expect(page.locator('#timeLoc')).toContainText('风吟海岸');
  await page.tap('#btnTownPanel');
  await expect(page.locator('.town-paper')).toHaveCount(8);
  await expect(page.locator('.town-face')).toHaveCount(8);
  await expect(page.locator('#townAgentToggle')).toBeHidden();
  await expect(page.locator('#townProvider')).toHaveText('本地规则日程');
  await page.tap('[data-town-tab=supply]');
  await expect(page.locator('.town-paper')).toHaveCount(7);
  await expect(page.locator('#townContent')).toContainText('下一补给窗口');
  await page.tap('[data-town-tab=bag]');
  await expect(page.locator('#townContent')).toContainText('80 风贝');
  await expect(page.locator('#townContent')).toContainText('风铃草药水');
  expect(await page.locator('#townPanel').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.tap('#btnTownClose');
  expect(await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { ASSET_MANIFEST } = await import('./src/config/assets.js');
    const { SPRITES_DATA } = await import('./src/config/spritesData.js');
    const missing = ASSET_MANIFEST.filter(asset => !state.loadedFlags[asset.key]);
    // Ignore only optional action sheets that have no authored animation frames.
    return { missing: missing.filter(asset => !asset.optional || SPRITES_DATA[asset.key]), height: state.sceneRect.h };
  })).toEqual({ missing: [], height: 740 * 0.72 });
  expect(failures).toEqual([]);
  await page.close();
});

test('map walking uses real exits, reaches all five interiors and respects closing hours', async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  await page.click('#btnWorldMap');
  await page.click('[data-space-id=windmill_hill]');
  await page.click('#btnMapWalk');
  const steps = await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    const { walkTo } = await import('./src/game/travel.js');
    const journey = [state.currentSceneId];
    const finish = () => {
      for (let i = 0; i < 1800 && (state.char.path.length || state.iris.active); i++) {
        update(0.05);
        if (journey.at(-1) !== state.currentSceneId) journey.push(state.currentSceneId);
      }
      if (state.char.path.length) throw new Error('Stuck in ' + state.currentSceneId);
    };
    finish();
    for (const id of ['windmill_mill_interior', 'herb_greenhouse_interior', 'inn_interior',
      'blacksmith_interior', 'fish_market_interior']) {
      walkTo(id);
      finish();
      if (state.currentSceneId !== id) throw new Error('Missed ' + id + ' via ' + journey.join(' -> '));
    }
    state.timeIndex = 2;
    walkTo('old_pier');
    finish();
    walkTo('fish_market_interior');
    finish();
    return journey;
  });
  expect(steps.slice(0, 3)).toEqual(['coast', 'town', 'windmill_hill']);
  expect(steps.slice(-2)).toEqual(['fish_market_interior', 'old_pier']);
  await expect(page.locator('#statusToast')).toContainText(/打烊|营业|关门|鱼市/);
});

test('a damaged receipt restores the previous complete save without mixing wallets or inventories', async ({ page }) => {
  await openEmptySupplyWorld(page);
  await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { addItem } = await import('./src/world/entities/inventory.js');
    addItem(state.inventory, 'wool', 2);
    window.__WHISPERING_WORLD__.saveGame();
    window.__WHISPERING_WORLD__.saveGame();
  });
  await page.addInitScript(() => {
    const key = 'whispering-coast-walk.save';
    const broken = JSON.parse(localStorage.getItem(key));
    broken.economy.wallets.player.balance = 9999;
    broken.inventories.player = [];
    broken.economy.ledger.push({ id: 'trade-fault' });
    localStorage.setItem(key, JSON.stringify(broken));
  });
  await page.reload();
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  expect(await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { getItemCount } = await import('./src/world/entities/inventory.js');
    return [state.saveNotice, state.economy.wallets.player.balance, getItemCount(state.inventory, 'wool')];
  })).toEqual(['已从上一份有效存档恢复', 80, 2]);
});

test('after a gateway failure, weather delays cargo and a purchased remedy triggers physical restocking', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const meta = document.createElement('meta');
      meta.name = 'town-agent-service';
      document.head.append(meta);
    });
  });
  await page.route('**/api/agents/status', route => route.fulfill({ json: { configured: true, model: 'offline-test' } }));
  await page.route('**/api/agents/act', route => route.fulfill({ status: 502, json: { error: 'magpie-unavailable' } }));
  await page.goto(URL);
  await page.evaluate(async () => (await import('./src/game/resident-agents.js')).startTownAgents());
  await page.waitForFunction(() => Object.values(window.__WHISPERING_WORLD__.getAgents().residents).some(r => r.failed));
  const result = await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    const { getItemCount } = await import('./src/world/entities/inventory.js');
    const shelf = () => getItemCount(state.inventories.buildings.horn_shop, 'windflower_potion');
    state.worldClock.dayIndex = 2;
    state.weather = 'fog';
    state.weatherState.remainingMinutes = 100;
    for (let i = 0; i < 200; i++) update(0.05);
    const delayed = state.townLife.imports.length === 0;
    state.weather = 'clear';
    state.weatherState.remainingMinutes = 1800;
    for (let i = 0; i < 6800 && shelf() < 1; i++) update(0.05);
    if (!shelf()) throw new Error('No potion arrived from the greenhouse');
    const customer = state.residents.find(r => r.id === 'barton');
    customer.needs.comfort = 30;
    const funds = state.economy.wallets['resident:barton'].balance;
    const receipt = () => state.economy.ledger.find(r => r.itemId === 'windflower_potion' && r.buyerWalletId === 'resident:barton');
    for (let i = 0; i < 1000 && !receipt(); i++) update(0.05);
    const paid = funds - state.economy.wallets['resident:barton'].balance;
    const used = customer.needs.comfort >= 69 && !getItemCount(state.inventories.residents.barton, 'windflower_potion');
    const left = shelf();
    for (let i = 0; i < 3500 && shelf() <= left; i++) update(0.05);
    return { delayed, cargo: state.townLife.imports.length, paid, used, replenished: shelf() > left, trade: receipt() };
  });
  expect(result).toMatchObject({
    delayed: true, cargo: 1, paid: 15, used: true, replenished: true,
    trade: { sellerWalletId: 'building:horn_shop', sceneId: 'town', poiId: 'market_stall' }
  });
});

test('walking to the fish counter buys real stock and does not allow free withdrawals', async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  await page.click('#btnTownPanel');
  await page.click('[data-town-tab=supply]');
  await page.getByRole('button', { name: '步行前往旧港鱼市' }).click();
  await page.evaluate(async () => {
    const { update } = await import('./src/game/update.js');
    const { state } = await import('./src/state.js');
    for (let i = 0; i < 1200 && !state.dialogue.open; i++) update(0.05);
    if (state.currentSceneId !== 'fish_market_interior') throw new Error('Failed to reach market');
  });
  await expect(page.locator('#dialoguePanel')).toBeVisible();
  await page.click('#dialogueBody');
  await page.getByRole('button', { name: /购买 鲜鱼/ }).click();
  expect(await page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { getItemCount } = await import('./src/world/entities/inventory.js');
    const { openBuildingStorage } = await import('./src/game/dialogue.js');
    const { BUILDINGS } = await import('./src/world/definitions/buildings.js');
    const market = BUILDINGS.fish_market;
    openBuildingStorage(market, { workstation: market.workstations.find(ws => ws.id === market.storageWorkstationId) });
    return {
      player: state.economy.wallets.player.balance,
      fish: getItemCount(state.inventory, 'fish_raw'),
      shop: getItemCount(state.inventories.buildings.fish_market, 'fish_raw'),
      withdrawal: state.dialogue.choices.some(choice => choice.label.includes('取出'))
    };
  })).toEqual({ player: 68, fish: 1, shop: 5, withdrawal: false });
});

test('the well hides the player behind solid parts only and leaves a continuous route around it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(URL);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const observations = await page.evaluate(async () => {
    const { state, dom } = await import('./src/state.js');
    const { applySceneSwitch } = await import('./src/game/dialogue.js');
    const { render } = await import('./src/engine/render.js');
    const { update } = await import('./src/game/update.js');
    const { findPathAStar, isWalkablePoint, getCameraDrawRect } = await import('./src/engine/nav.js');
    applySceneSwitch('town', { x: 0.605, y: 0.895 });
    const c = state.char;
    Object.assign(c, { dirKey: 'front', facingAngle: Math.PI / 2, flipX: false, isMoving: false });
    state.weather = 'clear';
    state.cam.trauma = 0;
    // Render the same frame twice using the player's existing blink. Count pixels
    // contributed by the actor inside small windows on the painted scene.
    function coverage(x, y, left, top, width, height) {
      Object.assign(c, { x, y });
      const cam = getCameraDrawRect();
      const capture = invulnTimer => {
        c.invulnTimer = invulnTimer;
        render();
        return dom.ctx.getImageData(cam.x + left * cam.w, cam.y + top * cam.h, width * cam.w, height * cam.h).data;
      };
      const hidden = capture(1), visible = capture(0);
      let changed = 0;
      for (let i = 0; i < hidden.length; i += 4) {
        const delta = Math.abs(hidden[i] - visible[i]) + Math.abs(hidden[i + 1] - visible[i + 1])
          + Math.abs(hidden[i + 2] - visible[i + 2]);
        if (delta > 20) changed++;
      }
      return changed / (hidden.length / 4);
    }
    const frames = [1, 1.07].map(zoom => {
      state.cam.zoom = zoom;
      return {
        shin: coverage(0.605, 0.895, 0.584, 0.795, 0.043, 0.057),
        front: coverage(0.677, 0.863, 0.66, 0.735, 0.03, 0.055),
        roof: coverage(0.677, 0.748, 0.664, 0.57, 0.023, 0.039),
        opening: coverage(0.677, 0.748, 0.659, 0.685, 0.033, 0.02)
      };
    });
    const routes = [
      [0.55, 0.748, 0.79, 0.748], [0.677, 0.748, 0.677, 0.88], [0.677, 0.88, 0.677, 0.748],
      [0.575, 0.806, 0.78, 0.802], [0.605, 0.895, 0.67, 0.748]
    ].map(([x, y, tx, ty]) => {
      Object.assign(c, { x, y, vx: 0, vy: 0, path: findPathAStar(x, y, tx, ty), hasTarget: true });
      const waypoints = c.path.length;
      for (let i = 0; i < 230 && c.path.length; i++) {
        update(0.05);
        if (!isWalkablePoint(c.x, c.y)) throw new Error('Left the path at ' + [c.x, c.y]);
      }
      return { waypoints, distance: Math.hypot(c.x - tx, c.y - ty) };
    });
    return { frames, routes, solid: !isWalkablePoint(0.677, 0.802) };
  });
  expect(observations.solid).toBe(true);
  for (const frame of observations.frames) {
    expect(frame.shin).toBeGreaterThan(0.4);
    expect(frame.front).toBeGreaterThan(0.6);
    expect(frame.roof).toBeLessThan(0.01);
    expect(frame.opening).toBeGreaterThan(0.3);
  }
  expect(observations.routes[0].waypoints).toBe(1);
  expect(observations.routes[1].waypoints).toBeGreaterThan(1);
  for (const route of observations.routes) expect(route.distance).toBeLessThan(0.01);
});

test('coast fence depth follows the resident, and indoor conversations leave standing room', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(URL);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  const result = await page.evaluate(async () => {
    const { state, dom } = await import('./src/state.js');
    const { SCENES } = await import('./src/config/scenes.js');
    const { applySceneSwitch } = await import('./src/game/dialogue.js');
    const { approachPath } = await import('./src/game/travel.js');
    const { isWalkablePoint } = await import('./src/engine/nav.js');
    const { render } = await import('./src/engine/render.js');
    applySceneSwitch('coast', { x: 0.06, y: 0.91 });
    Object.assign(state.cam, { zoom: 1, trauma: 0 });
    state.weather = 'clear';
    const lina = state.residents.find(r => r.id === 'lina');
    Object.assign(lina, { sceneId: 'coast', x: 0.20, y: 0.696, isMoving: false });
    const capture = () => {
      render();
      return dom.ctx.getImageData(230, 400, 52, 110).data;
    };
    const west = capture();
    state.char.x = 0.80;
    const east = capture();
    lina.sceneId = 'town';
    const empty = capture();
    const roomChecks = Object.values(SCENES).filter(s => s.type === 'interior').map(scene => {
      applySceneSwitch(scene.id, scene.spawnDefault);
      const ref = scene.hotspots[0];
      Object.assign(lina, { sceneId: scene.id, x: ref.x, y: ref.y });
      const destination = approachPath(ref).at(-1);
      return !isWalkablePoint(0.5, 0.55) && scene.hotspots.every(h => isWalkablePoint(h.x, h.y))
        && destination && isWalkablePoint(destination.x, destination.y)
        && Math.abs(destination.x - lina.x) > 0.06
        && Math.hypot(destination.x - ref.x, destination.y - ref.y) < ref.radius;
    });
    return {
      residentVisible: east.some((v, i) => Math.abs(v - empty[i]) > 40),
      consistent: east.every((v, i) => v === west[i]),
      roomChecks
    };
  });
  expect(result).toEqual({ residentVisible: true, consistent: true, roomChecks: [true, true, true, true, true] });
});
