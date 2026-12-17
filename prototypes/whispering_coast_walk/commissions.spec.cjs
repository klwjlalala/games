const { test, expect } = require('@playwright/test');
const base = 'http://127.0.0.1:4173/prototypes/whispering_coast_walk/';
const key = 'whispering-coast-walk.save';
test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] }, viewport: { width: 800, height: 540 } });
test.setTimeout(90000);

async function boot(page, view = '') {
  await page.goto(base + view);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  if (view.includes('view=3d')) await expect(page.locator('body')).toHaveClass(/exploring/);
}

for (const view of ['', '?view=3d']) {
  test('four commissions use the actual walking, gathering and delivery paths ' + (view || 'illustrated'), async ({page}) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await boot(page, view);
    const report = await page.evaluate(async () => {
      const { state: s, dom } = await import('./src/state.js');
      const { update } = await import('./src/game/update.js');
      const { getItemCount } = await import('./src/world/entities/inventory.js');
      const { COMMISSIONS, commissionProgress } = await import('./src/world/simulation/commissions.js');
      const { advanceDialogue } = await import('./src/game/dialogue.js');
      const rows = [];
      for (const order of COMMISSIONS) {
        dom.btnTownPanel.click();
        dom.townPanel.querySelector('[data-town-tab=orders]').click();
        dom.townContent.querySelector('[data-order=' + order.buildingId + '] button').click();
        dom.btnTownClose.click();
        for (let j = 0; j <= order.quantity && !s.dialogue.open; j++) {
          const { source } = commissionProgress(s, order);
          dom.btnOrderGuide.click();
          for (let i = 0; i < 1600 && !s.dialogue.open && !source?.collected; i++) update(0.05);
        }
        if (!s.dialogue.open) throw new Error(order.title + ' ' + s.currentSceneId + ' ' + dom.statusToast.textContent);
        advanceDialogue();
        const confirm = dom.dialogueChoices.querySelector('button.gold');
        const stock = s.inventories.buildings[order.buildingId];
        const amounts = () => [getItemCount(s.inventory, order.itemId), getItemCount(stock, order.itemId),
          s.economy.wallets.player.balance, s.economy.wallets[stock.id].balance];
        const before = amounts();
        confirm.click();
        confirm.click(); // A detached button must never replay a delivery.
        const diff = amounts().map((v, i) => v - before[i]);
        rows.push([s.currentSceneId, ...diff, s.dialogue.script[0].speaker]);
        advanceDialogue();
        dom.dialogueChoices.querySelector('button').click();
      }
      return { rows, completed: s.commissions.completed, receipts: s.economy.ledger.filter(t => t.sellerWalletId === 'player').length };
    });
    expect(report.rows).toEqual([
      ['herb_greenhouse_interior', -2, 2, 10, -10, '莉娜的回执'],
      ['windmill_mill_interior', -2, 2, 6, -6, '奥林的回执'],
      ['inn_interior', -1, 1, 10, -10, '玛拉的回执'],
      ['town', -2, 2, 8, -8, '霍恩的回执']
    ]);
    expect(report.receipts).toBe(4);
    expect(Object.values(report.completed)).toEqual([1, 1, 1, 1]);
    expect(errors).toEqual([]);
  });
}

test('mobile journal, mid-order reload, return and repeat delivery protection', async ({page}) => {
  await page.setViewportSize({width: 360, height: 700});
  await boot(page);
  const board = page.locator('[data-town-tab=orders]');
  const card = page.locator('[data-order=herb_greenhouse]');
  await page.click('#btnTownPanel');
  await board.click();
  expect(await page.locator('#townPanel').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await card.getByText('接取委托').click();
  await card.getByText('前往采集').click();
  const walk = () => page.evaluate(async () => {
    const { state } = await import('./src/state.js');
    const { update } = await import('./src/game/update.js');
    for (let i = 0; i < 1200 && (state.char.path.length || state.iris.active); i++) update(0.05);
  });
  await walk();
  await expect(page.locator('#btnOrderGuide')).toContainText('1/2');
  await page.reload();
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, {timeout: 20000});
  await expect(page.locator('#btnOrderGuide')).toContainText('1/2');
  await page.click('#btnTownPanel');
  await board.click();
  await card.getByText('退单').click();
  await expect(card).toContainText('背包 1/2');
  await card.getByText('接取委托').click();
  await card.getByText('前往采集').click();
  await walk();
  await page.click('#btnOrderGuide');
  await walk();
  await page.click('#dialogueBody');
  await page.getByRole('button', {name:/确认交货/}).click();
  await page.reload();
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, {timeout: 20000});
  await expect(page.locator('#btnOrderGuide')).toBeHidden();
  await page.click('#btnTownPanel');
  await expect(page.locator('#townContent')).toContainText('对你的信任 4');
  await board.click();
  await expect(card).toContainText('今日已交付');
  await expect(card.locator('button')).toHaveCount(0);
  const save = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  expect(save.economy.wallets.player.balance).toBe(90);
  expect(save.char.exp).toBe(40);
  expect(save.residents.find(r => r.id === 'lina').memory.some(m => m.text.includes('店里付了 10 风贝'))).toBe(true);
});

