import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advance, computerView, deal, play, rank, suit } from '../dist/engine.js';
import { decideComputerCard } from '../dist/deciders.js';
import { decideHardCard, hiddenHandsSampler } from '../dist/hard-decider.js';

const labels = Array.from({ length: 52 }, (_, card) =>
  (['W', 'D', 'K', 'A'][rank(card) - 11] ?? rank(card)) + suit(card));
const card = name => labels.indexOf(name);

// Recorded deal, clockwise from each leader. Seat 1 is Zach.
// The recorded order of play reconstructs the hands, not their shuffled order.
const leads = [0, 0, 1, 2, 2, 2, 1, 2, 1, 1, 1, 1, 1];
const tricks = [
  'D♦ 6♦ 10♦ 3♦', '7♣ K♣ 9♣ 6♣', '7♠ A♠ 10♠ W♠', 'W♦ 9♦ 9♠ 5♦',
  '6♠ 4♠ 5♠ 2♠', '3♣ K♦ 5♣ 10♣', 'D♠ K♠ 8♦ 3♠', '2♣ K♥ 4♣ W♣',
  'A♦ 4♦ 7♦ 8♥', 'D♣ 8♣ D♥ 7♥', '8♠ 9♥ W♥ 5♥', '6♥ 2♦ 4♥ 3♥',
  'A♥ A♣ 10♥ 2♥'
].map(line => line.split(' ').map(card));

function replay(moves) {
  const game = deal('robber', 0);
  game.hands = [0, 1, 2, 3].map(seat =>
    tricks.map((trick, i) => trick[(seat + 4 - leads[i]) % 4]));
  for (const move of tricks.flat().slice(0, moves)) {
    assert(play(game, move));
    if (game.phase === 'review') assert(advance(game));
  }
  return game;
}

test('recorded Robber deal is legal and reproduces all penalties', () => {
  assert.equal(new Set(tricks.flat()).size, 52);
  assert.deepEqual(replay(52).points, [-7, -101, -22, 0]);
});

test('hard can take the fourth trick cheaply instead of keeping a lone ace', () => {
  const view = computerView(replay(15));
  assert.equal(view.turn, 1);
  const original = structuredClone(view);
  assert.equal(decideHardCard(view), card('A♦'));
  assert.deepEqual(view, original);
  view.hand.reverse();
  view.legal.reverse();
  assert.equal(decideHardCard(view), card('A♦'));
});

test('hard preserves a certain exit for the sixth trick in the recorded fifth-trick position', () => {
  const game = replay(19);
  assert.equal(game.turn, 1);
  const take = decideHardCard(computerView(game));
  assert.equal(take, card('8♠'));
  assert(play(game, take));
  assert.equal(game.tricks.at(-1).points, -2);
  assert(advance(game));
  const lead = decideHardCard(computerView(game));
  assert.equal(lead, card('2♠'));
  assert(play(game, lead));
  for (const move of ['K♠', 'K♥', '3♠']) assert(play(game, card(move)));
  assert.equal(game.tricks.at(-1).taker, 2);
});

test('hard takes the twelfth trick with the jack and leaves the four for the last trick', () => {
  let seed = 63;
  const game = deal('robber', 0, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  for (let i = 0; i < 47; i++) {
    assert(play(game, decideComputerCard(computerView(game))));
    if (game.phase === 'review') assert(advance(game));
  }
  assert.deepEqual(game.hands[0], [card('4♥'), card('W♥')]);
  const view = computerView(game);
  const sample = hiddenHandsSampler(view);
  for (const r of [.1, .5, .9]) {
    // West led hearts and can have only the remaining ten of hearts.
    assert.deepEqual(sample(() => r)[1], [card('10♥')]);
  }
  assert.equal(decideHardCard(view), card('W♥'));
  assert(play(game, card('W♥')));
  assert(advance(game));
  for (const move of ['4♥', '10♥', '6♠', '3♣']) assert(play(game, card(move)));
  assert.equal(game.tricks.at(-1).taker, 1);
});
