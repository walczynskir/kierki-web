import assert from 'node:assert/strict';
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';
import { advance, legalCards, play } from '../dist/engine.js';
import { newMatch, nextMatchDeal } from '../dist/match.js';
import { playPuzzle, puzzleCards } from '../dist/puzzle.js';

const browserName = process.argv[2] ?? 'chromium';
const engines = { chromium, webkit };
assert.ok(Object.hasOwn(engines, browserName), 'Use chromium or webkit');
const site = fileURLToPath(new URL('../dist/', import.meta.url));
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer((request, response) => {
  const name = new URL(request.url, 'http://localhost').pathname;
  const file = join(site, name === '/' ? 'index.html' : name);
  if (!file.startsWith(site) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(response);
});

const gameKey = 'games-chest-kierki-game-v1';
const optionsKey = 'games-chest-kierki-options-v1';
let seed = 921;
const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
let { match, game } = newMatch(random);
while (game.phase !== 'done') {
  if (game.phase === 'review') advance(game);
  else play(game, legalCards(game)[0]);
}
({ match, game } = nextMatchDeal(match, game, random));
while (game.tricks.length < 7 || game.turn !== 0 || game.phase !== 'play') {
  if (game.phase === 'review') advance(game);
  else play(game, legalCards(game)[0]);
}
const session = { id: 'history-drawers', started: true, difficulty: 'easy', scorecardOpen: false, match, game };

async function toolbarAction(page, id) {
  const button = page.locator('#' + id);
  if (await button.isVisible()) return button.tap();
  const label = await button.getAttribute('aria-label');
  await page.locator('#gc-toolbar-more').tap();
  return page.getByRole('button', { name: label, exact: true }).tap();
}

async function swipe(page, control, distance) {
  const box = await control.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (browserName === 'chromium') {
    const input = await page.context().newCDPSession(page);
    try {
      await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      for (let step = 1; step <= 5; step++) {
        await input.send('Input.dispatchTouchEvent', {
          type: 'touchMove', touchPoints: [{ x, y: y + distance * step / 5 }]
        });
      }
      await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally {
      await input.detach();
    }
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + distance, { steps: 5 });
    await page.mouse.up();
  }
}

async function cardPoints(hand) {
  return hand.evaluate(element => {
    const shelf = document.querySelector('.gc-history-panel__triggers').getBoundingClientRect();
    return [...element.querySelectorAll('button:enabled')].map(card => {
      const box = card.getBoundingClientRect();
      const y = box.top + box.height / 2;
      for (const fraction of [.1, .2, .4, .75]) {
        const x = box.left + box.width * fraction;
        if (y < shelf.top && document.elementFromPoint(x, y)?.closest('button') === card) return { x, y };
      }
      return null;
    });
  });
}

async function checkScoreHeadings(page, language) {
  const matchTable = page.locator('#match-scores-table');
  const total = language === 'pl' ? 'Razem' : 'المجموع';
  const puzzle = language === 'pl' ? 'Układanka' : 'الثمانيات';
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 394, 900, 320]) {
    await page.setViewportSize({ width, height: 640 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const game = await matchTable.evaluate(table => {
      const row = table.tHead.rows[0];
      const style = getComputedStyle(row.cells[0]);
      const height = parseFloat(style.lineHeight) + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      return {
        headers: [...row.cells].map(cell => cell.innerText.trim()),
        singleLine: row.getBoundingClientRect().height <= height + 2,
        overflow: table.closest('[data-gc-history-scroll]').scrollWidth - table.closest('[data-gc-history-scroll]').clientWidth,
        size: parseFloat(style.fontSize),
        bodySize: parseFloat(getComputedStyle(table.tBodies[0].rows[0].cells[1]).fontSize)
      };
    });
    assert.ok(game.singleLine && game.overflow <= 1, JSON.stringify({ width, language, game }));
    assert.equal(game.headers.length, 5);
    assert.equal(game.headers.at(-1), total);
    assert.equal(game.size, game.bodySize);
    const heading = matchTable.getByRole('columnheader', { name: puzzle, exact: true });
    assert.equal(await heading.getAttribute('title'), puzzle);
    assert.equal(game.headers[3] === puzzle, width === 900);
    if (language === 'pl' && width <= 394) assert.deepEqual(game.headers.slice(1, 4), ['Rozb.', 'Odgr.', 'Ukł.']);
  }
}

async function check(browser, origin, language) {
  const context = await browser.newContext({
    viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, serviceWorkers: 'block'
  });
  const errors = [];
  try {
    await context.addInitScript(({ session, gameKey, optionsKey, language }) => {
      Object.defineProperty(navigator, 'standalone', { value: true });
      if (localStorage.getItem(gameKey)) return;
      localStorage.setItem(gameKey, JSON.stringify(session));
      localStorage.setItem(optionsKey, JSON.stringify({ language, large: true, 'show-trick-history': true, theme: 'energy' }));
      localStorage.setItem('games-chest-kierki-hide-welcome', 'true');
    }, { session, gameKey, optionsKey, language });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin);
    const welcome = page.locator('dialog[open]');
    if (await welcome.isVisible()) await page.keyboard.press('Escape');
    assert.equal(await page.locator('html').getAttribute('dir'), language === 'ar' ? 'rtl' : 'ltr');
    assert.ok(await page.locator('#large').isChecked());

    const score = page.locator('#scorecard');
    const scoreButton = page.locator('#scorecard-title');
    const history = page.locator('#trick-history');
    const historyButton = page.locator('#trick-history-title');
    const hand = page.locator('#hand');
    const table = page.locator('#table');
    const shelf = page.locator('.gc-history-panel__triggers');
    const scroll = history.locator('[data-gc-history-scroll]');
    const oldDeal = history.locator('details[data-deal="0/1"]');
    const anchor = history.locator('[data-gc-history-anchor="0/1/trick/6"]');
    const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), gameKey);
    const viewport = () => page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]);
    const positionHistory = async () => {
      await anchor.evaluate(row => {
        const area = row.closest('[data-gc-history-scroll]');
        area.scrollTop += row.getBoundingClientRect().top - area.getBoundingClientRect().top + 8;
      });
      return anchor.evaluate(row => row.getBoundingClientRect().top - row.closest('[data-gc-history-scroll]').getBoundingClientRect().top);
    };
    const waitForOffset = offset => page.waitForFunction(expected => {
      // The old scroll offset can still match before the newly wrapped bar is measured.
      const bar = document.querySelector('.gc-history-panel__triggers').getBoundingClientRect();
      const reserved = parseFloat(document.body.style.getPropertyValue('--gc-history-bar-size'));
      if (reserved !== bar.height) return false;
      const row = document.querySelector('[data-gc-history-anchor="0/1/trick/6"]');
      const area = row.closest('[data-gc-history-scroll]');
      return Math.abs(row.getBoundingClientRect().top - area.getBoundingClientRect().top - expected) <= 2;
    }, offset);
    const checkClosedHand = async size => {
      assert.deepEqual(await viewport(), [size, size]);
      const points = await cardPoints(hand);
      assert.ok(points.length && points.every(Boolean), 'every legal card can be touched above the closed shelf');
    };

    await shelf.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await checkClosedHand(320);
    const icons = await page.locator('#game-history [data-gc-history-trigger]').evaluateAll(buttons =>
      buttons.map(button => {
        const icon = getComputedStyle(button, '::before');
        return [button.dataset.gcHistoryTrigger, icon.backgroundImage, parseFloat(icon.width), button.scrollWidth - button.clientWidth];
      }));
    assert.deepEqual(icons.map(([type]) => type), ['score', 'history']);
    assert.notEqual(icons[0][1], icons[1][1]);
    assert.ok(icons.every(([, image, width, overflow]) => image !== 'none' && width > 0 && overflow <= 1));
    assert.equal(await page.locator('#game-history .gc-history-panel__header > :not([data-gc-history-close])').count(), 0);
    const first = await scoreButton.boundingBox();
    const second = await historyButton.boundingBox();
    assert.ok(Math.abs(first.width - second.width) <= 1 && first.height >= 44 && second.height >= 44);
    const board = await page.locator('.game[data-gc-page-part="board"]').boundingBox();
    assert.ok(Math.abs((await shelf.boundingBox()).width - board.width) <= 1);

    await swipe(page, scoreButton, -20);
    await score.waitFor({ state: 'hidden' });
    assert.equal((await saved()).scorecardOpen, false, 'a preview does not save an open score drawer');
    await swipe(page, scoreButton, -76);
    await score.waitFor();
    assert.equal((await saved()).scorecardOpen, true);
    const opened = await score.boundingBox();
    const bar = await shelf.boundingBox();
    assert.ok(Math.abs(opened.y + opened.height - bar.y) <= 1 && Math.abs(opened.width - bar.width) <= 1);
    assert.ok(opened.height <= page.viewportSize().height * .82 + 1);
    await checkScoreHeadings(page, language);
    const dealScores = page.locator('#deal-score-history');
    await dealScores.locator('summary').tap();
    assert.ok(await dealScores.evaluate(panel => panel.open));
    await page.locator('#deal-scores-table tbody tr').first().waitFor();
    const player = page.locator('#scores .score-history-button[data-player="0"]');
    await player.tap();
    assert.equal(await player.getAttribute('aria-expanded'), 'true');
    const highlighted = page.locator('#deal-scores-table [data-scorecard-highlight]');
    assert.ok(await highlighted.count() >= 2);
    const playerHeading = page.locator('#deal-scores-table thead [data-scorecard-highlight]');
    assert.equal(await playerHeading.getAttribute('aria-label'), await player.getAttribute('title'));
    assert.equal(await playerHeading.evaluate(node => getComputedStyle(node).whiteSpace), 'nowrap');

    await historyButton.tap();
    await score.waitFor({ state: 'hidden' });
    await oldDeal.locator('summary').tap();
    const offset = await positionHistory();
    assert.ok(Math.abs(offset + 8) <= 2);
    await toolbarAction(page, 'fullscreen');
    await page.waitForFunction(() => document.body.hasAttribute('data-gc-page-fullscreen'));
    await waitForOffset(offset);
    const portraitShelf = await shelf.boundingBox();
    assert.ok(Math.abs(portraitShelf.y + portraitShelf.height - 640) <= 1);
    await page.setViewportSize({ width: 568, height: 310 });
    await waitForOffset(offset);
    assert.ok(await oldDeal.evaluate(deal => deal.open));
    const landscapeShelf = await shelf.boundingBox();
    assert.ok(Math.abs(landscapeShelf.y + landscapeShelf.height - 310) <= 1);
    const landscapeHistory = await history.boundingBox();
    assert.ok(landscapeHistory.width < landscapeShelf.width);
    assert.ok(Math.abs(landscapeHistory.y + landscapeHistory.height - landscapeShelf.y) <= 1);
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    assert.ok(await scroll.evaluate(area => area.scrollHeight > area.clientHeight));
    const landscapeTable = await table.boundingBox();
    await scroll.focus();
    await page.keyboard.press('Escape');
    await history.waitFor({ state: 'hidden' });
    assert.ok(await historyButton.evaluate(button => button === document.activeElement));
    await checkClosedHand(568);
    assert.deepEqual(await table.boundingBox(), landscapeTable);
    await historyButton.tap();
    await waitForOffset(offset);
    await page.setViewportSize({ width: 320, height: 640 });
    await waitForOffset(offset);
    await history.locator('[data-gc-history-close]').tap();
    await checkClosedHand(320);
    await scoreButton.tap();
    assert.ok(await dealScores.evaluate(panel => panel.open));
    assert.ok(await highlighted.count() >= 2);
    await page.reload();
    await score.waitFor();
    assert.equal((await saved()).id, session.id);
    await score.locator('[data-gc-history-close]').tap();

    await toolbarAction(page, 'open-options');
    await page.locator('#show-trick-history').uncheck();
    await page.keyboard.press('Escape');
    assert.ok(await historyButton.isHidden());
    assert.ok(Math.abs((await scoreButton.boundingBox()).width - (await shelf.boundingBox()).width) <= 1);
    await shelf.evaluate(element => element.scrollIntoView({ block: 'center' }));
    const [point] = await cardPoints(hand);
    assert.ok(point);
    await page.touchscreen.tap(point.x, point.y);
    await page.waitForFunction(({ key, cards }) => JSON.parse(localStorage.getItem(key)).game.hands[0].length === cards - 1,
      { key: gameKey, cards: game.hands[0].length });
    const puzzle = newMatch(random, true, 'puzzle', 'robbers', 3);
    while (!puzzle.game.moves?.length || puzzle.game.turn !== 0 || !puzzleCards(puzzle.game).length) {
      assert.equal(puzzle.game.phase, 'play');
      playPuzzle(puzzle.game, puzzleCards(puzzle.game)[0] ?? null);
    }
    await page.evaluate(({ session, training }) => {
      localStorage.setItem('games-chest-kierki-training-v1', JSON.stringify({ active: true, session: { ...session, ...training } }));
    }, { session, training: puzzle });
    await page.reload();
    await toolbarAction(page, 'open-options');
    await page.locator('#show-trick-history').check();
    await page.keyboard.press('Escape');
    await toolbarAction(page, 'fullscreen');
    await page.waitForFunction(() => document.body.hasAttribute('data-gc-page-fullscreen'));
    await checkClosedHand(320);
    await page.setViewportSize({ width: 568, height: 310 });
    await checkClosedHand(568);
    await historyButton.tap();
    assert.ok(await history.locator('.history-puzzle-moves [data-gc-history-anchor]').count());
    await history.locator('[data-gc-history-close]').tap();
    assert.deepEqual(errors, []);
    console.log(`Kierki · ${browserName} · ${language} · 320 × 640 / 568 × 310 · A+ · karty, gesty, wyróżnienie i obrót OK`);
  } finally {
    await context.close();
  }
}

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
  const channel = browserName === 'chromium' ? process.env.GC_BROWSER_CHANNEL : undefined;
  const browser = await engines[browserName].launch({ channel });
  try {
    for (const language of ['pl', 'ar']) {
      await check(browser, `http://127.0.0.1:${server.address().port}`, language);
    }
  } finally {
    await browser.close();
  }
} finally {
  server.close();
}
