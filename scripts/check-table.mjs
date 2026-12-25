import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { rank, suit, suits } from '../dist/engine.js';
import { rankLabel, translate } from '../dist/locale.js';
import { browserName, runInBrowser, toolbarAction } from './browser-site.mjs';
import { beforeFourthCard, beforeTrump, finalTrick, oldMatch, oldTraining, puzzleAfter, tricks } from './table-scenarios.mjs';

const gameKey = 'games-chest-kierki-game-v1';
const trainingKey = 'games-chest-kierki-training-v1';
const positions = ['south', 'west', 'north', 'east'];

async function faces(cards) {
  return cards.evaluateAll(nodes => nodes.map(node => {
    const face = node.closest('.gc-playing-card') ?? node.querySelector('.gc-playing-card');
    const band = face.querySelector('.gc-pc-band');
    if (band) return band.textContent;
    const value = face.querySelector('.gc-pc-index b, .gc-pc-mini > b, text').textContent;
    const suit = face.getAttribute('aria-label').split(', ').at(-1);
    return [value, suit];
  })).then(values => values.map(value => {
    if (typeof value === 'string') return value;
    const [rank, name] = value;
    const colors = ['Trefle', 'Kara', 'Piki', 'Kiery'];
    const index = colors.findIndex(key => ['pl', 'ar'].some(lang => translate(key, lang) === name));
    assert.notEqual(index, -1, name);
    return rank + suits[index];
  }));
}

// Tap an exposed part, even when the centre of a card lies under the next card.
async function tapCard(page, label) {
  await page.locator('#hand').evaluate(hand => hand.scrollIntoView({ block: 'center' }));
  const buttons = page.locator('#hand button:enabled');
  const index = (await faces(buttons)).indexOf(label);
  assert.notEqual(index, -1, 'missing legal card ' + label);
  const point = await buttons.nth(index).evaluate(button => {
    const rect = button.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    for (let x = rect.left + 5; x < rect.right - 4; x += 3) {
      if (document.elementFromPoint(x, y)?.closest('button') === button) return { x, y };
    }
  });
  assert.ok(point, 'unreachable card ' + label);
  await page.touchscreen.tap(point.x, point.y);
}

