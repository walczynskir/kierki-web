import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { advance, computerView, deal, play } from '../dist/engine.js';
import { decideComputerCard } from '../dist/deciders.js';
import { decideHardCard } from '../dist/hard-decider.js';

const [command, ...args] = process.argv.slice(2);
if (command === 'compare') {
  const read = path => readFileSync(path, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  const [before, after] = args.map(read);
  assert(before.length && before.length === after.length);
  const average = a => a.reduce((s, x) => s + x, 0) / a.length;
  const summary = rows => {
    const times = rows.flatMap(r => r.ms).sort((a, b) => a - b);
    return {
      penalty: average(rows.map(r => r.penalty)),
      sixth: rows.filter(r => r.sixth).length, last: rows.filter(r => r.last).length,
      atLeast80: rows.filter(r => r.penalty >= 80).length,
      p95Ms: times[Math.floor(times.length * .95)], maxMs: times.at(-1)
    };
  };
  const deltas = before.map((r, i) => {
    assert.equal(r.id, after[i].id);
    return r.penalty - after[i].penalty;
  });
  // Seats on one deal are correlated. Estimate uncertainty across deals.
  const groups = new Map();
  before.forEach(({ id }, i) => {
    const seed = id.split('/')[0];
    groups.set(seed, (groups.get(seed) ?? 0) + deltas[i] / 4);
  });
  const deals = groups.size;
  assert(deals > 1 && deals * 4 === before.length && new Set(before.map(r => r.id)).size === before.length);
  const gain = average(deltas);
  const margin = 1.96 * Math.sqrt([...groups.values()].reduce((s, x) => s + (x - gain) ** 2, 0) / (deals * (deals - 1)));
  console.log({ deals, pairs: before.length, before: summary(before), after: summary(after),
    better: deltas.filter(d => d > 0).length, tied: deltas.filter(d => !d).length,
    worse: deltas.filter(d => d < 0).length, gain, interval95: [gain - margin, gain + margin] });
} else {
  assert(['run', 'duel'].includes(command), 'run or duel <first seed> <deals> [baseline dist] or compare <before> <after>');
  const [first, count, baseline] = args;
  if (command === 'duel') assert(baseline);
  const strategy = baseline
    ? (await import(pathToFileURL(resolve(baseline, 'hard-decider.js')))).decideHardCard
    : decideHardCard;
  assert(Number.isSafeInteger(+first) && Number.isSafeInteger(+count) && +count > 0);
  for (let seed = +first; seed < +first + +count; seed++) {
    let state = seed;
    const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const initial = deal('robber', seed % 4, random);
    if (command === 'duel') {
      // Swap versions on the same deal. Seats play individually without sharing hands.
      const totals = [0, 0];
      for (const parity of [0, 1]) {
        const game = structuredClone(initial);
        while (game.phase !== 'done') {
          const choose = game.turn % 2 === parity ? decideHardCard : strategy;
          assert(play(game, choose(computerView(game))));
          if (game.phase === 'review') assert(advance(game));
        }
        assert.equal(game.points.reduce((a, b) => a + b), -130);
        game.points.forEach((score, i) => { totals[(i + parity) % 2] -= score; });
      }
      console.log(JSON.stringify({ seed, current: totals[0] / 4, baseline: totals[1] / 4 }));
      continue;
    }
    for (let seat = 0; seat < 4; seat++) {
      const game = structuredClone(initial);
      const ms = [];
      while (game.phase !== 'done') {
        const view = computerView(game);
        const tested = game.turn === seat;
        const start = performance.now();
        const card = tested ? strategy(view) : decideComputerCard(view);
        if (tested) ms.push(performance.now() - start);
        assert(play(game, card));
        if (game.phase === 'review') assert(advance(game));
      }
      assert.equal(game.points.reduce((a, b) => a + b), -130);
      assert.equal(ms.length, 13);
      console.log(JSON.stringify({ id: seed + '/' + seat, penalty: -game.points[seat],
        sixth: game.tricks[5].taker === seat, last: game.tricks[12].taker === seat, ms }));
    }
  }
}
