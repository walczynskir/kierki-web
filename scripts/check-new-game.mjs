import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { advance, dealFinished, legalCards, play, setTrump } from '../dist/engine.js';
import { matchLength, nextMatchDeal } from '../dist/match.js';
import { browserName, runInBrowser, toolbarAction } from './browser-site.mjs';
import { oldMatch, oldTraining } from './table-scenarios.mjs';

const gameKey = 'games-chest-kierki-game-v1';
const trainingKey = 'games-chest-kierki-training-v1';
const profileKey = 'games-chest-kierki-profile-v1';

// Fast-forward using legal moves. The browser handles the end of each match,
// all transitions to the next part, and the actual progress records.
function lastReview(session) {
  let { game, match } = session;
  for (;;) {
    if (game.phase === 'trump') assert(setTrump(game, null));
    while (game.phase !== 'done') {
      if (game.phase === 'review') {
        if (match.number === matchLength(match) && dealFinished(game)) return { ...session, match, game, started: true };
        assert(advance(game));
      } else assert(play(game, legalCards(game)[0]));
    }
    ({ match, game } = nextMatchDeal(match, game, () => .31));
  }
}

await runInBrowser(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 },
    isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce' });
  // Use the bundled catalog so rapid reloads do not interrupt remote icon downloads.
  await page.route('https://games-chest.com/**', route => route.abort());
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const el = selector => page.locator(selector);
  const tap = selector => el(selector).tap();
  const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const save = (key, value) => page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [key, value]);
  let frozen = false;
  const settle = () => frozen ? page.clock.runFor(64) : page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  const reload = async () => { await page.reload(); await settle(); };
  const submit = async () => { await tap('#restart button[type=submit]'); await settle(); };
  const open = async () => { await tap('#pick-variant'); await settle(); };
  const pick = value => tap('#restart label:has(input[value="' + value + '"])');
  const slider = el('#match-difficulty input[type=range]');
  const names = ['easy', 'medium', 'hard'];
  const level = async () => names[Number(await slider.inputValue()) - 1];
  async function pickLevel(value) {
    await slider.press('Home');
    for (let i = 0; i < names.indexOf(value); ++i) await slider.press('ArrowUp');
    assert.equal(await level(), value);
    assert.equal(await slider.getAttribute('aria-valuetext'), await el('#difficulty-value').textContent());
  }
  const snapshot = () => Promise.all([gameKey, trainingKey, profileKey].map(read));

  await page.goto(origin + '/version.json');
  const legacy = oldMatch();
  legacy.past.push({ game: legacy.game, match: legacy.match });
  await page.evaluate(() => {
    localStorage.setItem('games-chest-kierki-hide-welcome', 'true');
    localStorage.setItem('games-chest-kierki-options-v1', JSON.stringify({
      large: true, 'show-history': true, 'show-trick-history': true, difficulty: 'hard', 'play-pace': 'slow'
    }));
  });
  await save(gameKey, legacy);
  await page.goto(origin);
  await settle();
  assert.deepEqual(await read(gameKey), legacy);
  assert.equal(await el('#options [name=difficulty], #options #difficulty').count(), 0);
  assert.equal(await el('#options #play-pace').count(), 1);
  for (const language of ['pl', 'ar']) {
    await el('#language').selectOption(language, { force: true });
    await settle();
    assert.equal(await el('html').getAttribute('dir'), language === 'ar' ? 'rtl' : 'ltr');
    assert(await el('#large').isChecked());
    for (const [width, height] of [[320, 640], [568, 300]]) {
      await page.setViewportSize({ width, height });
      // Flush the emulated mobile viewport before opening the dialog after rotation.
      if (browserName === 'webkit') await page.screenshot();
      await settle();
      const before = await snapshot();
      await open();
      assert.equal(await level(), 'hard');
      assert(await el('#restart-warning').isVisible());
      await page.waitForFunction(direction =>
        getComputedStyle(document.getElementById('variant-picker')).flexDirection === direction,
        width > height ? 'row' : 'column');
      const rect = await el('#restart').boundingBox();
      for (const [tab, variant] of [['#choose-full-match', 'classic-with'], ['#choose-single-contract', 'single-puzzle']]) {
        await tap(tab);
        await settle();
        assert.deepEqual(await el('#restart').boundingBox(), rect);
        const layout = await el('#restart').evaluate(dialog => {
          const body = dialog.querySelector('.gc-new-game-dialog__body');
          const boxes = [...dialog.querySelectorAll('#match-difficulty input[type=range]')].map(e => e.getBoundingClientRect());
          const footer = dialog.querySelector('.gc-new-game-dialog__footer').getBoundingClientRect();
          return body.scrollWidth <= body.clientWidth + 1 && body.scrollHeight <= body.clientHeight + 1
            && boxes.length === 1 && boxes.every(b => b.height >= 44 && b.top >= body.getBoundingClientRect().top
              && b.bottom <= footer.top + 1 && b.left >= 0 && b.right <= innerWidth);
        });
        assert(layout, [language, width, tab].join(' '));
        for (const name of names) await pickLevel(name);
        const box = await slider.boundingBox();
        await slider.tap({ position: { x: language === 'ar' ? box.width - 8 : 8, y: box.height / 2 } });
        assert.equal(await level(), 'easy');
        await pick(variant);
      }
      await pickLevel('medium');
      await tap('#restart [data-gc-dialog-cancel]');
      await settle();
      assert.deepEqual(await snapshot(), before);
      console.log(browserName, language, width, height, 'A+ both tabs OK');
    }
  }
  await page.setViewportSize({ width: 393, height: 852 });
  await el('#language').selectOption('pl', { force: true });
  await settle();
  const now = new Date('2026-01-01T10:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 60000));
  frozen = true;
  const original = await snapshot();
  for (const button of ['#pick-variant', '#new-game']) {
    for (const cancel of ['Escape', '.gc-new-game-dialog__close', '[data-gc-dialog-cancel]']) {
      await tap(button);
      await settle();
      assert.equal(await el('#variant-picker').isVisible(), button === '#pick-variant');
      if (button === '#pick-variant') {
        assert.equal(await level(), 'hard');
        await pickLevel('medium');
        await pick('cycle-without');
      }
      if (cancel === 'Escape') await page.keyboard.press('Escape');
      else await tap('#restart ' + cancel);
      await settle();
      assert(await el(button).evaluate(b => b === document.activeElement));
      assert.deepEqual(await snapshot(), original);
    }
  }

  await open();
  await pick('classic-without');
  await pickLevel('medium');
  await page.evaluate(key => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === key) {
        Storage.prototype.setItem = set;
        throw new DOMException('Full', 'QuotaExceededError');
      }
      return set.call(this, k, v);
    };
  }, profileKey);
  await submit();
  assert(await el('#training-save-error').isVisible());
  assert.deepEqual(await snapshot(), original);
  await submit();
  await reload();
  const full = await read(gameKey);
  assert.equal(full.match.format, 'classic');
  assert.equal(full.match.includePuzzle, false);
  assert.equal(full.difficulty, 'medium');
  assert.deepEqual((await read(profileKey)).progress.results, {});
  await tap('#new-game');
  await settle();
  assert.notEqual((await read(gameKey)).id, full.id);
  assert.equal((await read(gameKey)).difficulty, 'medium');
  assert.equal((await read(gameKey)).match.format, 'classic');
  console.log(browserName, 'migration, cancel, retry and quick start OK');

  async function exportCopy() {
    await toolbarAction(page, 'open-options');
    const transfer = page.waitForEvent('download');
    await tap('#export-preferences');
    const copy = JSON.parse(await readFile(await (await transfer).path(), 'utf8'));
    await page.keyboard.press('Escape');
    await settle();
    return copy;
  }
  async function importCopy(copy) {
    await toolbarAction(page, 'open-options');
    await el('#preferences-file').setInputFiles({
      name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copy))
    });
    await tap('#restore-progress');
    await settle();
    await page.keyboard.press('Escape');
    await settle();
  }

  const older = await exportCopy();
  // Backups predating training options also predate the avatar visibility setting.
  older.configuration.options['lock-avatar-editing'] = true;
  delete older.configuration.options['show-avatars'];
  delete older.configuration.options['training-contract'];
  delete older.configuration.options['training-dealer'];
  older.configuration.options.difficulty = 'easy';
  await open();
  await tap('#choose-single-contract');
  await pick('single-recover');
  await el('#training-dealer').selectOption('3');
  await pickLevel('hard');
  await submit();
  await reload();
  const training = (await read(trainingKey)).session;
  assert.equal(training.match.single, 'recover');
  assert.equal(training.difficulty, 'hard');
  assert.equal(training.match.dealer, 3);
  assert.equal(training.game.phase, 'trump');
  const copy = await exportCopy();
  assert.equal(copy.configuration.options.difficulty, 'hard');
  assert.equal(copy.configuration.options['training-contract'], 'recover');
  await open();
  assert(await el('#single-contract-options').isVisible());
  assert.equal(await level(), 'hard');
  assert.equal(await el('#training-dealer').inputValue(), '3');
  await page.keyboard.press('Escape');
  await settle();
  await tap('#new-game');
  await settle();
  const repeated = (await read(trainingKey)).session;
  assert.notEqual(repeated.id, training.id);
  assert.equal(repeated.match.dealer, 3);
  assert.equal(repeated.match.single, 'recover');
  assert.equal(repeated.difficulty, 'hard');
  await tap('.gc-trump-picker__no-trump');
  await settle();
  const active = await read(trainingKey);
  assert(active.session.past.length);
  await importCopy(older);
  await reload();
  assert.deepEqual(await read(trainingKey), active);
  await open();
  assert.equal(await level(), 'easy');
  await tap('#choose-full-match');
  await pick('cycle-without');
  await pickLevel('medium');
  await submit();
  const cycle = await read(gameKey);
  assert.equal(cycle.difficulty, 'medium');
  assert.equal(cycle.match.cycle.results.length, 0);
  assert.equal((await read(trainingKey)).active, false);
  assert.deepEqual((await read(profileKey)).progress.results, {});
  console.log(browserName, 'training, dealer and import of older backup OK');

  // A new backup may request training next while a full cycle is active.
  for (let part = 1; part <= 4; part++) {
    const current = await read(gameKey);
    assert.equal(current.id, cycle.id);
    assert.equal(current.difficulty, 'medium');
    assert.equal(current.match.cycle.results.length, part - 1);
    const review = lastReview(current);
    await save(gameKey, review);
    await reload();
    if (part === 1) {
      const before = await read(gameKey);
      assert(before.game.tricks.length && before.match.dealHistory.length);
      await importCopy(copy);
      await reload();
      assert.deepEqual(await read(gameKey), before);
      await open();
      assert(await el('#single-contract-options').isVisible());
      assert.equal(await level(), 'hard');
      await tap('#restart [data-gc-dialog-cancel]');
      await settle();
    }
    await tap('#next-trick');
    await settle();
    const results = (await read(profileKey)).progress.results;
    assert.equal(Object.keys(results).length, part + Number(part === 4));
    assert(Object.values(results).every(entry => entry.difficulty === 'medium'));
    if (part < 4) {
      await tap('#next-trick');
      await settle();
      await reload();
    }
  }
  await tap('#new-game');
  await settle();
  const replay = (await read(trainingKey)).session;
  assert.equal(replay.match.single, 'recover');
  assert.equal(replay.difficulty, 'hard');
  assert.equal(replay.match.dealer, 3);
  assert.equal(Object.keys((await read(profileKey)).progress.results).length, 5);
  console.log(browserName, 'cycle, all four results, imported quick start OK');

  // A pre-migration training session remains independent of the old preference.
  await page.evaluate(key => localStorage.removeItem(key), profileKey);
  const old = oldTraining().session;
  await save(trainingKey, { active: true, session: old });
  await reload();
  assert.equal((await read(trainingKey)).session.difficulty, old.difficulty ?? 'medium');
  await open();
  assert.equal(await level(), 'hard');
  assert(await el('#single-contract-options').isVisible());
  assert.equal(await el('input[name=single-variant]:checked').inputValue(), 'single-puzzle');
  await page.keyboard.press('Escape');
  await settle();
  await tap('#new-game');
  await settle();
  assert(await el('#restart-warning').isVisible());
  assert(await el('#variant-picker').isHidden());
  await submit();
  const practice = (await read(trainingKey)).session;
  assert.equal(practice.difficulty, 'hard');
  assert.equal(practice.match.single, 'puzzle');
  assert.equal(practice.match.dealer, (old.match.dealer + 1) % 4);
  assert.deepEqual((await read(profileKey)).progress.results, {});

  await save(trainingKey, { active: false });
  await save(gameKey, lastReview(full));
  await reload();
  await tap('#next-trick');
  await settle();
  assert.equal((await read(profileKey)).progress.results[full.id].difficulty, 'medium');
  assert.deepEqual(errors, []);
  console.log(browserName, 'legacy practice, confirmed restart and single result OK');
});
