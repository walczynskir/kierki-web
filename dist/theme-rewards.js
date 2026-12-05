import { completedMatchWeight, completionOutcome, validPointsRecord } from './points-statistics.js?v=variant-rewards-1';

export const themeRewards = {
  garden: { metric: 'completed', goal: 1 },
  beach: { metric: 'completed', goal: 3 },
  tropics: { metric: 'won', goal: 1 },
  'orange-grove': { metric: 'won', goal: 1 },
  copper: { metric: 'variants', goal: 3 },
  'night-sky': { metric: 'variants', goal: 3 }
};

const previousRequirements = {
  garden: 'classic-with', beach: 'classic-without', tropics: 'robbers-with',
  'orange-grove': 'robbers-without', 'night-sky': 'cycle-with', copper: 'cycle-without'
};

export function previousThemeRewards(records) {
  const variants = new Set(Object.values(records).filter(validPointsRecord).map(record => record.variant));
  return Object.keys(previousRequirements).filter(id => variants.has(previousRequirements[id]));
}

export function rewardProgress(records) {
  let completed = 0;
  let won = 0;
  const formats = new Set();
  for (const [id, record] of Object.entries(records)) {
    completed += completedMatchWeight(record);
    if (completionOutcome(record) === 'win') won = 1;
    // Cycle parts contribute to the total of completed games, but not to the standalone format.
    if (validPointsRecord(record) && !/:part:[1-4]$/.test(id)) formats.add(record.variant.split('-')[0]);
  }
  return { completed, won, variants: formats.size, formats };
}

export function earnedThemes(records, unlocked) {
  const progress = rewardProgress(records);
  return Object.keys(themeRewards).filter(id => unlocked.includes(id) ||
    progress[themeRewards[id].metric] >= themeRewards[id].goal);
}
