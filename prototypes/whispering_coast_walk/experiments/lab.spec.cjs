const { test, expect } = require('@playwright/test');

const base = process.env.LAB_TEST_URL || 'http://127.0.0.1:4173/prototypes/whispering_coast_walk/experiments/';
const offlineIds = [
  'A01','A02','A03','A04','A05','A06','A07','A08',
  'B01','B02','B03','B04','B05','B06',
  'C01','C02','C06','D01','D04','D05','D06',
  'E01','E02','E03','E04','E05'
];
const modelIds = ['C03','C04','C05','D02','D03'];

test('all offline functional demos run in the browser', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(base);
  await expect(page.locator('#catalog')).toContainText('A01');
  for (const id of offlineIds) {
    await page.locator('.catalog-link').filter({ hasText: id }).first().click();
    await page.locator('#runDemo').click();
    await expect(page.locator('#runStatus')).toHaveText('已完成', { timeout: 5000 });
    await expect(page.locator('#result')).toContainText('"status": "ok"');
  }
  expect(pageErrors).toEqual([]);
});

test('LLM demos explicitly request a provider instead of faking a response', async ({ page }) => {
  for (const id of modelIds) {
    await page.goto(base + '?id=' + id);
    await page.locator('#runDemo').click();
    await expect(page.locator('#runStatus')).toHaveText('等待模型配置', { timeout: 5000 });
    await expect(page.locator('#result')).toContainText('"status": "needs-model"');
  }
});

test('a late model result cannot replace the copied result for another demo', async ({ page, context }) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, 'writeText', {
      value: async text => { window.copiedText = text; }
    });
  });
  await page.route('**/api/status', route => route.fulfill({ json: { configured: true, model: 'contract-test' } }));
  let release;
  const delay = new Promise(resolve => { release = resolve; });
  await page.route('**/api/chat', async route => {
    await delay;
    await route.fulfill({ status: 401, json: { error: { message: 'Invalid API Key' } } });
  });
  await page.goto(base + '?id=C03');
  const request = page.waitForRequest('**/api/chat');
  await page.locator('#runDemo').click();
  await request;
  await page.locator('.catalog-link').filter({ hasText: 'A02' }).click();
  await page.locator('#runDemo').click();
  await expect(page.locator('#runStatus')).toHaveText('已完成');
  const response = page.waitForResponse('**/api/chat');
  release();
  await response;
  await page.getByRole('button', { name: '复制结果' }).click();
  expect(await page.evaluate(() => JSON.parse(window.copiedText).details.dayIndex)).toBe(2);
  await page.locator('.catalog-link').filter({ hasText: 'C03' }).click();
  await expect(page.locator('#runStatus')).toHaveText('运行失败');
  await expect(page.locator('#result')).toContainText('Invalid API Key');
});

test('movement preview changes frames and terminates at the world position', async ({ page }) => {
  await page.goto(base + '?id=E02');
  await page.locator('#runDemo').click();
  await expect(page.locator('#runStatus')).toHaveText('已完成');
  const canvas = page.locator('#visualCanvas');
  await expect(canvas).toBeVisible();
  const initial = await canvas.evaluate(node => node.toDataURL());
  await expect.poll(() => canvas.evaluate(node => node.toDataURL())).not.toBe(initial);
  const { details } = JSON.parse(await page.locator('#result').innerText());
  const endpoint = details.nodes.at(-1);
  expect(endpoint.location).toBe(details.simulationLocation);
  expect(details.samples.at(-1)).toEqual({ t: 1, x: endpoint.x, y: endpoint.y });
  await expect.poll(() => canvas.evaluate((node, { x, y }) =>
    [...node.getContext('2d').getImageData(x, y, 1, 1).data], endpoint)).toEqual([112, 198, 176, 255]);
});

test('the toolbar retries a failed report with the existing activity receipt', async ({ page }) => {
  await page.route('**/api/status', route => route.fulfill({ json: { configured: true, model: 'contract-test' } }));
  const requests = [];
  const call = (id, name, args) => ({
    role: 'assistant', content: null,
    tool_calls: [{ id, type: 'function', function: { name, arguments: JSON.stringify(args) } }]
  });
  const replies = [
    call('observe', 'observe_environment', {}),
    call('fishing', 'start_activity', { type: 'fishing', location: 'harbor' }),
    null,
    { role: 'assistant', content: '捕鱼活动正在进行。' }
  ];
  await page.route('**/api/chat', route => {
    requests.push(route.request().postDataJSON());
    const message = replies.shift();
    return message ? route.fulfill({ json: { choices: [{ message }] } })
      : route.fulfill({ status: 502, json: { error: 'provider disconnected' } });
  });
  await page.goto(base + '?id=C04');
  await page.getByRole('button', { name: '运行实验' }).click();
  await expect(page.locator('#runStatus')).toHaveText('行动已执行 · 汇报待重试');
  const before = JSON.parse(await page.locator('#result').innerText());
  await page.getByRole('button', { name: '重试模型汇报' }).click();
  await expect(page.locator('#runStatus')).toHaveText('已完成');
  const after = JSON.parse(await page.locator('#result').innerText());
  expect(after.details.activityReceipt).toEqual(before.details.activityReceipt);
  expect(after.state).toEqual(before.state);
  expect(after.events).toEqual(before.events);
  expect(requests.at(-1).tools).toBeUndefined();
  expect(JSON.parse(requests.at(-1).messages.at(-1).content)).toEqual(before.details.activityReceipt);
});

test('the negotiated total respects the submitted purchase budget', async ({ page }) => {
  await page.route('**/api/status', route => route.fulfill({ json: { configured: true, model: 'contract-test' } }));
  const decisions = [
    { decision: 'counter', price: 8, reason: '按每条 4 成交' },
    { decision: 'counter', price: 4 },
    { decision: 'accept', price: 4 }
  ];
  await page.route('**/api/chat', route => route.fulfill({
    json: { choices: [{ message: { role: 'assistant', content: JSON.stringify(decisions.shift()) } }] }
  }));
  await page.goto(base + '?id=D03');
  await page.getByLabel('两条鱼的采购总预算（金币）').fill('8');
  await page.getByRole('button', { name: '运行实验' }).click();
  await expect(page.locator('#runStatus')).toHaveText('已完成');
  const outcome = JSON.parse(await page.locator('#result').innerText());
  expect(outcome.details.order.maxTotal).toBe(8);
  expect(outcome.details.blockedOffers.map(offer => offer.total)).toEqual([10, 16]);
  expect(outcome.details.confirmation.total).toBe(8);
  expect(outcome.events.filter(event => event.type === 'trade-completed')).toHaveLength(1);
});
