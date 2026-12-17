import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, legalCards, play, setTrump, suit } from '../dist/engine.js';
import { playPuzzle, puzzleCards } from '../dist/puzzle.js';
import { beforeFourthCard, beforeTrump, oldTraining, puzzleAfter, tricks } from '../scripts/table-scenarios.mjs';

for (const scenario of tricks) {
  const { cards, taker, points } = scenario;
  test('first trick won by ' + ['South', 'West', 'North', 'East'][taker], () => {
    const { game } = beforeFourthCard(scenario);
    assert.equal(game.turn, 0);
    assert.equal(game.hands[0].length, 13);
    assert.ok(play(game, cards[3]));
    assert.equal(game.phase, 'review');
    assert.deepEqual(game.trick, cards.map((card, i) => ({ player: (i + 1) % 4, card })));
    assert.deepEqual(game.tricks, [{ cards: game.trick, taker, points }]);
    assert.deepEqual(game.points, [0, 1, 2, 3].map(p => p === taker ? points : 0));
    assert.deepEqual(game.hands.map(h => h.length), [12, 12, 12, 12]);
    assert.ok(advance(game));
    assert.equal(game.phase, 'play');
    assert.equal(game.turn, taker);
    assert.deepEqual(game.trick, []);
    assert.equal(game.tricks[0].cards.length, 4);
  });
}

test('recovery deal preserves all cards when choosing a suit or no trump', () => {
  for (const trump of ['♦', '♥', '♠', null]) {
    const { game } = beforeTrump();
    const hands = structuredClone(game.hands);
    assert.equal(game.phase, 'trump');
    assert.deepEqual(legalCards(game), []);
    assert.deepEqual(hands[0].slice(0, 7).map(suit), ['♦', '♥', '♦', '♦', '♦', '♥', '♠']);
    assert.ok(hands[0].slice(7).some(card => suit(card) === '♣'));
    assert.ok(setTrump(game, trump));
    assert.equal(game.phase, 'play');
    assert.equal(game.trump, trump);
    assert.deepEqual(game.hands, hands);
    assert.deepEqual(legalCards(game), hands[0]);
    assert.equal(setTrump(game, '♥'), false);
  }
});

test('puzzle opens on eights and expands independently above and below', () => {
  const start = puzzleAfter(0).game;
  assert.deepEqual(puzzleCards(start), [19]);
  assert.equal(playPuzzle(start, 31), false);
  assert.equal(playPuzzle(start, null), false);
  assert.ok(playPuzzle(start, 19));
  assert.deepEqual(start.rows, { '♦': { low: 8, high: 8 } });
  for (const [card, low, high] of [[34, 7, 10], [30, 6, 9]]) {
    const { game } = puzzleAfter(6);
    assert.deepEqual(game.rows['♠'], { low: 7, high: 9 });
    assert.deepEqual(puzzleCards(game).sort((a, b) => a - b), [20, 30, 34]);
    assert.ok(playPuzzle(game, card));
    assert.deepEqual(game.rows['♠'], { low, high });
    assert.deepEqual(game.rows['♦'], { low: 7, high: 8 });
    assert.deepEqual(game.lastMove, { player: 0, card });
    assert.deepEqual(game.lastMoves, { 0: card, 1: 18, 2: 31, 3: 33 });
  }
});

test('pass preserves hands and rows, subsequent plays keep other last moves', () => {
  const { game } = puzzleAfter(22);
  const before = structuredClone(game);
  assert.deepEqual(puzzleCards(game), []);
  assert.ok(playPuzzle(game, null));
  assert.deepEqual(game.hands, before.hands);
  assert.deepEqual(game.rows, before.rows);
  assert.equal(game.turn, 1);
  assert.ok(playPuzzle(game, 35));
  assert.deepEqual(game.lastMoves, { 0: null, 1: 35, 2: 46, 3: 21 });
  assert.deepEqual(game.moves.slice(-2), [{ player: 0, card: null }, { player: 1, card: 35 }]);
});

test('finishing players are skipped, all 52 cards and scores survive the last move', () => {
  const { game } = puzzleAfter(54);
  assert.deepEqual(game.finishOrder, [3]);
  assert.deepEqual(game.points, [0, 0, 0, 10]);
  for (const [player, card] of [[0, 40], [1, 10], [2, 26], [1, 11], [2, 39], [1, 12]]) {
    assert.equal(game.turn, player);
    assert.ok(playPuzzle(game, card));
  }
  assert.equal(game.phase, 'done');
  assert.deepEqual(game.finishOrder, [3, 0, 2, 1]);
  assert.deepEqual(game.points, [5, -10, -5, 10]);
  assert.deepEqual(game.hands, [[], [], [], []]);
  assert.deepEqual(game.moves.map(m => m.card).filter(c => c !== null).sort((a, b) => a - b),
    Array.from({ length: 52 }, (_, i) => i));
  assert.equal(playPuzzle(game, null), false);
});

test('v1.10.8 save resumes without inventing missing history', () => {
  const { game } = oldTraining().session;
  assert.equal(game.moves, undefined);
  assert.equal(game.lastMoves, undefined);
  assert.deepEqual(game.lastMove, { player: 3, card: 33 });
  assert.ok(playPuzzle(game, 34));
  assert.deepEqual(game.lastMoves, { 0: 34, 3: 33 });
  assert.deepEqual(game.moves, [{ player: 0, card: 34 }]);
});
