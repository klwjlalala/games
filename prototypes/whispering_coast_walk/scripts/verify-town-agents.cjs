// Explicit live check. Uses the local game's real Magpie calls and a fresh browser save.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function verify() {
  const base = 'http://127.0.0.1:' + (process.env.PORT || 4180);
  const status = async () => (await fetch(base + '/api/agents/status')).json();
  const before = await status();
  assert.ok(before.configured, 'Start server.mjs with the local Magpie configuration');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base);
    await page.waitForSelector('#loadingOverlay.hidden', { state: 'attached' });
    await page.click('#btnTownPanel');
    await page.getByRole('button', { name: '步行前往玛拉' }).click();
    await page.waitForSelector('#dialogueChatInput:visible', { timeout: 45000 });
    assert.match(await page.innerText('#speakerTag'), /玛拉/);
    await page.fill('#dialogueChatInput', '早上好，能介绍一下你今天的工作吗？');
    await page.click('#dialogueChatSend');
    await page.waitForFunction(() => window.__WHISPERING_WORLD__.getAgents().residents.mara.replies > 0);
    await page.waitForFunction(async () => {
      const { state } = await import(location.origin + '/src/state.js');
      return !state.dialogue.isThinking;
    });
    await page.click('#dialogueBody');
    console.log('Mara', await page.innerText('#dialogueBody'));
    await page.keyboard.press('Escape');
    await page.click('#btnTownPanel');
    await page.waitForFunction(() => document.querySelector('#townProvider').innerText.includes('8/8'), null, { timeout: 170000 });
    const agents = await page.evaluate(() => window.__WHISPERING_WORLD__.getAgents());
    assert.equal(agents.model, before.model);
    assert.equal(Object.keys(agents.residents).length, 8);
    for (const [name, stats] of Object.entries(agents.residents)) {
      assert.ok(stats.decisions && stats.applied && stats.appliedLabel, name);
      console.log(name, stats.appliedLabel);
    }
    await page.click('#townAgentToggle');
    await page.reload();
    await page.waitForSelector('#loadingOverlay.hidden', { state: 'attached' });
    await page.click('#btnTownPanel');
    assert.match(await page.innerText('#townProvider'), /规则日程/);
    await page.click('#townAgentToggle');
    assert.equal(await page.evaluate(() => window.__WHISPERING_WORLD__.getAgents().enabled), true);
    assert.deepEqual(errors, []);
    const after = await status();
    const usage = Object.fromEntries(Object.entries(after.usage).map(([key, count]) => [key, count - before.usage[key]]));
    assert.ok(usage.decisions >= 8 && usage.replies >= 1 && usage.inputTokens > 0 && usage.outputTokens > 0);
    console.log(after.model, usage);
  } finally {
    await browser.close();
  }
}

verify().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
