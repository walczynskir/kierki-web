import { test } from 'node:test';
import assert from 'node:assert/strict';
import { earnedThemes, previousThemeRewards, rewardProgress } from '../dist/theme-rewards.js';

import { languages, translate } from '../dist/locale.js';

test('reward and legacy score labels are translated in all supported languages', () => {
  for (const key of ['Wygrane', 'Ukończone partie', 'Ukończone główne warianty', 'W tym bez zapisanej punktacji']) {
    for (const language of languages.filter(code => code !== 'pl' && code !== 'en')) {
      assert.notEqual(translate(key, language), translate(key, 'en'), language + ' ' + key);
      assert.notEqual(translate(key, language), key, language + ' ' + key);
    }
  }
});

const result = (variant, outcome = 'completed-loss', extra) => ({ variant, outcome, difficulty: 'hard', points: 0, ...extra });

test('completing one or three games and winning have separate rewards', () => {
  const games = { abandoned: 'loss', first: result('robbers-with'), second: 'draw', third: 'completed-loss' };
  assert.deepEqual(earnedThemes({ first: games.first }, []), ['garden']);
  assert.deepEqual(earnedThemes(games, []), ['garden', 'beach']);
  assert.deepEqual(earnedThemes({ first: 'win' }, []), ['garden', 'tropics', 'orange-grove']);
  assert.deepEqual(earnedThemes({ draw: 'draw', pending: null, abandoned: 'loss' }, ['copper']), ['garden', 'copper']);
});

test('cycle parts count as full games, but completing all formats requires a standalone classic and a whole cycle', () => {
  const records = {
    'a:part:1': result('classic-without', 'win'), 'a:part:2': result('classic-without'),
    'a:part:3': result('classic-without'), 'a:part:4': result('classic-without'),
    a: result('cycle-without', 'draw', { cycleTotal: true }), robber: result('robbers-with')
  };
  const progress = rewardProgress(records);
  assert.equal(progress.completed, 5);
  assert.equal(progress.won, 1);
  assert.deepEqual([...progress.formats], ['cycle', 'robbers']);
  assert.ok(!earnedThemes(records, []).includes('night-sky'));
  assert.ok(!earnedThemes({ classic: result('classic-with'), robber: records.robber, 'a:part:1': records['a:part:1'] }, []).includes('copper'));
  assert.deepEqual(earnedThemes({ ...records, classic: result('classic-with') }, []),
    ['garden', 'beach', 'tropics', 'orange-grove', 'copper', 'night-sky']);
});

test('a legacy cycle counts as four completed games and previously unlocked themes remain available', () => {
  const records = { old: result('cycle-with') };
  assert.equal(rewardProgress(records).completed, 4);
  assert.deepEqual(previousThemeRewards(records), ['night-sky']);
  assert.deepEqual(earnedThemes(records, previousThemeRewards(records)), ['garden', 'beach', 'night-sky']);
});
