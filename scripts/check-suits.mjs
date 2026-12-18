import assert from 'node:assert/strict';
import { suit, suits } from '../dist/engine.js';
import { newMatch } from '../dist/match.js';
import { browserName, runInBrowser } from './browser-site.mjs';
import { puzzleAfter } from './table-scenarios.mjs';

let seed = 3;
const draw = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const recover = newMatch(draw, true, 'recover', 'robbers', 3);
assert.equal(new Set(recover.game.hands[0].slice(0, 7).map(suit)).size, 4);
const ink = el => getComputedStyle(el).color;

await runInBrowser(async (browser, origin) => {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + '/version.json');
  for (const [theme, palette, language] of [['sage', 'classic', 'pl'], ['ukraine', 'ukraine', 'pl'],
    ['navy', 'navy', 'ar'], ['night-sky', 'starry-sky', 'ar'], ['navy', 'contrast', 'ar']]) {
    const preferences = { theme, language, large: true, contrast: palette === 'contrast',
      'show-trick-history': true, 'play-pace': 'slow' };
    const load = async state => {
      await page.evaluate(({ state, preferences }) => {
        localStorage.clear();
        localStorage.setItem('games-chest-kierki-hide-welcome', 'true');
        localStorage.setItem('games-chest-kierki-profile-v1', JSON.stringify({
          preferences, progress: { results: {}, unlockedThemes: ['night-sky'] }
        }));
        localStorage.setItem('games-chest-kierki-training-v1', JSON.stringify({ active: true,
          session: { ...state, id: 'suits', started: true, difficulty: 'easy', scorecardOpen: false } }));
      }, { state, preferences });
      await page.goto(origin);
      assert.equal(await page.locator('html').getAttribute('data-gc-palette'), palette);
      assert.equal(await page.locator('html').getAttribute('dir'), language === 'ar' ? 'rtl' : 'ltr');
      assert.ok(await page.locator('#large').isChecked());
    };
    const colors = new Map();
    for (const symbol of suits) {
      await page.setViewportSize({ width: 320, height: 640 });
      await load(recover);
      const option = page.locator('#actions [data-suit="' + symbol + '"]');
      const color = await option.evaluate(ink);
      colors.set(symbol, color);
      await option.tap();
      const trump = page.locator('#trump [data-gc-suit]');
      assert.equal(await trump.textContent(), symbol);
      assert.equal(await trump.evaluate(ink), color);
      assert.equal(await trump.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
      await page.setViewportSize({ width: 568, height: 310 });
      assert.equal(await trump.evaluate(ink), color);
      const [r, g, b] = color.match(/\d+/g).map(Number);
      assert.equal(r > Math.max(g, b) + 60, '♥♦'.includes(symbol));
      assert.equal(r > 200, ['navy', 'starry-sky'].includes(palette));
    }
    await load(puzzleAfter(10));
    const last = page.locator('#status [data-gc-suit]');
    assert.equal(await last.evaluate(ink), colors.get(await last.getAttribute('data-gc-suit')));
    await page.locator('[data-gc-history-trigger="history"]').tap();
    const moves = page.locator('.history-puzzle-moves [data-gc-suit]');
    await moves.first().waitFor();
    for (const move of await moves.all()) {
      assert.equal(await move.evaluate(ink), colors.get(await move.getAttribute('data-gc-suit')));
    }
    assert.deepEqual(errors, []);
    console.log(browserName, palette, language, 'A+ · Odgrywka i Układanka OK');
  }
  await page.close();
});
