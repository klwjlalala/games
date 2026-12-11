const { test, expect } = require('@playwright/test');

const base = process.env.WHISPERING_GAME_URL
  || 'http://127.0.0.1:4173/prototypes/whispering_coast_walk/';

test('the game page enables model-driven resident decisions through the local AI endpoint', async ({ page }) => {
  const pageErrors = [];
  const requests = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.route('**/api/status', route => route.fulfill({
    json: { configured: true, model: 'browser-contract-model', baseUrl: 'http://local.test/v1' }
  }));
  await page.route('**/api/chat', async route => {
    const body = route.request().postDataJSON();
    requests.push(body);
    const isDecision = body.messages[0].content.includes('居民自主决策器');
    if (!isDecision) {
      return route.fulfill({
        json: {
          choices: [{
            message: {
              role: 'assistant',
              content: JSON.stringify({
                reply: '好，我这就去海岸看看风铃草。',
                action: {
                  sceneId: 'coast',
                  poiId: 'west_flowers',
                  activity: '应 ASTRA 的请求检查风铃草',
                  bark: '我去海岸看看。'
                }
              })
            }
          }]
        }
      });
    }
    const perception = JSON.parse(body.messages.at(-1).content);
    return route.fulfill({
      json: {
        choices: [{
          message: {
            role: 'assistant',
            content: JSON.stringify({
              sceneId: 'town',
              poiId: 'market_stall',
              activity: '前往广场了解小镇近况',
              bark: '我去广场看看。'
            })
          }
        }]
      }
    });
  });

  await page.goto(base);
  const aiButton = page.locator('#btnAiWorld');
  await expect(aiButton).toContainText('AI居民关闭');
  await aiButton.click();
  await expect(aiButton).toContainText('AI居民运行中');
  await expect.poll(() => requests.length, { timeout: 15000 }).toBeGreaterThan(0);

  expect(requests[0].messages[0].content).toContain('居民自主决策器');
  expect(JSON.parse(requests[0].messages.at(-1).content).availableDestinations.length).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() =>
    window.__WHISPERING_WORLD__.getResidents().find(resident => resident.id === 'lina').targetSceneId
  )).toBe('town');

  const reply = await page.evaluate(() =>
    window.__WHISPERING_WORLD__.chatWithResident('lina', '请去海岸看看风铃草。')
  );
  expect(reply).toContain('海岸');
  await expect.poll(() => page.evaluate(() =>
    window.__WHISPERING_WORLD__.getResidents().find(resident => resident.id === 'lina').targetSceneId
  )).toBe('coast');
  expect(requests.at(-1).messages[0].content).toContain('扮演风车港居民');
  expect(pageErrors).toEqual([]);

  await aiButton.click();
  await expect(aiButton).toContainText('AI居民关闭');
});

test('the game page explains when the local model service is unavailable', async ({ page }) => {
  await page.route('**/api/status', route => route.fulfill({
    status: 503,
    json: { configured: false, error: 'local-model-service-offline' }
  }));
  await page.goto(base);
  const aiButton = page.locator('#btnAiWorld');
  await expect(aiButton).toContainText('AI未连接');
  await aiButton.click();
  await expect(page.locator('#statusToast')).toContainText('local-model-service-offline');
});
