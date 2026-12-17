import assert from 'node:assert/strict';
import { rank, suit, suits } from '../dist/engine.js';
import { rankLabel, translate } from '../dist/locale.js';
import { browserName, runInBrowser } from './browser-site.mjs';
import { beforeFourthCard, beforeTrump, oldMatch, oldTraining, puzzleAfter, tricks } from './table-scenarios.mjs';

const gameKey = 'games-chest-kierki-game-v1';
const trainingKey = 'games-chest-kierki-training-v1';
const positions = ['south', 'west', 'north', 'east'];

async function faces(cards) {
  return cards.evaluateAll(nodes => nodes.map(node =>
    node.querySelector('.card-rank').textContent + node.querySelector('.card-suit').textContent));
}

// Tap an exposed part, even when the centre of a card lies under the next card.
async function tapCard(page, label) {
  await page.locator('#hand').evaluate(hand => hand.scrollIntoView({ block: 'center' }));
  const point = await page.locator('#hand button:enabled').evaluateAll((buttons, label) => {
    const button = buttons.find(b =>
      b.querySelector('.card-rank').textContent + b.querySelector('.card-suit').textContent === label);
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    for (let x = rect.left + 5; x < rect.right - 4; x += 3) {
      if (document.elementFromPoint(x, y)?.closest('button') === button) return { x, y };
    }
  }, label);
  assert.ok(point, 'unreachable card ' + label);
  await page.touchscreen.tap(point.x, point.y);
}

async function check(browser, origin, language, width, height) {
  const page = await browser.newPage({
    viewport: { width, height }, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce'
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  const label = card => rankLabel(rank(card), language) + suit(card);
  const hand = page.locator('#hand .card');
  const played = page.locator('#table .played');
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
        language, large: true, 'show-history': true, 'show-trick-history': true, 'play-pace': 'slow'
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
        assert.deepEqual(await faces(page.locator(`.played[data-position="${seat}"]`)), [label(card)]);
      }
      assert.equal(await page.locator('.played.winning-card').getAttribute('data-position'), positions[taker]);
      assert.equal(await page.locator('.seat.winner').getAttribute('data-position'), positions[taker]);
      assert.equal((await saved()).game.points[taker], points);
      await page.reload();
      await page.clock.runFor(64);
      assert.equal(await page.locator('.played.winning-card').getAttribute('data-position'), positions[taker]);
      await page.locator('#next-trick').tap();
      assert.equal(await played.count(), 0);
      assert.equal((await saved()).game.turn, taker);
      const seat = page.locator(`.seat[data-position="${positions[taker]}"]`);
      assert.equal(await seat.locator('.trick-stack b').textContent(), '1');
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
    assert.equal(await page.locator('#table .card:not(.table-hand .card)').count(), 0);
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
    assert.equal(await page.locator('#trump .trump-suit').textContent(), '♥');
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
      const seat = page.locator(`.puzzle-player[data-position="${position}"]`);
      const place = game.finishOrder.indexOf(player) + 1;
      const count = place ? translate('Miejsce {place}', language).replace('{place}', place)
        : String(game.hands[player].length);
      assert.equal(await seat.locator('.puzzle-player-count').textContent(), count);
      const show = game.phase !== 'done' && (player !== 0 ||
        (game.lastMove?.player === 0 && game.lastMove.card === null));
      const move = game.lastMove?.player === player ? game.lastMove.card : game.lastMoves?.[player];
      const expected = !show || move === undefined ? [] : [move === null ? translate('Pas', language) : label(move)];
      assert.deepEqual(await seat.locator('.puzzle-move-badge, .puzzle-pass-badge').allTextContents(), expected, position);
      assert.equal(await seat.locator('[aria-current=true]').count(), Number(game.phase === 'play' && game.turn === player));
    }
    const last = game.lastMove?.card;
    assert.deepEqual(await faces(page.locator('.puzzle-last-card')), last == null ? [] : [label(last)]);
    await checkWidth();
  }

  async function checkColumns(game) {
    const columns = page.locator('.puzzle-column');
    assert.equal(await columns.count(), 4);
    for (const [index, color] of suits.entries()) {
      const range = game.rows[color];
      const cards = columns.nth(index).locator('.puzzle-slot.filled');
      const expected = range ? Array.from({ length: range.high - range.low + 1 },
        (_, i) => label(index * 13 + range.high - 2 - i)) : [];
      assert.deepEqual(await faces(cards), expected);
    }
    // Probe actual stacking rather than assuming a particular z-index scheme.
    await page.locator('.puzzle-columns').evaluate(node => node.scrollIntoView({ block: 'center' }));
    const layout = await columns.evaluateAll(nodes => nodes.map(column => {
      const eight = column.querySelector('.origin');
      const cards = [...column.querySelectorAll('.filled')];
      const boxes = cards.map(card => card.getBoundingClientRect());
      const pivot = cards.indexOf(eight);
      const oneSided = cards.length > 1 && (pivot === 0 || pivot === cards.length - 1);
      const failures = [];
      const at = (box, y) => document.elementFromPoint(box.left + box.width / 2, y)?.closest('.filled');
      for (const [i, box] of boxes.entries()) {
        const card = cards[i];
        const rank = card.querySelector('.card-rank').textContent;
        const previous = boxes[i - 1];
        const nearOuterEight = oneSided && (i === pivot || i - 1 === pivot);
        if (previous && (box.top <= previous.top || (!nearOuterEight && box.top >= previous.bottom))) {
          failures.push(rank + ' overlap');
        }
        // Upward cards expose the lower index, downward cards the upper index.
        const outer = i === 0 || i === cards.length - 1;
        const top = at(box, box.top + 3) === card;
        const bottom = at(box, box.bottom - 3) === card;
        if ((i < pivot && !bottom) || (i > pivot && !top)) failures.push(rank + ' hidden index');
        if (i === pivot && at(box, box.top + box.height / 2) !== card) failures.push('hidden eight');
        if (outer && !(top && bottom) && (i !== pivot || cards.length === 1)) failures.push(rank + ' covered');
      }
      const box = eight.getBoundingClientRect();
      const coveredEight = oneSided && (at(box, box.top + 3) !== eight || at(box, box.bottom - 3) !== eight);
      return { top: box.top, failures, coveredEight };
    }));
    for (const [i, column] of layout.entries()) {
      assert.ok(Math.abs(column.top - layout[0].top) < 1, 'aligned eights');
      assert.deepEqual(column.failures, [], suits[i] + ' puzzle stack');
      // v1.29.7 covers part of an eight if only one side has been extended.
      if (process.argv.includes('--full-eights')) {
        assert.ok(!column.coveredEight, 'one-sided stack must leave 8' + suits[i] + ' fully visible');
      }
    }
  }

  async function checkPuzzle() {
    const start = puzzleAfter(0, 12023);
    await load(start);
    await checkSeats(start.game);
    await checkColumns(start.game);
    assert.equal(await page.locator('.puzzle-slot.origin:not(.filled)').count(), 4);
    await page.locator('#next-trick').tap();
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
    await page.keyboard.press('Escape');
    await page.clock.runFor(400);
    await checkSeats(end);
    await checkColumns(end);
    assert.equal(await page.locator('.puzzle-slot.filled').count(), 52);
    assert.equal(await hand.count(), 0);
    assert.equal(await page.locator('.opponent-hand').count(), 0);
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
    for (const scenario of [checkTricks, checkTrump, checkPuzzle, checkLegacy]) {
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
