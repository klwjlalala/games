const { test, expect } = require('@playwright/test');

const URL = 'http://127.0.0.1:4173/prototypes/whispering_coast_walk/';

test('Whispering Coast boots, reports autonomous weather and opens the world map', async ({ page }) => {
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });

  await page.goto(URL);
  await expect.poll(
    () => page.evaluate(() => Boolean(window.__WHISPERING_WORLD__)),
    { timeout: 12000 }
  ).toBe(true);

  await expect(page.locator('#loadingStatus')).toHaveText('19 / 19', { timeout: 20000 });
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/);
  await expect(page.locator('#scene')).toBeVisible();

  const residents = await page.evaluate(() => window.__WHISPERING_WORLD__.getResidents());
  expect(residents).toHaveLength(8);

  await page.locator('#btnWeather').click();
  await expect(page.locator('#statusToast')).toContainText('强度');
  await expect(page.locator('#btnWeather')).toContainText(/晴朗|阴天|降雨|大风|海雾/);

  await page.locator('#btnWorldMap').click();
  await expect(page.locator('#worldMapOverlay')).toHaveClass(/visible/);
  await expect(page.locator('.world-map-node')).toHaveCount(5);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