test('shop terms, failed trades, overnight continuation and production use one stock', async ({page}) => {
  await boot(page);
  const checks = await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const { addItem, getItemCount } = await import('./src/world/entities/inventory.js');
    const { acceptCommission, awaitingTraveler, deliverCommission, restoreCommissions } =
      await import('./src/world/simulation/commissions.js');
    const { planResidentWorkOptions } = await import('./src/world/simulation/resident-work.js');
    const { startProductionJob, advanceProductionJobs } = await import('./src/world/simulation/production.js');
    const shop = 'windmill_mill';
    const stock = s.inventories.buildings[shop];
    const wallet = s.economy.wallets[stock.id];
    const clock = s.worldClock;
    stock.items = [];
    s.inventories.residents.orin.items = [];
    s.productionJobs = [];
    s.resourceNodes.find(n => n.id === 'hill_wheat_plot_01').collected = false;
    clock.minuteOfDay = 1410;
    const pending = acceptCommission(s, shop);
    const second = acceptCommission(s, 'herb_greenhouse');
    const canHarvest = () => planResidentWorkOptions(s, 'orin', 'morning').some(a => a.kind === 'harvest');
    const before = canHarvest();
    clock.dayIndex++;
    clock.minuteOfDay = 59;
    const waiting = awaitingTraveler(s, shop, 'wheat_grain');
    clock.minuteOfDay++;
    const resumed = canHarvest();
    s.commissions.active.unitPrice = 10000;
    s.commissions = restoreCommissions(s.commissions, clock);
    const pay = (id = 'grain_hopper', mode = 'morning') => deliverCommission(s, shop, id, mode);
    const rejected = [pay()];
    s.currentSceneId = 'windmill_mill_interior';
    rejected.push(pay());
    addItem(s.inventory, 'wheat_grain', 2);
    rejected.push(pay('millstone'), pay('grain_hopper', 'night'));
    wallet.balance = 5;
    rejected.push(pay());
    wallet.balance = 6;
    stock.slotCapacity = 0;
    rejected.push(pay());
    stock.slotCapacity = 36;
    const unchanged = [getItemCount(s.inventory, 'wheat_grain'), s.economy.wallets.player.balance,
      wallet.balance, getItemCount(stock, 'wheat_grain')];
    const paid = pay().trade.total;
    const replay = pay();
    const again = acceptCommission(s, shop);
    startProductionJob(s.productionJobs, 'windmill_flour', stock, 'mill-test');
    advanceProductionJobs(s.productionJobs, s.inventories.buildings, 30);
    const flour = getItemCount(stock, 'flour');
    let corruptRejected = false;
    try {
      restoreCommissions({completed: {[shop]: 2}, active: {buildingId: shop, day: 2, minute: 0}}, clock);
    } catch { corruptRejected = true; }
    return {pending, second, before, waiting, resumed, rejected, unchanged, paid, replay, again, flour, corruptRejected};
  });
  expect(checks).toEqual({pending: true, second: false, before: false, waiting: true, resumed: true,
    rejected: Array(6).fill(null), unchanged: [2, 80, 6, 0], paid: 6, replay: null, again: false, flour: 1, corruptRejected: true});
});

