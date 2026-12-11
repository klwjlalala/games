const { test, expect } = require('@playwright/test');

const URL = 'http://127.0.0.1:4173/prototypes/whispering_coast_walk/';

test('Whispering Coast boots, reports autonomous weather and opens the world map', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto(URL);
  await expect(page.locator('#loadingOverlay')).toHaveClass(/hidden/, { timeout: 20000 });
  await expect(page.locator('#scene')).toBeVisible();

  await page.locator('#btnWeather').click();
  await expect(page.locator('#statusToast')).toContainText('强度');
  await expect(page.locator('#btnWeather')).toContainText(/晴朗|阴天|降雨|大风|海雾/);

  await page.locator('#btnWorldMap').click();
  await expect(page.locator('#worldMapOverlay')).toHaveClass(/visible/);
  await expect(page.locator('.world-map-node')).toHaveCount(5);

  expect(pageErrors).toEqual([]);
});