async function check(browser, origin, language, width, height) {
  const page = await browser.newPage({
    viewport: { width, height }, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce'
  });
  // Use the bundled catalog across the rapid navigations between deal fixtures.
  await page.route('https://games-chest.com/**', route => route.abort());
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  const label = card => rankLabel(rank(card), language) + suit(card);
  const hand = page.locator('#hand .gc-hand-slot');
  const played = page.locator('#table .gc-pc-trick');
  const picker = page.locator('#actions .gc-trump-picker');
  const saved = () => page.evaluate(({ gameKey, trainingKey }) =>
    JSON.parse(localStorage.getItem(trainingKey))?.session ?? JSON.parse(localStorage.getItem(gameKey)),
    { gameKey, trainingKey });

  async function load(state, suspended) {
    const session = { id: 'table-test', started: true, difficulty: 'easy', scorecardOpen: false, ...state };
    await page.goto(origin + '/version.json');
    await page.evaluate(({ gameKey, trainingKey, session, language, suspended }) => {
      localStorage.clear();
      localStorage.setItem('games-chest-kierki-hide-welcome', 'true');
      localStorage.setItem('games-chest-kierki-options-v1', JSON.stringify({
        language, large: true, 'show-scores': true, 'show-history': true, 'show-trick-history': true, 'play-pace': 'slow'
      }));
      if (suspended) localStorage.setItem(gameKey, JSON.stringify(suspended));
      if (session.match.single) localStorage.setItem(trainingKey, JSON.stringify({ active: true, session }));
      else localStorage.setItem(gameKey, JSON.stringify(session));
    }, { gameKey, trainingKey, session, language, suspended });
    await page.goto(origin);
    await page.clock.runFor(64);
    assert.equal(await page.locator('html').getAttribute('dir'), language === 'ar' ? 'rtl' : 'ltr');
    assert.ok(await page.locator('#large').isChecked());
    assert.equal((await saved()).id, session.id);
    await checkWidth();
  }

  async function checkWidth() {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(overflow, 0, 'page overflows horizontally');
    assert.deepEqual(errors, []);
  }

  async function tapTable(target) {
    const action = page.locator('#next-trick');
    await action.scrollIntoViewIfNeeded();
    assert.equal(await action.evaluate(el => getComputedStyle(el).webkitTapHighlightColor),
      'rgba(0, 0, 0, 0)', 'touch must not tint the table panel');
    const table = await page.locator('#table').boundingBox();
    const felt = await page.locator('#felt').boundingBox();
    const cue = await page.locator('#play-card-cue').boundingBox();
    const y = felt.y + felt.height / 2;
    const points = {
      felt: [felt.x + felt.width / 2, y],
      left: [(table.x + felt.x) / 2, y],
      right: [(felt.x + felt.width + table.x + table.width) / 2, y],
      cue: [cue.x + cue.width / 2, cue.y + cue.height / 2]
    };
    assert.deepEqual(await action.evaluate((el, points) => Object.keys(points).filter(key =>
      document.elementFromPoint(...points[key]) !== el), points), [], 'blocked table targets');
    await page.touchscreen.tap(...points[target]);
  }

  async function checkInactiveTable() {
    const before = await saved();
    assert.ok(await page.locator('#next-trick').isHidden());
    await page.locator('#table').tap();
    await page.locator('#table').click({ position: { x: 15, y: 30 } });
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.deepEqual(await saved(), before);
  }

  async function checkTricks() {
    for (const scenario of tricks) {
      const { cards, taker, points } = scenario;
      await load(beforeFourthCard(scenario));
      assert.equal(await hand.count(), 13);
      assert.equal(await played.count(), 3);
      await tapCard(page, label(cards[3]));
      assert.equal(await hand.count(), 12);
      assert.equal(await played.count(), 4);
      for (const [i, card] of cards.entries()) {
        const seat = positions[(i + 1) % 4];
        assert.deepEqual(await faces(page.locator(`.gc-pc-trick[data-place="${seat}"]`)), [label(card)]);
      }
      assert.equal(await page.locator('.gc-pc-trick[data-state=winner]').getAttribute('data-place'), positions[taker]);
      assert.equal(await page.locator('[data-gc-card-seat]:has([data-winner])').getAttribute('data-gc-card-seat'), positions[taker]);
      assert.equal((await saved()).game.points[taker], points);
      // A stored preference from pre-1.31 games must not bring the points back.
      assert.equal(await page.locator('#show-scores, #places .gc-player-seat__status').count(), 0);
      const name = translate(['Ty', 'Zachód', 'Północ', 'Wschód'][taker], language);
      const message = taker === 0 ? translate('Bierzesz lewę', language)
        : translate('Lewę bierze {player}', language).replace('{player}', name);
      assert.equal(await page.locator('#status').textContent(), message);
      await page.reload();
      await page.clock.runFor(64);
      assert.equal(await page.locator('.gc-pc-trick[data-state=winner]').getAttribute('data-place'), positions[taker]);
      await tapTable(['felt', 'left', 'right', 'cue'][taker]);
      assert.equal(await played.count(), 0);
      assert.equal((await saved()).game.turn, taker);
      const seat = page.locator(`[data-gc-card-seat="${positions[taker]}"]`);
      assert.equal(await seat.locator('.gc-player-value').textContent(), '1');
      assert.equal(await seat.locator('[aria-current=true]').count(), 1);
    }
  }

  async function checkTrump() {
    const state = beforeTrump();
    const sorted = cards => cards.slice().sort((a, b) => a - b).map(label);
    await load(state);
    await page.reload();
    await page.clock.runFor(64);
    assert.deepEqual(await faces(hand), sorted(state.game.hands[0].slice(0, 7)));
    assert.equal(await page.locator('#hand button').count(), 0);
    assert.equal(await played.count(), 0);
    assert.equal(await page.locator('#table .gc-playing-card').count(), 0);
    assert.ok(await picker.isVisible());
    const tableBox = await page.locator('#table').boundingBox();
    const pickerBox = await picker.boundingBox();
    const handBox = await page.locator('#hand').boundingBox();
    assert.ok(tableBox.y + tableBox.height <= pickerBox.y + 1 && pickerBox.y + pickerBox.height <= handBox.y + 1);
    assert.deepEqual(await picker.locator('[data-suit]').evaluateAll(buttons =>
      buttons.map(b => [b.dataset.suit, b.disabled])), [['♣', true], ['♦', false], ['♠', false], ['♥', false]]);
    await picker.evaluate(node => node.scrollIntoView({ block: 'center' }));
    await picker.locator('[data-suit="♥"]').tap();
    assert.equal((await saved()).game.trump, '♥');
    assert.equal(await page.locator('#trump [data-gc-suit]').textContent(), '♥');
    assert.deepEqual(await faces(hand), sorted(state.game.hands[0]));
    assert.equal(await picker.count(), 0);
    await page.locator('#undo').tap();
    assert.equal(await hand.count(), 7);
    assert.equal((await saved()).game.phase, 'trump');
    await picker.evaluate(node => node.scrollIntoView({ block: 'center' }));
    await picker.locator('.gc-trump-picker__no-trump').tap();
    assert.equal(await page.locator('#hand button:enabled').count(), 13);
    assert.equal((await saved()).game.trump, null);
    assert.ok((await page.locator('#trump').textContent()).includes(translate('Bez atu', language)));
    assert.equal(await picker.count(), 0);
    await checkWidth();
  }

  async function checkSeats(game) {
    for (const [player, position] of positions.entries()) {
      const seat = page.locator(`[data-gc-card-seat="${position}"]`);
      const place = game.finishOrder.indexOf(player) + 1;
      const count = place ? place + '.'
        : String(game.hands[player].length);
      assert.equal(await seat.locator('.gc-player-value').textContent(), count);
      const show = game.phase !== 'done' && (player !== 0 ||
        (game.lastMove?.player === 0 && game.lastMove.card === null));
      const move = game.lastMove?.player === player ? game.lastMove.card : game.lastMoves?.[player];
      const expected = !show || move === undefined ? [] : [move === null ? translate('Pas', language) : label(move)];
      assert.deepEqual(await seat.locator('.gc-player-seat__status').allTextContents(), expected, position);
      assert.equal(await seat.locator('[aria-current=true]').count(), Number(game.phase === 'play' && game.turn === player));
    }
    assert.deepEqual(await page.locator('#places .gc-player-seat__status').evaluateAll(nodes =>
      nodes.filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.textContent)), [], 'clipped move');
    const last = game.lastMove?.card;
    assert.deepEqual(await faces(page.locator('.puzzle-last-card')), last == null ? [] : [label(last)]);
    await checkWidth();
  }

  async function checkColumns(game) {
    const columns = page.locator('.puzzle-column');
    assert.equal(await columns.count(), 4);
    for (const [index, color] of suits.entries()) {
      const range = game.rows[color];
      const cards = columns.nth(index).locator('.gc-playing-card');
      const expected = range ? Array.from({ length: range.high - range.low + 1 },
        (_, i) => label(index * 13 + range.high - 2 - i)) : [];
      assert.deepEqual(await faces(cards), expected);
    }
    // Probe actual stacking rather than assuming a particular z-index scheme.
    await page.locator('.puzzle-columns').evaluate(node => node.scrollIntoView({ block: 'center' }));
    const layout = await columns.evaluateAll(nodes => nodes.map(column => {
      const eight = [...column.children].find(node => node.classList.contains('puzzle-hint') && node.textContent.startsWith('8') || Number(node.dataset.card) % 13 === 6);
      const cards = [...column.querySelectorAll('.gc-playing-card')];
      const boxes = cards.map(card => card.getBoundingClientRect());
      const labels = cards.map(card => card.querySelector('.gc-pc-band, b')?.getBoundingClientRect());
      const pivot = cards.indexOf(eight);
      const oneSided = cards.length > 1 && (pivot === 0 || pivot === cards.length - 1);
      const failures = [];
      const at = (box, y) => document.elementsFromPoint(box.left + box.width / 2, y)
        .find(node => node.matches('.gc-playing-card, .puzzle-hint'));
      for (const [i, box] of boxes.entries()) {
        const card = cards[i];
        const rank = Number(card.dataset.card) % 13 + 2;
        const index = labels[i];
        if (!index || at(index, index.top + index.height / 2) !== card) failures.push(rank + ' unreadable');
        const nearOuterEight = oneSided && (i === pivot || i - 1 === pivot);
        if (i > 0) {
          // The compact ends are shorter than the faces under them. Compare
          // visible indices and probe both layers where the two cards meet.
          if (index.top <= labels[i - 1].top) failures.push(rank + ' order');
          const y = i <= pivot ? boxes[i - 1].bottom - 2 : box.top + 2;
          const stack = document.elementsFromPoint(box.left + box.width / 2, y);
          if (!nearOuterEight && !(stack.includes(card) && stack.includes(cards[i - 1]))) {
            failures.push(rank + ' overlap');
          }
        }
        // Upward cards expose the lower index, downward cards the upper index.
        const outer = i === 0 || i === cards.length - 1;
        const top = at(box, box.top + 3) === card;
        const bottom = at(box, box.bottom - 3) === card;
        if ((i < pivot && !bottom) || (i > pivot && !top)) failures.push(rank + ' hidden index');
        if (i === pivot && at(box, box.top + box.height / 2) !== card) failures.push('hidden eight');
        const band = outer ? undefined : i < pivot ? 'bottom' : i > pivot ? 'top' : 'center';
        if (card.dataset.gcBand !== band) failures.push(rank + ' wrong band');
        if (outer) {
          if (!(top && bottom)) failures.push(rank + ' covered');
          const symbol = card.querySelector('.gc-pc-mini > svg')?.getBoundingClientRect();
          if (!symbol || symbol.width < 5 || symbol.right > box.right || index.left < box.left ||
            at(symbol, symbol.top + symbol.height / 2) !== card) failures.push(rank + ' indistinct suit');
          if (parseFloat(getComputedStyle(card).fontSize) < 10) failures.push(rank + ' too small');
        }
      }
      const box = eight.getBoundingClientRect();
      const axis = column.getBoundingClientRect();
      if (box.top > axis.top + axis.height / 2 || box.bottom < axis.top + axis.height / 2) failures.push('eight off axis');
      return { top: axis.top, failures };
    }));
    for (const [i, column] of layout.entries()) {
      assert.ok(Math.abs(column.top - layout[0].top) < 1, 'aligned columns');
      assert.deepEqual(column.failures, [], suits[i] + ' puzzle stack');
    }
  }

  async function checkPuzzle() {
    const start = puzzleAfter(0, 12023);
    await load(start);
    await checkSeats(start.game);
    await checkColumns(start.game);
    assert.equal(await page.locator('.puzzle-column > .puzzle-hint').count(), 4);
    assert.equal(await page.locator('#actions button').count(), 0);
    await tapTable('left');
    await checkSeats(puzzleAfter(1, 12023).game);
    await page.clock.runFor(2500); // exactly one computer move after a pass at slow pace
    await checkSeats(puzzleAfter(2, 12023).game);
    await checkColumns(puzzleAfter(2, 12023).game);

    const early = puzzleAfter(12, 12023);
    await load(early);
    assert.equal(early.game.lastMoves[1], null);
    assert.equal(early.game.lastMoves[3], 21); // 10♦
    assert.deepEqual(early.game.hands.map(h => h.length), [12, 11, 10, 11]);
    await checkSeats(early.game);
    await checkColumns(early.game);

    for (const [card, low, high] of [[34, 7, 10], [30, 6, 9]]) {
      const middle = puzzleAfter(6);
      await load(middle);
      await checkSeats(middle.game);
      await checkColumns(middle.game);
      await checkInactiveTable();
      assert.deepEqual(await faces(page.locator('#hand button:enabled')), ['9♦', '6♠', '10♠']);
      await tapCard(page, label(card));
      const { game } = await saved();
      assert.deepEqual(game.rows['♠'], { low, high });
      assert.deepEqual(game.lastMove, { player: 0, card });
      await checkSeats(game);
      await checkColumns(game);
    }

    const firstOut = puzzleAfter(54);
    await load(firstOut);
    await checkSeats(firstOut.game);
    await checkColumns(firstOut.game);
    const last = puzzleAfter(62, 12023);
    await load(last);
    await tapCard(page, 'A♠');
    const end = (await saved()).game;
    assert.equal(end.phase, 'done');
    assert.deepEqual(end.finishOrder, [2, 1, 3, 0]);
    assert.deepEqual(end.points, [-10, 5, 10, -5]);
    assert.ok(await page.locator('#scorecard').isHidden(), 'training leaves the final layout visible');
    await page.clock.runFor(400);
    await checkSeats(end);
    await checkColumns(end);
    await toolbarAction(page, 'open-options');
    await page.locator('#show-avatars').uncheck();
    await page.keyboard.press('Escape');
    await page.clock.runFor(90);
    assert.equal(await page.locator('#places .player-avatar-thumbnail:visible').count(), 0);
    await checkSeats(end);
    await checkColumns(end);
    await checkInactiveTable();
    assert.equal(await page.locator('#middle .gc-pc-mini').count(), 8);
    assert.equal(await page.locator('#middle .puzzle-column > .gc-playing-card').count(), 52);
    assert.equal(await hand.count(), 0);
    assert.equal(await page.locator('.gc-card-table__back').count(), 0);
  }

  async function checkDealResults() {
    const score = page.locator('#scorecard');
    const trigger = page.locator('#scorecard-title');
    const next = page.locator('#next-trick');
    const auto = page.locator('#auto-scorecard');
    const cue = page.locator('#play-card-cue');
    async function enable() {
      await toolbarAction(page, 'open-options');
      assert.equal(await auto.isChecked(), false);
      await auto.check();
      await page.keyboard.press('Escape');
      await page.clock.runFor(80);
      assert.ok(await score.isHidden());
    }
    for (const last of [false, true]) {
      await load(finalTrick(last));
      assert.equal(await auto.isChecked(), false);
      assert.equal(await cue.textContent(), translate('Kliknij stół, aby zakończyć rozdanie', language));
      await next.tap();
      assert.equal((await saved()).game.phase, 'done');
      assert.ok(await score.isHidden());
      await page.reload();
      await page.clock.runFor(80);
      assert.ok(await score.isHidden());
      await trigger.tap();
      await score.waitFor();
      assert.equal(await page.locator('#match-result').isVisible(), last);
      await page.reload();
      await page.clock.runFor(80);
      assert.ok(await score.isVisible(), 'remember manual opening');
      await score.locator('[data-gc-history-close]').tap();
      await score.waitFor({ state: 'hidden' });
      if (!last) {
        await tapTable('cue');
        assert.equal((await saved()).match.number, 2);
        assert.ok(await score.isHidden());
      }
      await checkWidth();

      await load(finalTrick(last));
      await enable();
      await page.reload();
      await page.clock.runFor(80);
      assert.ok(await auto.isChecked());
      assert.equal(await cue.textContent(), translate('Kliknij stół, aby zobaczyć wynik rozdania', language));
      await next.tap();
      await score.waitFor();
      assert.equal(await page.locator('#match-result').isVisible(), last);
      await page.keyboard.press('Escape');
      await page.reload();
      await page.clock.runFor(80);
      assert.ok(await score.isHidden(), 'respect manual closing on reload');
    }
    await load(puzzleAfter(62, 12023));
    await enable();
    await tapCard(page, 'A♠');
    await score.waitFor();
    assert.equal((await saved()).game.phase, 'done');
    await page.keyboard.press('Escape');
    await page.locator('#undo').tap();
    assert.equal((await saved()).game.phase, 'play');
    await page.locator('#redo').tap();
    await score.waitFor();
  }

  async function checkLayout() {
    // Let ResizeObserver and requestAnimationFrame complete the toolbar layout on rotation.
    await page.clock.resume();
    const felt = page.locator('#felt');
    const layout = page.locator('#hand-layout input:checked');
    const settle = () => page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    async function settings(change) {
      await toolbarAction(page, 'open-options');
      await change();
      await page.keyboard.press('Escape');
      await settle();
    }
    const rows = () => page.locator('#hand .gc-hand-row').evaluateAll(list => list.map(row => row.childElementCount));
    async function checkSurface() {
      await settle();
      await checkWidth();
      const f = await felt.boundingBox();
      assert.ok(f.width >= 120 && Math.abs(f.width - f.height) <= 1, JSON.stringify(f));
      const limits = page.viewportSize();
      const portraits = await page.locator('#show-avatars').isChecked();
      assert.equal(await page.locator('#table').getAttribute('data-gc-seat-style'), portraits ? 'mini' : 'names');
      assert.equal(await page.locator('#places .player-avatar-button').count(), 0);
      for (const seat of positions) {
        const label = page.locator(`[data-gc-card-seat="${seat}"] .gc-player-seat__player`);
        const b = await label.boundingBox();
        assert.ok(b.width > 0 && b.height > 0 && b.x >= 0 && b.y >= 0 &&
          b.x + b.width <= limits.width && b.y + b.height <= limits.height, seat + ' ' + JSON.stringify(b));
        assert.ok(({ north: b.y + b.height <= f.y, south: b.y >= f.y + f.height,
          west: b.x < f.x, east: b.x + b.width > f.x + f.width })[seat], seat + JSON.stringify({b, f}));
        const avatar = await label.locator('.player-avatar-thumbnail').boundingBox();
        if (portraits) assert.ok(avatar?.width === 24 && avatar.height === 24, JSON.stringify(avatar));
        else assert.equal(avatar, null);
      }
      assert.ok(await page.locator('#places').evaluate(el => {
        const rects = selector => [...el.querySelectorAll(selector)].map(n => n.getBoundingClientRect());
        const cards = rects('#middle .gc-playing-card, #middle .puzzle-hint');
        return rects('.gc-player-seat__player, .gc-card-table__fan > *').every(b => cards.every(c =>
          b.bottom <= c.top || b.top >= c.bottom || b.right <= c.left || b.left >= c.right));
      }), 'a player covers a card');
      const lost = await hand.evaluateAll(list => list.filter(el => {
        const r = el.getBoundingClientRect();
        for (const y of [.23, .42, .6]) for (const x of [.15, .25, .4, .65]) {
          if (el.contains(document.elementFromPoint(r.x + x * r.width, r.y + y * r.height))) return false;
        }
        return true;
      }).map(el => el.dataset.card));
      assert.deepEqual(lost, [], 'inaccessible cards');
      assert.ok(await page.locator('#game-area').evaluate(el => el.scrollHeight <= el.clientHeight + 1));
      return f;
    }
    await load(beforeTrump());
    assert.equal(await layout.inputValue(), 'fan');
    const pace = page.locator('#play-pace');
    await settings(async () => {
      assert.equal(await page.locator('#options select').count(), 0);
      assert.equal(await pace.inputValue(), '1');
      await pace.press('End');
      assert.equal(await pace.inputValue(), '3');
      assert.equal(await pace.getAttribute('aria-valuetext'), translate('Szybkie', language));
      await pace.press('Home');
      assert.equal(await pace.getAttribute('aria-valuetext'), translate('Wolne', language));
    });
    await page.evaluate(() => localStorage.setItem('games-chest-kierki-player-names-v1',
      JSON.stringify(['Aleksandra Maria', 'Konstantynopolski', 'Maksymilian Adam', 'عبد الرحمن محمد'])));
    await page.reload();
    await settle();
    await page.locator('#contrast').tap();
    await toolbarAction(page, 'fullscreen');
    const portrait = await checkSurface();
    await page.setViewportSize({ width: 568, height: 300 });
    const landscape = await checkSurface();
    assert.equal(await hand.count(), 7);
    assert.ok((await picker.boundingBox()).y + (await picker.boundingBox()).height <= (await page.locator('#hand').boundingBox()).y + 1);
    await picker.locator('.gc-trump-picker__no-trump').tap();
    const dealt = (await saved()).game;
    assert.equal(await page.locator('#hand button:enabled').count(), 13);
    for (const mode of ['fan', 'rows']) {
      await settings(async () => {
        await page.locator('#hand-layout input[value="' + mode + '"]').check();
        assert.deepEqual(await rows(), mode === 'rows' ? [7, 6] : [13]);
        await page.locator('#lift-playable').check();
      });
      assert.deepEqual(await checkSurface(), landscape);
      assert.equal(await page.locator('#hand [aria-pressed=true]').count(), 13);
      await hand.first().focus();
      await page.keyboard.press('ArrowRight');
      assert.ok(await hand.nth(1).evaluate(el => el === document.activeElement));
      if (mode === 'rows') {
        await page.keyboard.press('ArrowDown');
        assert.ok(await hand.nth(8).evaluate(el => el === document.activeElement));
      }
      for (const index of [0, 6, 12]) {
        const card = Number(await hand.nth(index).getAttribute('data-card'));
        await tapCard(page, label(card));
        assert.deepEqual((await saved()).game.trick, [{ player: 0, card }]);
        await toolbarAction(page, 'undo');
        assert.deepEqual((await saved()).game, dealt);
      }
      await page.setViewportSize({ width, height });
      assert.deepEqual(await checkSurface(), portrait);
      if (mode === 'fan') {
        await page.setViewportSize({ width: 568, height: 300 });
        await settle();
      }
    }
    const west = page.locator('[data-gc-card-seat="west"]');
    await settings(async () => {
      await page.locator('#show-avatars').uncheck();
      const editors = page.locator('#seat-editors button');
      assert.equal(await editors.count(), 4);
      for (const editor of await editors.all()) {
        const b = await editor.boundingBox();
        assert.ok(b.width >= 44 && b.height >= 44);
      }
      await editors.nth(1).tap();
      await page.locator('#player-name-input').fill('Jan');
      await page.locator('#avatar-dialog [type=submit]').tap();
      await settle();
      assert.equal(await west.locator('.gc-player-name > :first-child').textContent(), 'Jan');
      assert.ok(await editors.nth(1).evaluate(b => b === document.activeElement));
      assert.equal(await page.locator('#lock-avatar-editing, #avatar-editing-lock, [id^="score-edit-player-"]').count(), 0);
      assert.equal(await editors.count(), 4);
    });
    await checkSurface();
    await page.reload();
    await settle();
    assert.equal(await page.locator('#show-avatars').isChecked(), false);
    assert.deepEqual(await rows(), [7, 6]);
    assert.deepEqual((await saved()).game, dealt);
    await settings(async () => {
      await page.locator('#auto-scorecard').check();
      const transfer = page.waitForEvent('download');
      await page.locator('#export-preferences').tap();
      const copy = JSON.parse(await readFile(await (await transfer).path(), 'utf8'));
      assert.equal(copy.configuration.options['hand-layout'], 'rows');
      assert.equal(copy.configuration.options['play-pace'], 'slow');
      assert.equal(copy.configuration.options['auto-scorecard'], true);
      assert.equal(Object.hasOwn(copy.configuration.options, 'show-scores'), false);
      assert.equal(copy.configuration.options['show-avatars'], false);
      assert.ok(!Object.hasOwn(copy.configuration.options, 'lock-avatar-editing'));
      const locked = structuredClone(copy);
      locked.configuration.options['lock-avatar-editing'] = true;
      const old = structuredClone(locked);
      delete old.configuration.options['show-avatars'];
      const previous = structuredClone(old);
      delete previous.configuration.options['training-contract'];
      delete previous.configuration.options['training-dealer'];
      delete previous.configuration.options['auto-scorecard'];
      previous.configuration.options['show-scores'] = true;
      const legacy = structuredClone(previous);
      delete legacy.configuration.options['hand-layout'];
      legacy.configuration.options['play-pace'] = 'fast';
      for (const [data, mode] of [[locked, 'rows'], [old, 'rows'], [previous, 'rows'], [legacy, 'fan'], [copy, 'rows']]) {
        await page.locator('#preferences-file').setInputFiles({
          name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))
        });
        await page.locator('#restore-progress').tap();
        await settle();
        assert.equal(await page.locator('#auto-scorecard').isChecked(), data === copy || data === locked || data === old);
        assert.equal(await page.locator('#show-avatars').isChecked(), false);
        assert.equal(await page.locator('#seat-editors button').count(), 4);
        assert.equal(await layout.inputValue(), mode);
        assert.equal(await pace.inputValue(), data === legacy ? '3' : '1');
        assert.equal(await page.locator('#hand').getAttribute('data-layout'), mode);
        assert.deepEqual((await saved()).game, dealt);
      }
    });
    await load(puzzleAfter(6));
    await toolbarAction(page, 'fullscreen');
    for (const visible of [true, false]) {
      await settings(() => page.locator('#show-avatars').setChecked(visible));
      await checkSurface();
      await checkColumns((await saved()).game);
    }
    await page.setViewportSize({ width: 568, height: 300 });
    await checkSurface();
    await checkColumns((await saved()).game);
    await checkInactiveTable();
    await page.setViewportSize({ width, height });
    await settle();
    await checkInactiveTable();
    await checkSurface();
  }

  async function checkLegacy() {
    const old = oldTraining().session;
    const match = oldMatch();
    await load(old, match);
    assert.deepEqual((await saved()).game, old.game);
    await checkSeats(old.game);
    await tapCard(page, '10♠');
    const resumed = await saved();
    assert.deepEqual(resumed.game.moves, [{ player: 0, card: 34 }]);
    assert.deepEqual(resumed.game.lastMoves, { 0: 34, 3: 33 });
    await page.reload();
    await page.clock.runFor(64);
    assert.deepEqual((await saved()).game, resumed.game);
    await checkSeats(resumed.game);
    await checkColumns(resumed.game);
    await page.locator('#undo').tap();
    assert.deepEqual((await saved()).game, old.game);
    await page.locator('#redo').tap();
    assert.deepEqual((await saved()).game, resumed.game);
    assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), gameKey), match);

    await load(match);
    assert.deepEqual((await saved()).match, match.match);
    assert.match(await page.locator('#round').textContent(), /1 \/ 8/);
    assert.equal(await hand.count(), 12);
    await tapCard(page, '2♠');
    await page.reload();
    await page.clock.runFor(64);
    const continued = await saved();
    assert.equal(continued.id, match.id);
    assert.deepEqual(continued.game.trick, [{ player: 0, card: 26 }]);
    assert.deepEqual(continued.game.tricks, match.game.tricks);
    assert.deepEqual(continued.game.points, [-5, 0, 0, 0]);
    assert.deepEqual(await faces(played), ['2♠']);
    assert.equal(await hand.count(), 11);
  }

  try {
    // Freeze computer turns across reloads, without replacing game logic.
    const now = new Date('2026-01-01T10:00:00Z');
    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 60000));
    for (const scenario of [checkTricks, checkTrump, checkPuzzle, checkLegacy, checkDealResults, checkLayout]) {
      await scenario();
      assert.deepEqual(errors, []);
      console.log(`Kierki · ${browserName} · ${language} · ${width} × ${height} · A+ · ${scenario.name} OK`);
    }
  } finally {
    await page.close();
  }
}

await runInBrowser(async (browser, origin) => {
  await check(browser, origin, 'pl', 393, 852);
  await check(browser, origin, 'ar', 320, 640);
});
