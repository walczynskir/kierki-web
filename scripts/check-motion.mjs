import assert from 'node:assert/strict';
import { browserName, runInBrowser, toolbarAction } from './browser-site.mjs';
import { beforeFourthCard, beforeTrump, finalTrick, puzzleAfter, shortHand, tricks } from './table-scenarios.mjs';

const portrait = { width: 320, height: 640 };
const landscape = { width: 568, height: 300 };
const gameKey = 'games-chest-kierki-game-v1';
const trainingKey = 'games-chest-kierki-training-v1';

async function check(browser, origin, language) {
  const page = await browser.newPage({ viewport: portrait, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**/*', route => route.abort());
  await page.addInitScript(({ gameKey, trainingKey }) => {
    Object.defineProperty(navigator, 'standalone', { value: true });
    window.saved = () => (JSON.parse(localStorage.getItem(trainingKey))?.session || JSON.parse(localStorage.getItem(gameKey))).game;
    window.batches = [];
    new MutationObserver(records => {
      for (const record of records) for (const layer of record.addedNodes) {
        if (!layer.classList?.contains('gc-card-motion')) continue;
        const game = window.saved();
        const flights = [...layer.querySelectorAll('.gc-card-flight')];
        const mode = layer.dataset.motion;
        const aimedAt = node => {
          const rect = node.getBoundingClientRect();
          return flights.every(({ style }) =>
            Math.abs(parseFloat(style.left) + parseFloat(style.width) / 2 - rect.left - rect.width / 2) < 1 &&
            Math.abs(parseFloat(style.top) + parseFloat(style.height) / 2 - rect.top - rect.height / 2) < 1);
        };
        if (mode === 'collect') {
          const place = ['south', 'west', 'north', 'east'][game.tricks.at(-1).taker];
          if (!aimedAt(document.querySelector(`#places [data-gc-card-seat="${place}"] .gc-player-value`))) {
            throw Error('Wrong trick recipient ' + place);
          }
        }
        if (game.mode === 'puzzle' && mode === 'move' && game.lastMove?.card != null &&
            !aimedAt(document.querySelector(`#middle [data-card="${game.lastMove.card}"]`))) throw Error('Wrong puzzle column');
        window.batches.push({
          mode, count: flights.length, phase: game.phase,
          faces: flights.filter(node => node.querySelector('.gc-playing-card:not(.gc-pc-back)')).length,
          active: layer.inert && layer.getAttribute('aria-hidden') === 'true' && flights.every(node => node.getAnimations().length)
        });
      }
    }).observe(document, { childList: true, subtree: true });
  }, { gameKey, trainingKey });
  const state = () => page.evaluate(() => window.saved());
  const settled = () => page.waitForFunction(() => !document.querySelector('.gc-card-motion,[data-gc-motion-pending]'));
  const batches = () => page.evaluate(() => window.batches);
  const tap = selector => page.locator(selector).tap();
  async function expect(mode, count, phase, faces = count) {
    await page.waitForFunction(() => window.batches.length > 0);
    const batch = await page.evaluate(() => window.batches.shift());
    assert.deepEqual(batch, { mode, count, phase, faces, active: true });
    assert.deepEqual(errors, []);
  }
  async function load(state, viewport) {
    await page.setViewportSize(viewport);
    await page.goto(origin + '/version.json');
    await page.evaluate(({ state, language, gameKey, trainingKey }) => {
      localStorage.clear();
      localStorage.setItem('games-chest-kierki-hide-welcome', 'true');
      localStorage.setItem('games-chest-kierki-options-v1', JSON.stringify({
        language, large: true, 'show-history': true, 'play-pace': 'slow', 'auto-scorecard': false,
        'show-avatars': language === 'pl', 'hand-layout': language === 'ar' ? 'rows' : 'fan'
      }));
      if (!state) return;
      const session = { ...state, started: true, difficulty: 'easy', id: 'motion' };
      if (state.match.single) localStorage.setItem(trainingKey, JSON.stringify({ active: true, session }));
      else localStorage.setItem(gameKey, JSON.stringify(session));
    }, { state, language, gameKey, trainingKey });
    await page.goto(origin);
    assert.ok(await page.locator('#large').isChecked());
    assert.equal(await page.locator('html').getAttribute('dir'), language === 'ar' ? 'rtl' : 'ltr');
    if (!state) return;
    assert.deepEqual(await batches(), []);
    await toolbarAction(page, 'fullscreen');
    await page.waitForSelector('.game-fullscreen');
  }
  async function play(id) {
    const point = await page.locator(`#hand button[data-card="${id}"]:enabled`).evaluate(button => {
      const r = button.getBoundingClientRect();
      const y = r.top + r.height / 2;
      // Tap the middle of the visible strip, clear of the rotated edges.
      const hits = [];
      for (let x = r.left + 2; x < r.right; x += 2) {
        if (document.elementFromPoint(x, y)?.closest('button') === button) hits.push(x);
      }
      if (hits.length) return { x: hits[Math.floor(hits.length / 2)], y };
    });
    assert.ok(point, 'unreachable card ' + id);
    await page.touchscreen.tap(point.x, point.y);
  }
  try {
    await load(null, portrait);
    await expect('deal', 52, 'play', 13);
    const opening = await state();
    await page.setViewportSize(landscape);
    await settled();
    assert.deepEqual(await state(), opening);
    await page.reload();
    assert.deepEqual(await batches(), []);
    for (const viewport of [portrait, landscape]) {
      for (const trick of tricks) {
        const start = beforeFourthCard(trick);
        await load(start, viewport);
        await play(trick.cards.at(-1));
        await expect('move', 1, 'review');
        await settled();
        assert.equal((await state()).tricks.at(-1).taker, trick.taker);
        await tap('#next-trick');
        await expect('collect', 4, 'play');
        await settled();
        const collected = await state();
        assert.equal(collected.trick.length, 0);
        await toolbarAction(page, 'undo');
        await expect('undo', 4, 'play');
        assert.deepEqual(await state(), start.game);
        await toolbarAction(page, 'redo');
        await expect('redo', 4, 'play');
        await settled();
        assert.deepEqual(await state(), collected);
      }
      for (const n of [4, 3, 2]) {
        const start = shortHand(n);
        await load(start, viewport);
        const faces = page.locator('#hand .gc-pc-full');
        assert.equal(await faces.count(), n === 4 ? 0 : n);
        const id = await page.locator('#hand button:enabled').first().getAttribute('data-card');
        await play(id);
        await expect('move', 1, 'review');
        await settled();
        assert.equal(await faces.count(), n === 2 ? 0 : n - 1);
        await toolbarAction(page, 'undo');
        await expect('undo', 1, 'play');
        await settled();
        assert.deepEqual((await state()).hands, start.game.hands);
        assert.equal(await faces.count(), n === 4 ? 0 : n);
      }
      await load(finalTrick(), viewport);
      await tap('#next-trick');
      await expect('collect', 4, 'done');
      await settled();
      await tap('#next-trick');
      await expect('deal', 52, 'play', 13);
      await settled();
      await load(beforeTrump(), viewport);
      assert.equal(await page.locator('#hand .gc-hand-slot').count(), 7);
      await tap('.gc-trump-picker__no-trump');
      await expect('move', 6, 'play');
      await settled();
      await toolbarAction(page, 'undo');
      await expect('undo', 6, 'trump');
      await settled();
      assert.equal(await page.locator('#hand .gc-hand-slot').count(), 7);
      await toolbarAction(page, 'redo');
      await expect('redo', 6, 'play');
      await settled();
      assert.equal(await page.locator('#hand .gc-hand-slot').count(), 13);
      await load(puzzleAfter(0, 12023), viewport);
      await tap('#next-trick');
      assert.equal((await state()).lastMove.card, null);
      assert.deepEqual(await batches(), []);
      const puzzle = puzzleAfter(6);
      await load(puzzle, viewport);
      await play(30);
      await expect('move', 1, 'play');
      await settled();
      await toolbarAction(page, 'undo');
      await expect('undo', 1, 'play');
      assert.deepEqual(await state(), puzzle.game);
      await toolbarAction(page, 'redo');
      await expect('redo', 1, 'play');
      await settled();
      await page.waitForFunction(() => window.batches.length > 0);
      await expect('move', 1, 'play');
      await settled();
      assert.equal(await page.locator('#middle [data-gc-motion-pending]').count(), 0);
      assert.equal(await page.locator('#felt button[aria-haspopup="dialog"]').count(), 0);
      assert.deepEqual(errors, []);
      console.log(browserName, language, viewport, 'A+ deal, tricks, counters, undo, redo, trump, puzzle OK');
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await load(beforeFourthCard(tricks[0]), portrait);
    await play(tricks[0].cards.at(-1));
    await tap('#next-trick');
    assert.equal((await state()).trick.length, 0);
    assert.deepEqual(await batches(), []);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
}

await runInBrowser(async (browser, origin) => {
  for (const language of ['pl', 'ar']) await check(browser, origin, language);
});
