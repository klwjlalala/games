const { test, expect } = require('@playwright/test');

const base = 'http://127.0.0.1:4173/prototypes/whispering_coast_walk/experiments/';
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