test('a conversation can open a real order and recall it without a gateway', async ({page}) => {
  await boot(page, '#orders');
  await expect(page.locator('[data-town-tab=orders]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-order=herb_greenhouse]')).toBeVisible();
  await page.click('#btnTownClose');
  const result = await page.evaluate(async () => {
    const { state: s } = await import('./src/state.js');
    const { talkToResident, advanceDialogue, handleFreeChatSubmit } = await import('./src/game/dialogue.js');
    const r = s.residents.find(r => r.id === 'lina');
    talkToResident(r);
    advanceDialogue();
    s.dialogue.choices.find(c => c.label.includes('聊聊委托')).action();
    advanceDialogue();
    s.dialogue.choices.find(c => c.label.includes('接取委托')).action();
    talkToResident(r);
    await handleFreeChatSubmit('委托要送到哪里？');
    return [s.commissions.active.buildingId, s.dialogue.script[0].text, s.economy.wallets.player.balance];
  });
  expect(result).toEqual(['herb_greenhouse', expect.stringMatching(/风铃草 ×2.*草药种植床.*10 风贝/), 80]);
});

for (const [view, route] of [['', 'tide'], ['?view=3d', 'light']]) {
  test('a first order unlocks the harbor chapter and a persistent keepsake ' + route, async ({page}) => {
    await boot(page, view);
    const result = await page.evaluate(async route => {
      const { state: s, dom } = await import('./src/state.js');
      const { update } = await import('./src/game/update.js');
      const { advanceDialogue, closeDialogue } = await import('./src/game/dialogue.js');
      const { chapter } = await import('./src/world/simulation/harbor.js');
      const { commissionProgress, activeCommission } = await import('./src/world/simulation/commissions.js');
      const { saveGame } = await import('./src/game/save.js');
      const check = (ok, name) => {
        if (!ok) throw Error(name + ' / ' + s.currentSceneId + ' / ' + dom.statusToast.textContent);
      };
      const choose = label => {
        advanceDialogue();
        const option = [...dom.dialogueChoices.children].find(b => b.textContent.includes(label));
        check(option, label + ' ' + dom.dialogueBody.textContent);
        option.click();
      };
      const walk = stop => {
        for (let i = 0; i < 2400 && !stop(); i++) update(.05);
        check(stop(), 'walking to ' + chapter(s).title);
      };
      check(s.char.level === 1 && !dom.btnChapter.hidden, 'new arrival');
      dom.btnChapter.click();
      dom.townContent.querySelector('[data-order=herb_greenhouse] button').click();
      dom.btnTownClose.click();
      for (let i = 0; i < 3 && !s.dialogue.open; i++) {
        const { source } = commissionProgress(s, activeCommission(s));
        dom.btnOrderGuide.click();
        walk(() => source?.collected || s.dialogue.open);
      }
      choose('确认交货');
      closeDialogue();
      check(chapter(s).step === 2, 'receipt');
      const go = () => {
        dom.btnChapter.click();
        walk(() => s.dialogue.open);
      };
      go();
      choose('给霍恩看');
      closeDialogue();
      go();
      choose('暂时合上');
      check(s.harbor.stage === 'log', 'postpone');
      go();
      choose(route === 'light' ? '循灯光' : '听潮声');
      check(s.harbor.route === route, 'record choice');
      go();
      choose('海雾来信');
      closeDialogue();
      check(chapter(s).token && dom.btnChapter.hidden, 'ending');
      s.char.hp = 50;
      dom.btnTownPanel.click();
      dom.townPanel.querySelector('[data-town-tab=harbor]').click();
      dom.townContent.querySelector('.harbor-next').click();
      const used = dom.townContent.querySelector('.harbor-next').disabled;
      check(saveGame(), 'save');
      return [s.harbor.stage, s.harbor.route, s.char.level, s.char.hp, used];
    }, route);
    expect(result).toEqual(['done', route, 2, 80, true]);
    await page.reload();
    await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, {timeout: 20000});
    await page.click('#btnTownPanel');
    await page.click('[data-town-tab=harbor]');
    await expect(page.locator('.harbor-next')).toHaveText('明日再用');
    await expect(page.locator('.harbor-chapter')).toContainText(route === 'light' ? '琥珀灯芯' : '白螺哨');
  });
}
