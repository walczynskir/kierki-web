import { withPlayerTurnIndicator } from './vendor/games-chest-ui/player-avatar.js';
import { mountSettingsDialog } from './vendor/games-chest-ui/shared-settings.js?v=0.58.2';
import { mountScorecard } from './vendor/games-chest-ui/scorecard.js?v=0.79.0';
import { mountHistoryPanel } from './vendor/games-chest-ui/history-panel.js?v=0.78.2';
import { createTrumpPicker } from './vendor/games-chest-ui/trump-picker.js?v=0.39.0';
import { avatarEditingText, createAvatarEditor } from './vendor/games-chest-ui/shared-player-editor.js';
import { pointsRecord, completionOutcome, validPointsRecord, summarizePoints, completedMatchWeight, cyclePartRecords } from './points-statistics.js?v=variant-rewards-1';
import { earnedThemes, previousThemeRewards, rewardProgress, themeRewards } from './theme-rewards.js?v=1.20.0';
import { suits, suit, rank, setTrump, legalCards, play, advance, computerTrump, computerView, computerCard, dealFinished } from './engine.js?v=training-contracts-2';
import { decideComputerCard } from './deciders.js?v=no-queens-last-seat-1';
import { decideHardCard, decideHardPuzzleCard, decideHardTrump } from './hard-decider.js?v=no-tricks-samples-1';
import { newMatch, nextTrainingDealer, nextSeat, legacyMatch, matchLength, matchScores, nextMatchDeal, cycleLength, cycleTotals, nextCycleMatch } from './match.js?v=training-dealer-1';
import { computerPuzzleCard, playPuzzle, puzzleCards } from './puzzle.js?v=puzzle-history-1';

import { direction, gameName, languages, rankLabel, translate } from './locale.js?v=1.29.7';

const seatNames = ['Ty', 'Zachód', 'Północ', 'Wschód'];
const seatPositions = ['south', 'west', 'north', 'east'];
const suitNames = { '♣': 'Trefle', '♦': 'Kara', '♠': 'Piki', '♥': 'Kiery' };
const figureNames = { 11: 'Walet', 12: 'Dama', 13: 'Król', 14: 'As' };
const courtRanks = { 11: 'jack', 12: 'queen', 13: 'king' };
const courtSuits = { '♣': 'clubs', '♦': 'diamonds', '♠': 'spades', '♥': 'hearts' };
const $ = id => document.getElementById(id);
const tableFelt = $('table').querySelector('.table-felt');
const historyPanel = mountHistoryPanel($('game-history'), {
  layout: document.body,
  onCommit(id) {
    scorecardOpen = id === 'scorecard';
    saveGame();
  }
});
const historyDeals = new WeakMap();
let match, game;
let timer;
let introduction;
const past = [];
const future = [];
const optionsKey = 'games-chest-kierki-options-v1';
const optionIds = ['show-scores', 'show-history', 'show-trick-history', 'lift-playable', 'auto-puzzle-pass', 'lock-avatar-editing', 'large'];
const optionInput = key => $(key === 'show-history' ? 'undo-redo' : key);
const includesPuzzle = (variant = preferredVariant) => !variant.endsWith('without');
const selectedFormat = (variant = preferredVariant) => ['classic', 'cycle'].find(format => variant.startsWith(format + '-')) ?? 'robbers';
const formatOption = preferences => (['classic', 'cycle'].includes(preferences?.['match-format']) ? preferences['match-format'] + '-' : '')
  + (preferences?.['include-puzzle'] === false ? 'without' : 'with');
const difficulties = ['easy', 'medium', 'hard'];
const playPaces = {
  fast: { move: 280, pass: 1100 },
  normal: { move: 700, pass: 1700 },
  slow: { move: 1200, pass: 2400 }
};
const playPace = () => playPaces[$('play-pace').value];
let activeDifficulty = 'medium';
const gameKey = 'games-chest-kierki-game-v1';
const playerNamesKey = 'games-chest-kierki-player-names-v1';
const maxPlayerNameLength = 16;
const limitPlayerName = value => Array.from(typeof value === 'string' ? value.trim() : '').slice(0, maxPlayerNameLength).join('');
const storedNames = read(playerNamesKey);
const customNames = seatNames.map((_, player) => limitPlayerName(storedNames?.[player]));
const playerName = player => customNames[player] || t(seatNames[player]);
let scoreHistoryPlayer = null;
const trainingKey = 'games-chest-kierki-training-v1';
const progressKey = 'games-chest-kierki-progress-v1';
const profileKey = 'games-chest-kierki-profile-v1';
const themes = {
  sage: 'Klasyczny', porcelain: 'Porcelana', ink: 'Atrament i papier', herbal: 'Szałwia',
  studio: 'Pracownia', aurora: 'Zorza', forma: 'Forma', energy: 'Energia', tangerine: 'Mandarynka',
  ukraine: 'Ukraina', navy: 'Granat',
  garden: 'Ogród', tropics: 'Tropiki', beach: 'Plaża',
  'orange-grove': 'Pomarańcze', copper: 'Miedź i patyna', 'night-sky': 'Nocne niebo'
};
const featuredThemes = ['sage', 'porcelain', 'ink', 'ukraine'];
const paletteOf = id => ({
  sage: 'classic', herbal: 'sage', garden: 'sage', navy: 'night-sky', 'orange-grove': 'tangerine'
})[id] ?? id;
const paletteId = id => ({ sage: 'classic', herbal: 'sage', 'night-sky': 'starry-sky' })[id] ?? id;
const themeName = id => GamesChestThemeGallery.catalogue.name(paletteId(id), $('language').value);
let gameId = newId();
let started = false;
let scorecardOpen;
let results = {};
let unlockedThemes = [];
let optionsSaved = true;
let contrast = false;
let gameSaved = true;
const t = (key, value) => {
  const label = translate(key, $('language').value);
  return value === undefined ? label : label.replace(/\{(?:player|count|place)\}/, () => value);
};

const avatarEditor = createAvatarEditor({
  storageKey: 'games-chest-kierki-avatars-v1', buttonPrefix: 'kierki-avatar-',
  playerName, language: () => $('language').value, translate,
  getName: player => customNames[player], defaultName: player => t(seatNames[player]),
  maxNameLength: maxPlayerNameLength, onSave: render,
  editing: {
    isLocked: () => $('lock-avatar-editing').checked,
    save(player, { name, locked }) {
      const names = customNames.slice();
      names[player] = limitPlayerName(name);
      const nameChanged = names[player] !== customNames[player];
      if (nameChanged && !write(playerNamesKey, names)) return false;
      if (locked !== $('lock-avatar-editing').checked &&
          !persistProfile({ ...currentPreferences(), 'lock-avatar-editing': locked }, mergeProgress())) {
        if (nameChanged) write(playerNamesKey, customNames);
        return false;
      }
      $('lock-avatar-editing').checked = locked;
      customNames[player] = names[player];
      return true;
    },
    focusWhenLocked: '#open-options:not([data-gc-folded]), #gc-toolbar-more'
  }
});

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2);
}

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

const settingsButton = $('open-options');
const settingsDialog = $('options');
const settings = mountSettingsDialog(settingsDialog, {
  sharedWindow: true,
  opener: settingsButton,
  onOpen: () => settings.showSaveResult(optionsSaved, { scroll: false }),
  restoreFocus: () => GamesChestToolbar.focus(settingsButton),
  undoRedo: {
    read: () => optionInput('show-history').checked,
    write: saveOptions,
    description: language => translate('Cofnij ostatnie zagranie', language)
  },
  backupScope: language => translate('Zakres kopii Kierek', language)
});
const backupControls = settings.backup;

const profile = read(profileKey);
const options = profile?.preferences ?? read(optionsKey);
for (const id of optionIds) optionInput(id).checked = options?.[id] === true;
let preferredVariant = formatOption(options);
$('language').value = languages.includes(options?.language) ? options.language : 'pl';
$('difficulty').value = difficulties.includes(options?.difficulty) ? options.difficulty : 'medium';
$('play-pace').value = Object.hasOwn(playPaces, options?.['play-pace']) ? options['play-pace'] : 'normal';
contrast = options?.contrast === true;
let theme = Object.hasOwn(themes, options?.theme) ? options.theme : 'sage';
results = profile?.progress?.results ?? read(progressKey) ?? {};
unlockedThemes = profile?.progress?.unlockedThemes ?? [];
const savedGame = read(gameKey);
const savedTraining = read(trainingKey);
const restoredTraining = savedTraining?.active ? savedTraining.session : !savedTraining && savedGame?.match?.single ? savedGame : null;
if (validSession(restoredTraining)) {
  loadSession(restoredTraining);
} else if (validSession(savedGame) && !savedGame.match?.single) {
  loadSession(savedGame);
} else {
  ({ match, game } = newMatch(Math.random, includesPuzzle(), null, selectedFormat()));
  activeDifficulty = $('difficulty').value;
}

function validSession(session) {
  return session?.game?.hands?.length === 4 && typeof session.id === 'string';
}

function gameRecord() {
  return { game, match, started, id: gameId, difficulty: activeDifficulty, past, future, scorecardOpen };
}

function loadSession(session) {
  scoreHistoryPlayer = null;
  $('deal-score-history').open = false;
  ({ game, started } = session);
  scorecardOpen = typeof session.scorecardOpen === 'boolean' ? session.scorecardOpen : undefined;
  historyPanel.reset();
  $('trick-history-list').replaceChildren();
  match = session.match ?? legacyMatch(game, session.robberPoints);
  applySavedScorecard();
  gameId = session.id;
  activeDifficulty = difficulties.includes(session.difficulty) ? session.difficulty : 'medium';
  past.splice(0, past.length, ...(session.past ?? []));
  future.splice(0, future.length, ...(session.future ?? []));
}

function saveGame() {
  gameSaved = match.single
    ? saveTraining(gameRecord())
    : write(gameKey, gameRecord());
}

function saveTraining(session) {
  return write(trainingKey, { active: true, lastDealer: session.match.dealer, session });
}

function lastTrainingDealer() {
  const saved = read(trainingKey);
  const dealer = saved?.lastDealer ?? saved?.session?.match?.dealer;
  return Number.isInteger(dealer) && dealer >= 0 && dealer < seatNames.length ? dealer : undefined;
}

function freshSession(single = null, variant = preferredVariant, dealer) {
  const openingDealer = single ? dealer ?? nextTrainingDealer(lastTrainingDealer()) : undefined;
  return { ...newMatch(Math.random, includesPuzzle(variant), single, selectedFormat(variant), openingDealer), started: false, id: newId(),
    difficulty: $('difficulty').value, past: [], future: [] };
}

function currentPreferences() {
  const settings = Object.fromEntries(optionIds.map(id => [id, optionInput(id).checked]));
  return { ...settings, contrast, theme, language: $('language').value,
    difficulty: $('difficulty').value, 'include-puzzle': includesPuzzle(), 'match-format': selectedFormat(), 'play-pace': $('play-pace').value };
}

function isCompleted(record) {
  const outcome = completionOutcome(record);
  // Old loss records also include abandoned matches.
  return outcome === 'win' || outcome === 'draw' || outcome === 'completed-loss';
}

function completedCount(records) {
  return Object.values(records).reduce((total, record) => total + completedMatchWeight(record), 0);
}

function migrateThemes() {
  const key = 'games-chest-kierki-variant-rewards-v1';
  if (read(key)) return;
  if (profile || options || savedGame || savedTraining || Object.keys(results).length) {
    const oldTotal = Object.values(results).filter(isCompleted).length;
    const legacy = ['garden', 'tropics', 'beach'];
    for (const [id, goal] of Object.entries({ 'orange-grove': 3, copper: 5, 'night-sky': 10 })) {
      if (oldTotal >= goal) legacy.push(id);
    }
    const unlocked = earnedThemes(results, [...unlockedThemes, ...legacy, ...previousThemeRewards(results)]);
    if (!persistProfile(currentPreferences(), { results, unlockedThemes: unlocked })) return;
  }
  write(key, true);
}

function migrateAchievementRewards() {
  const key = 'games-chest-kierki-achievement-rewards-v2';
  if (read(key)) return;
  const progress = mergeProgress({ results: {}, unlockedThemes: previousThemeRewards(results) });
  if (persistProfile(currentPreferences(), progress)) write(key, true);
}

function mergeProgress(incoming = { results: {}, unlockedThemes: [] }) {
  const disk = read(profileKey)?.progress;
  const records = { ...incoming.results, ...results, ...disk?.results };
  for (const ledger of [incoming.results, results, disk?.results ?? {}]) {
    for (const [id, entry] of Object.entries(ledger)) {
      if (validPointsRecord(entry) && !validPointsRecord(records[id])) records[id] = entry;
    }
  }
  return { results: records, unlockedThemes: earnedThemes(records, [...unlockedThemes, ...(disk?.unlockedThemes ?? []), ...incoming.unlockedThemes]) };
}

function persistProfile(preferences, progress) {
  if (!write(profileKey, { preferences, progress })) return false;
  results = progress.results;
  unlockedThemes = progress.unlockedThemes;
  return true;
}

function recordCompleted(resultsToAdd) {
  const progress = mergeProgress();
  let changed = false;
  for (const [id, entry] of resultsToAdd) {
    if (isCompleted(progress.results[id])) continue;
    progress.results[id] = entry;
    changed = true;
  }
  progress.unlockedThemes = earnedThemes(progress.results, progress.unlockedThemes);
  if (changed) persistProfile(read(profileKey)?.preferences ?? currentPreferences(), progress);
  else ({ results, unlockedThemes } = progress);
}

const paintProgressOverview = GamesChestProgressOverview.mount({
  trigger: $('my-progress'), dialog: $('progress-dialog'),
  metricsList: $('progress-metrics'),
});
const statisticsReset = createStatisticsReset('kierki-statistics-baseline-v1', '#progress-dialog .gc-progress-overview__body',
  () => ({ ids: Object.keys(results) }), renderProgress);

function renderProgress() {
  const entries = statisticsReset.records(Object.entries(results).filter(([, outcome]) => isCompleted(outcome)));
  const completed = entries.reduce((total, [, record]) => total + completedMatchWeight(record), 0);
  const cycles = entries.filter(([, record]) => validPointsRecord(record) && record.variant.startsWith('cycle-')).length;
  const earned = earnedThemes(results, unlockedThemes);
  const next = Object.keys(themeRewards).find(id => !earned.includes(id));
  const reward = next && { name: themeName(next), ...themeRewardDetail(next, rewardProgress(results)) };
  const withoutPoints = entries.filter(([, record]) => !validPointsRecord(record)).length;
  paintProgressOverview({
    language: $('language').value,
    primary: { kind: 'completed', count: completed },
    rewards: {
      unlocked: earned.length, total: Object.keys(themeRewards).length,
      next: reward && { ...reward, detail: [reward.label, reward.extra].filter(Boolean).join(' · ') }
    },
    metrics: () => {
      renderPoints(entries);
      return [
        [t('Ukończone partie'), completed],
        ...(cycles ? [[t('Ukończone cykle'), cycles]] : []),
        ...(withoutPoints ? [[t('W tym bez zapisanej punktacji'), withoutPoints]] : [])
      ];
    }
  });
}

const pointsVariants = {
  'robbers-with': 'Rozbójniki z układanką', 'robbers-without': 'Rozbójniki bez układanki',
  'classic-with': 'Klasyczna z układanką', 'classic-without': 'Klasyczna bez układanki',
  'cycle-with': 'Cykl czterech partii z układanką', 'cycle-without': 'Cykl czterech partii bez układanki'
};
const rewardLabels = { completed: 'Ukończone partie', won: 'Wygrane', variants: 'Ukończone główne warianty' };
const mainFormats = { classic: 'Klasyczna', cycle: 'Cykl czterech partii klasycznych', robbers: 'Rozbójniki i odgrywki' };
function themeRewardDetail(id, progress) {
  const { metric, goal } = themeRewards[id];
  const label = t(rewardLabels[metric]);
  const extra = metric === 'variants' ? Object.entries(mainFormats).map(([format, name]) =>
    (progress.formats.has(format) ? '✓ ' : '○ ') + t(name)).join(' · ') : undefined;
  return { goal, count: Math.min(goal, progress[metric]), label, description: label, extra };
}
const pointsLevels = { easy: 'Łatwy', medium: 'Średni', hard: 'Trudny' };

function renderPoints(entries) {
  const groups = summarizePoints(entries);
  const cards = $('points-groups');
  cards.replaceChildren();
  const labels = ['Partie', 'Suma punktów', 'Średnia'].map(label => t(label));
  const numbers = new Intl.NumberFormat($('language').value, { maximumFractionDigits: 1 });
  for (const [variant, label] of Object.entries(pointsVariants)) {
    const levels = groups.get(variant);
    if (!levels) continue;
    const card = document.createElement('section');
    card.className = 'points-variant';
    const title = document.createElement('h4');
    title.textContent = t(label);
    card.append(title);
    const table = document.createElement('table');
    table.className = 'points-levels';
    table.setAttribute('aria-label', title.textContent);
    const headings = table.createTHead().insertRow();
    for (const headingText of [t('Poziom trudności'), ...labels]) {
      const heading = document.createElement('th');
      heading.scope = 'col';
      heading.textContent = headingText;
      headings.append(heading);
    }
    const body = table.createTBody();
    for (const [level, label] of Object.entries(pointsLevels)) {
      const group = levels.get(level) ?? { count: 0, points: 0 };
      const row = body.insertRow();
      const name = document.createElement('th');
      name.scope = 'row';
      name.textContent = t(label);
      row.append(name);
      for (const value of [group.count, group.points, group.count ? group.points / group.count : null]) {
        row.insertCell().textContent = value === null ? '—' : numbers.format(value);
      }
    }
    card.append(table);
    cards.append(card);
  }
  $('points-title').textContent = t('Punktacja partii');
  $('points-empty').textContent = t('Brak ukończonych partii z zapisaną punktacją.');
  $('points-empty').hidden = groups.size > 0;
  cards.hidden = groups.size === 0;
}

let shellState;
function renderShell() {
  const root = document.documentElement;
  const language = $('language').value;
  $('lock-avatar-editing-label').textContent = avatarEditingText('label', language);
  $('lock-avatar-editing-note').textContent = avatarEditingText('detail', language);
  if (root.lang !== language) root.lang = language;
  const layoutDirection = direction(language);
  if (root.dir !== layoutDirection) root.dir = layoutDirection;
  const name = gameName(language);
  $('game-name').textContent = name;
  document.title = name === 'Kierki' ? name : name + ' · Kierki';
  $('credits-link').href = './credits.html?lang=' + encodeURIComponent(language);
  $('save-note').textContent = gameSaved ? '' : t('Nie udało się zapisać partii.');
  const completed = completedCount(results);
  const earned = earnedThemes(results, unlockedThemes);
  const available = id => !Object.hasOwn(themeRewards, id) || earned.includes(id);
  settings.showSaveResult(optionsSaved, { scroll: false });
  renderProgress();
  renderBackup();
  if (!available(theme)) theme = 'sage';
  const state = JSON.stringify([root.lang, completed, earned, theme, contrast, $('large').checked, $('game-area').classList.contains('game-fullscreen')]);
  if (shellState === state) return;
  shellState = state;
  const palette = paletteOf(theme);
  root.dataset.theme = contrast ? 'contrast' : palette;
  root.dataset.gcPalette = contrast ? 'contrast' : paletteId(theme);
  root.dataset.scenery = contrast ? '' : theme;
  if (!contrast && Object.hasOwn(themeRewards, theme)) root.dataset.scenicReward = paletteId(theme);
  else delete root.dataset.scenicReward;
  root.classList.toggle('larger', $('large').checked);
  $('contrast').setAttribute('aria-pressed', String(contrast));
  $('contrast').textContent = t('Kontrast');
  for (const [id, label] of Object.entries({
    contrast: 'Wysoki kontrast', large: 'Większy tekst', language: 'Język', table: 'Stół',
    'help-button': 'Jak grać',
    undo: 'Cofnij', redo: 'Przywróć'
  })) {
    $(id).setAttribute('aria-label', t(label));
    if ($(id).hasAttribute('title')) $(id).title = t(label);
  }
  for (const [selector, label] of [['.game-toolbar', 'Sterowanie grą'], ['.game', 'Rozgrywka']]) {
    document.querySelector(selector).setAttribute('aria-label', t(label));
  }
  for (const element of document.querySelectorAll('[data-t]')) element.textContent = t(element.dataset.t);
  for (const close of $('game-history').querySelectorAll('[data-gc-history-close]')) close.setAttribute('aria-label', t('Zamknij'));
  const contractCount = $('single-contract-options').querySelectorAll('input[name="single-variant"]').length;
  $('training-contract-count').textContent = `(${new Intl.NumberFormat(language).format(contractCount)})`;
  $('help-contracts').replaceChildren(...Object.values(trainingContracts).map(([name, rule]) => {
    const item = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = t(name);
    item.append(title, ' · ' + t(rule));
    return item;
  }));
  const settingsTitle = settings.render(language);
  settingsButton.title = settingsTitle;
  $('toolbar-settings-label').textContent = settingsTitle;
  for (const info of settingsDialog.querySelectorAll('.setting-item:not([data-gc-settings-undo]) .setting-info')) {
    const label = info.parentElement.querySelector('.setting-caption > span').textContent;
    info.setAttribute('aria-label', t('Informacje o ustawieniu') + ': ' + label);
  }
  updateThemeTrigger(themeName(theme), t('Motyw'));
  const full = $('game-area').classList.contains('game-fullscreen');
  const fullscreenLabel = t(full ? 'Wyjdź z pełnego ekranu' : 'Pełny ekran');
  $('fullscreen').setAttribute('aria-pressed', String(full));
  $('fullscreen').setAttribute('aria-label', fullscreenLabel);
  $('fullscreen-label').textContent = fullscreenLabel;
  refreshToolbar();
}

function openGallery() {
  clearTimeout(timer);
  const earned = earnedThemes(results, unlockedThemes);
  const progress = rewardProgress(results);
  const available = id => !Object.hasOwn(themeRewards, id) || earned.includes(id);
  GamesChestThemeGallery.open($('theme-gallery'), {
    entries: Object.keys(themes).map(id => ({
      id, label: themeName(id), available: available(id),
      reward: Object.hasOwn(themeRewards, id) ? themeRewardDetail(id, progress) : undefined
    })),
    featured: featuredThemes, current: theme, trigger: $('theme'),
    preview({ id }) {
      const preview = document.createElement('span');
      preview.className = 'theme-preview gc-theme-preview-scene';
      preview.inert = true;
      preview.dataset.theme = paletteOf(id);
      preview.dataset.gcPalette = paletteId(id);
      const trick = document.createElement('span');
      trick.className = 'theme-preview__trick';
      trick.dir = 'ltr';
      for (const [index, card] of [51, 23, 30, 43].entries()) {
        const sample = face(document.createElement('span'), card);
        sample.dataset.position = ['south', 'west', 'north', 'east'][index];
        sample.classList.add('played');
        trick.append(sample);
      }
      preview.append(trick);
      return preview;
    },
    choose(id) { theme = id; saveOptions(); },
    onClose: render
  });
}

function snapshot() {
  if (!match.cycle?.trickHistory) return structuredClone({ game, match });
  // Earlier parts of the cycle cannot be undone, so keep their tricks out of undo snapshots.
  const { trickHistory, ...cycle } = match.cycle;
  return structuredClone({ game, match: { ...match, cycle } });
}

function humanMove(move) {
  const before = snapshot();
  if (!move()) return;
  past.push(before);
  future.length = 0;
  update(() => {}, before.game.phase);
}

function layCard(card, handCard) {
  const puzzle = game.mode === 'puzzle';
  const player = game.turn;
  const position = seatPositions[player];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const source = card !== null && !reducedMotion
    ? (handCard ?? $('table').querySelector(`[data-position="${position}"] :is(.seat-hand-slot, .puzzle-hand-slot)`))
      ?.getBoundingClientRect() : null;
  let played;
  const move = () => {
    played = puzzle ? playPuzzle(game, card) : play(game, card);
    return played;
  };
  if (handCard) humanMove(move);
  else update(move);
  if (!played || !source?.width || !source.height) return;

  const target = $('table').querySelector(puzzle ? '.puzzle-last-card' : `.played[data-position="${position}"]`);
  if (!target) return;
  const destination = target.getBoundingClientRect();
  const dx = source.x + source.width / 2 - destination.x - destination.width / 2;
  const dy = source.y + source.height / 2 - destination.y - destination.height / 2;
  target.animate([
    { translate: dx + 'px ' + dy + 'px', opacity: .55 },
    { translate: '0 0', opacity: 1 }
  ], { duration: Math.min(340, playPace().move * .75), easing: 'cubic-bezier(.22,.75,.25,1)' });
}

function chooseTrump(color) {
  humanMove(() => setTrump(game, color));
  $('hand').querySelector('button:enabled')?.focus({ preventScroll: true });
}

function restoreHistory(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  const previous = from.pop();
  const wasDone = game.phase === 'done';
  game = previous.game;
  const previousMatch = previous.match ?? legacyMatch(game, previous.robberPoints);
  const dealChanged = match.number !== previousMatch.number || wasDone !== (game.phase === 'done');
  if (previousMatch.cycle && match.cycle?.trickHistory) previousMatch.cycle.trickHistory = match.cycle.trickHistory;
  match = previousMatch;
  if (dealChanged) {
    scorecardOpen = undefined;
    applySavedScorecard();
  }
  saveGame();
  render();
  if (game.phase === 'play') {
    const current = document.activeElement;
    if (current !== $('undo') && current !== $('redo') || current.disabled) $('hand').querySelector('button:enabled')?.focus();
  }
}

function button(text, handler, primary = false) {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = text;
  if (primary) control.className = 'primary';
  control.onclick = handler;
  return control;
}

function cardName(card) {
  const value = rank(card);
  return (figureNames[value] ? t(figureNames[value]) : value) + ', ' + t(suitNames[suit(card)]);
}

function face(element, card) {
  const color = suit(card);
  const value = rank(card);
  element.classList.add('card');
  element.classList.toggle('red', color === '♥' || color === '♦');
  const number = document.createElement('span');
  number.className = 'card-rank';
  number.textContent = rankLabel(value, $('language').value);
  const symbol = document.createElement('span');
  symbol.className = 'card-suit';
  symbol.textContent = color;
  element.replaceChildren(number, symbol);
  if (courtRanks[value]) {
    const portrait = document.createElement('span');
    portrait.className = 'court-portrait';
    portrait.setAttribute('aria-hidden', 'true');
    const illustration = document.createElement('img');
    illustration.src = './court/' + courtRanks[value] + '-' + courtSuits[color] + '.svg?v=portrait-1';
    illustration.alt = '';
    illustration.draggable = false;
    portrait.append(illustration);
    element.append(portrait);
  }
  element.setAttribute('aria-label', cardName(card));
  return element;
}

function fillHistoryDeal(section) {
  if (!section.open) return;
  const { deal, tricks, labels } = historyDeals.get(section);
  const current = section.children[1];
  const signature = JSON.stringify([labels, tricks, deal.moves]);
  if (current?.dataset.signature === signature) return;
  const key = section.dataset.deal;
  const list = deal.mode === 'puzzle' ? renderPuzzleHistory(deal.moves ?? [], key) : renderHistoryTricks(tricks, key);
  list.dataset.signature = signature;
  if (current) current.replaceWith(list);
  else section.append(list);
}

function renderTrickHistory(names) {
  const history = $('trick-history-list');
  const sections = new Map([...history.children].map(section => [section.dataset.deal, section]));
  const keepOpen = [...sections.values()].some(section => section.open);
  const previousLatest = history.firstElementChild?.dataset.deal;
  const part = match.cycle ? match.cycle.results.length + 1 : 0;
  const currentDeal = { number: match.number, mode: game.mode, tricks: game.tricks, moves: game.moves };
  const labels = [$('language').value, ...names];
  const deals = [...(match.cycle?.trickHistory ?? []),
    ...[...(match.dealHistory ?? []), currentDeal].map(deal => ({ ...deal, part }))];
  historyPanel.update('trick-history', () => {
    let index = 0;
    for (const deal of deals.reverse()) {
      const tricks = (deal.tricks ?? []).flatMap((trick, index) => trick.cards?.length === 4 ? [{ trick, number: index + 1 }] : []);
      if (!tricks.length && !deal.moves?.length) continue;
      const key = deal.part + '/' + deal.number;
      let section = sections.get(key);
      if (section) sections.delete(key);
      else {
        section = document.createElement('details');
        section.dataset.deal = key;
        section.open = index === 0 && key !== previousLatest && !keepOpen;
        const heading = document.createElement('summary');
        heading.dataset.gcHistoryAnchor = key;
        section.append(heading);
        section.addEventListener('toggle', () => fillHistoryDeal(section));
      }
      const title = (deal.part ? t('Partia') + ' ' + deal.part + ' · ' : '')
        + t('Rozdanie') + ' ' + deal.number + ' · ' + t(dealTitle(deal.mode));
      if (section.firstElementChild.textContent !== title) section.firstElementChild.textContent = title;
      historyDeals.set(section, { deal, tricks, labels });
      fillHistoryDeal(section);
      const current = history.children[index++];
      if (current !== section) history.insertBefore(section, current ?? null);
    }
    for (const section of sections.values()) section.remove();
    $('trick-history-empty').hidden = index > 0;
  });
}

function renderPuzzleHistory(moves, key) {
  const table = document.createElement('table');
  table.className = 'history-puzzle-moves';
  table.setAttribute('aria-label', t('Układanka'));
  const headings = table.createTHead().insertRow();
  for (const player of seatNames.keys()) {
    const heading = document.createElement('th');
    heading.scope = 'col';
    heading.dir = 'auto';
    heading.textContent = playerName(player);
    headings.append(heading);
  }
  const body = table.createTBody();
  let row;
  let previousPlayer = seatNames.length;
  for (const [index, { player, card }] of moves.entries()) {
    if (player <= previousPlayer) {
      row = body.insertRow(0);
      row.dataset.gcHistoryAnchor = `${key}/move/${index}`;
      for (const seat of seatNames.keys()) row.insertCell();
    }
    previousPlayer = player;
    const move = document.createElement('span');
    if (card === null) move.textContent = t('Pas');
    else {
      const color = suit(card);
      move.className = 'puzzle-move-badge';
      move.classList.toggle('red', color === '♥' || color === '♦');
      move.setAttribute('role', 'img');
      move.setAttribute('aria-label', cardName(card));
      move.textContent = rankLabel(rank(card), $('language').value) + color;
    }
    row.cells[player].append(move);
  }
  return table;
}

function renderHistoryTricks(tricks, key) {
  const list = document.createElement('ol');
  for (const { trick, number } of [...tricks].reverse()) {
    const row = document.createElement('li');
    row.dataset.gcHistoryAnchor = `${key}/trick/${number}`;
    const summary = document.createElement('p');
    summary.textContent = t('Lewa') + ' ' + number + ' · ' + t('Lewę bierze {player}', playerName(trick.taker));
    const cards = document.createElement('ul');
    cards.className = 'history-trick-cards';
    for (const { player, card } of trick.cards) {
      const item = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = playerName(player);
      const played = face(document.createElement('span'), card);
      played.setAttribute('role', 'img');
      item.classList.toggle('took-trick', player === trick.taker);
      item.append(name, played);
      cards.append(item);
    }
    row.append(summary, cards);
    list.append(row);
  }
  return list;
}

function update(move, previousPhase = game.phase) {
  move();
  const finishedDeal = previousPhase !== 'done' && game.phase === 'done';
  if (finishedDeal) {
    scorecardOpen = undefined;
    applySavedScorecard();
  }
  if (game.tricks.length || game.trick.length || game.lastMove) started = true;
  saveGame();
  render();
  if (historyPanel.active === 'trick-history') return;
  if (finishedDeal && historyPanel.active === 'scorecard') {
    $('scorecard-title').focus({ preventScroll: true });
    $('scorecard-title').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  } else if (!$('next-trick').hidden) {
    $('next-trick').focus({ preventScroll: true });
  }
}

function handFan(player, orderedHand, angle = 2.5) {
  if (game.phase === 'done') return null;
  const cardsLeft = game.hands[player].length;
  if (player === 0 && orderedHand.length) {
    const faces = document.createElement('span');
    faces.className = 'table-hand';
    faces.setAttribute('aria-hidden', 'true');
    faces.append(...orderedHand.map((card, index) => {
      const front = face(document.createElement('span'), card);
      front.style.setProperty('--angle', (index - (orderedHand.length - 1) / 2) * angle + 'deg');
      return front;
    }));
    return faces;
  } else if (player !== 0 && cardsLeft) {
    const backs = document.createElement('span');
    backs.className = 'opponent-hand';
    backs.setAttribute('role', 'img');
    backs.setAttribute('aria-label', t('Karty w ręce') + ': ' + cardsLeft);
    const visible = cardsLeft;
    for (let index = 0; index < visible; index++) {
      const back = document.createElement('i');
      back.style.setProperty('--angle', (index - (visible - 1) / 2) * angle + 'deg');
      backs.append(back);
    }
    return backs;
  }
}

const puzzlePipPositions = {
  2: [2, 14],
  3: [2, 8, 14],
  4: [1, 3, 13, 15],
  5: [1, 3, 8, 13, 15],
  6: [1, 3, 7, 9, 13, 15],
  7: [1, 3, 5, 7, 9, 13, 15],
  8: [1, 3, 5, 7, 9, 11, 13, 15],
  9: [1, 3, 4, 6, 8, 10, 12, 13, 15],
  10: [1, 3, 4, 5, 6, 10, 11, 12, 13, 15],
  14: [8]
};

function renderPuzzleTable(names, legal, orderedHand) {
  const seats = [];
  for (const [player, name] of names.entries()) {
    const seat = document.createElement('div');
    seat.className = 'puzzle-player';
    seat.classList.toggle('puzzle-result', game.phase === 'done');
    seat.dataset.position = seatPositions[player];
    const place = game.finishOrder.indexOf(player) + 1;
    const title = document.createElement('strong');
    title.className = 'gc-player-name';
    title.textContent = name;
    const info = document.createElement('span');
    info.className = 'puzzle-player-info gc-player-value';
    const madeLastMove = game.lastMove?.player === player;
    const lastMove = madeLastMove ? game.lastMove.card : game.lastMoves?.[player];
    const showMove = game.phase !== 'done' && (player !== 0 || (madeLastMove && lastMove === null));
    const lastCard = showMove ? lastMove : undefined;
    title.classList.toggle('puzzle-last-player', madeLastMove && game.lastMove.card !== null);
    const move = document.createElement('span');
    if (lastCard === null) {
      move.classList.add('puzzle-pass-badge');
      move.textContent = t('Pas');
    } else if (lastCard !== undefined) {
      const color = suit(lastCard);
      move.classList.add('puzzle-move-badge');
      move.classList.toggle('red', color === '♥' || color === '♦');
      move.setAttribute('role', 'img');
      move.setAttribute('aria-label', cardName(lastCard));
      move.textContent = rankLabel(rank(lastCard), $('language').value) + color;
    }
    const count = game.hands[player].length;
    const status = document.createElement('span');
    status.className = 'puzzle-player-count';
    status.textContent = place ? t('Miejsce {place}', place) : count;
    if (!place) {
      const countLabel = t('Karty: {count}', count);
      status.title = countLabel;
      status.setAttribute('role', 'img');
      status.setAttribute('aria-label', countLabel);
    }
    if (lastCard !== undefined) info.append(move);
    info.append(status);
    const handSlot = document.createElement('div');
    handSlot.className = 'puzzle-hand-slot';
    const fan = handFan(player, orderedHand, 1.6);
    if (fan) handSlot.append(fan);
    const caption = document.createElement('div');
    caption.className = 'puzzle-player-caption';
    const identity = document.createElement('span');
    identity.className = 'kierki-player-identity';
    if (game.phase === 'play' && game.turn === player) identity.setAttribute('aria-current', 'true');
    identity.append(withPlayerTurnIndicator(avatarEditor.avatar(player), { minTouchTarget: true }), title);
    caption.append(identity, info);
    seat.append(caption, handSlot);
    seats.push(seat);
  }

  const columns = document.createElement('div');
  columns.className = 'puzzle-columns';
  const language = $('language').value;
  for (const [suitIndex, color] of suits.entries()) {
    const column = document.createElement('div');
    column.className = 'puzzle-column';
    column.setAttribute('role', 'group');
    column.setAttribute('aria-label', t(suitNames[color]));
    const range = game.rows[color];
    for (let value = 14; value >= 2; value--) {
      const slot = document.createElement('span');
      const card = suitIndex * 13 + value - 2;
      const placed = range && range.low <= value && value <= range.high;
      const available = legal.includes(card);
      slot.className = 'puzzle-slot';
      slot.style.gridRow = String(15 - value);
      if (placed) {
        face(slot, card);
        slot.classList.add('filled');
        slot.classList.toggle('puzzle-last-card', game.lastMove?.card === card);
        const oppositeCorner = document.createElement('span');
        oppositeCorner.className = 'puzzle-opposite-corner';
        oppositeCorner.setAttribute('aria-hidden', 'true');
        oppositeCorner.textContent = rankLabel(value, language) + ' ' + color;
        slot.append(oppositeCorner);
        const pipPositions = puzzlePipPositions[value];
        if (pipPositions) {
          const pips = document.createElement('span');
          pips.className = 'puzzle-pips';
          pips.classList.toggle('ace', value === 14);
          pips.setAttribute('aria-hidden', 'true');
          for (const position of pipPositions) {
            const pip = document.createElement('span');
            pip.style.gridArea = (Math.floor((position - 1) / 3) + 1) + ' / ' + ((position - 1) % 3 + 1);
            pip.textContent = color;
            pips.append(pip);
          }
          slot.append(pips);
        }
        slot.classList.toggle('origin', value === 8);
        if (value > 8) slot.style.zIndex = String(value);
      } else if (available || value === 8 && !range) {
        slot.classList.toggle('available', available);
        slot.classList.toggle('origin', value === 8);
        slot.textContent = rankLabel(value, language) + ' ' + color;
        if (!available) slot.setAttribute('aria-hidden', 'true');
      } else {
        continue;
      }
      column.append(slot);
    }
    columns.append(column);
  }
  $('table').replaceChildren(tableFelt, ...seats, columns);
}

const trainingContracts = {
  'no-tricks': ['Nie brać lew', 'Za każdą wziętą lewę: −2 pkt.'],
  'no-hearts': ['Nie brać kierów', 'Za każdego wziętego kiera: −2 pkt.'],
  'no-boys': ['Nie brać chłopców', 'Za każdego wziętego króla lub waleta: −3 pkt.'],
  'no-ladies': ['Nie brać dam', 'Za każdą wziętą damę: −5 pkt.'],
  'no-king-of-hearts': ['Nie brać króla kier', 'Za wzięcie króla kier: −16 pkt. Gdy nie masz koloru, musisz go zagrać.'],
  'no-six-and-last': ['Nie brać szóstej i ostatniej lewy', 'Za wzięcie szóstej lub ostatniej lewy: −9 pkt.']
};

function dealTitle(mode) {
  return trainingContracts[mode]?.[0] ?? { puzzle: 'Układanka', robber: 'Rozbójnik', recover: 'Odgrywka' }[mode];
}

function render() {
  clearTimeout(timer);
  const puzzle = game.mode === 'puzzle';
  const robber = game.mode === 'robber';
  const contract = trainingContracts[game.mode];
  const choosingTrump = game.phase === 'trump' && game.leader === 0;
  const names = seatNames.map((_, player) => playerName(player));
  const lastDeal = match.number === matchLength(match);
  const scores = matchScores(match, game);
  const totals = scores.negative.map((score, player) => score + scores.positive[player] + scores.puzzle[player]);
  const matchFinished = lastDeal && game.phase === 'done';
  const cyclePart = match.cycle ? match.cycle.results.length + 1 : null;
  const cycleFinished = matchFinished && cyclePart === cycleLength;
  const canContinueCycle = matchFinished && cyclePart !== null && !cycleFinished;
  const seriesTotals = cycleTotals(match, totals);
  const winners = topPlayers(totals);
  const overallWinners = cycleFinished ? topPlayers(seriesTotals) : winners;
  const won = overallWinners.length === 1 && overallWinners[0] === 0;
  if (!match.single && cyclePart && !validPointsRecord(results[gameId])) {
    const completedParts = cyclePart - Number(!matchFinished);
    const ids = Array.from({ length: completedParts }, (_, index) => gameId + ':part:' + (index + 1));
    if (cycleFinished || ids.some(id => !isCompleted(results[id]))) {
      const { parts, total } = cyclePartRecords(match, activeDifficulty,
        matchFinished ? totals : null, cycleFinished ? seriesTotals : null, outcomeFor);
      const records = parts.map((entry, index) => [ids[index], entry]);
      if (total) records.push([gameId, total]);
      recordCompleted(records);
    }
  } else if (!match.single && !cyclePart && matchFinished) {
    recordCompleted([[gameId, pointsRecord(match, activeDifficulty, totals[0], outcomeFor(totals))]]);
  }
  const showScores = $('show-scores').checked;
  const showHistory = optionInput('show-history').checked;
  const showTrickHistory = $('show-trick-history').checked;
  historyPanel.setAvailable('trick-history', showTrickHistory);
  $('undo').hidden = $('redo').hidden = !showHistory;
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
  updateNewGame({
    label: t('Nowa gra'),
    optionsLabel: t('Wybierz wariant'),
    confirmStart: needsRestartConfirmation()
  });
  refreshToolbar();
  const actions = $('actions');
  actions.replaceChildren();
  const legal = game.turn === 0 ? (puzzle ? puzzleCards(game) : legalCards(game)) : [];
  const confirmPass = puzzle && game.phase === 'play' && game.turn === 0 && !legal.length && !$('auto-puzzle-pass').checked;
  const tableAction = $('next-trick');
  tableAction.hidden = !confirmPass && !canContinueCycle && game.phase !== 'review' && (game.phase !== 'done' || lastDeal);
  const cue = $('play-card-cue');
  const puzzleMove = puzzle ? game.lastMove : null;
  const moveCard = puzzleMove?.card;
  const moveLabel = puzzleMove ? names[puzzleMove.player] + ' · ' + (moveCard === null ? t('Pas')
    : rankLabel(rank(moveCard), $('language').value) + suit(moveCard)) : '';
  cue.hidden = !tableAction.hidden || (!choosingTrump
    && (game.phase !== 'play' || game.turn !== 0 || puzzle && !legal.length));
  cue.textContent = t(choosingTrump ? 'Wybierz atu'
    : puzzle ? 'Kliknij kartę poniżej stołu, aby ją dołożyć.' : 'Kliknij kartę poniżej stołu, aby ją zagrać.');
  $('round').textContent = (cyclePart ? t('Partia') + ' ' + cyclePart + '/' + cycleLength + ' · ' : '')
    + (match.single ? t('Trening') : match.number + ' / ' + matchLength(match))
    + ' · ' + t(dealTitle(game.mode));
  $('contract-rule').hidden = !contract;
  $('contract-rule').textContent = contract ? t(contract[1]) : '';
  $('dealer').textContent = t('Rozdaje') + ': ' + names[match.dealer];
  const trumpLabel = $('trump');
  const showTrump = game.mode === 'recover' && game.phase !== 'trump' && game.tricks.length < 13;
  trumpLabel.textContent = showTrump ? game.trump ? t('Atut') + ' ' : t('Bez atu') : '';
  if (showTrump && game.trump) {
    const symbol = document.createElement('span');
    symbol.className = 'trump-suit';
    symbol.classList.toggle('red', game.trump === '♥' || game.trump === '♦');
    symbol.textContent = game.trump;
    trumpLabel.append(symbol);
  }
  if (showTrump) trumpLabel.append(' (' + names[game.leader] + ')');
  $('status').classList.toggle('puzzle-live-status', puzzle && game.phase === 'play');
  if (puzzle && game.phase === 'play') {
    const lastMove = moveLabel ? moveLabel + ' · ' : '';
    $('status').textContent = lastMove + (game.turn === 0
      ? t(legal.length ? 'Twój ruch' : confirmPass ? 'Kliknij stół, aby spasować' : 'Nie masz pasującej karty. Pasujesz automatycznie.')
      : t('Gra {player}', names[game.turn]));
    if (confirmPass) tableAction.firstElementChild.textContent = t('Kliknij stół, aby spasować');
    else if (game.turn !== 0 || !legal.length) {
      timer = setTimeout(() => {
        const card = game.turn === 0 ? null : activeDifficulty === 'hard' ? decideHardPuzzleCard(game)
          : computerPuzzleCard(game, activeDifficulty);
        layCard(card);
      }, game.lastMove?.card === null ? playPace().pass : playPace().move);
    }
  } else if (game.phase === 'trump') {
    $('status').textContent = t(choosingTrump ? 'Wybór atu' : 'Komputer wybiera atu.');
    if (!choosingTrump) {
      timer = setTimeout(() => {
        const cards = game.hands[game.leader].slice(0, 7);
        const trump = activeDifficulty === 'hard' ? decideHardTrump(cards, game.leader) : computerTrump(cards);
        update(() => setTrump(game, trump));
      }, 350);
    }
  } else if (game.phase === 'review') {
    const { taker, points } = game.tricks.at(-1);
    $('status').textContent = (taker === 0 ? t('Bierzesz lewę') : t('Lewę bierze {player}', names[taker]))
      + (showScores && points !== 0 ? ' · ' + (points > 0 ? '+' : '−') + Math.abs(points) + ' ' + t('pkt') : '');
    tableAction.firstElementChild.textContent = t(dealFinished(game)
      ? 'Kliknij stół, aby zobaczyć wynik rozdania'
      : taker === 0 ? 'Kliknij stół, aby wziąć lewę' : 'Kliknij stół, aby przejść do następnej lewy');
  } else if (game.phase === 'done') {
    if (!lastDeal) {
      $('status').textContent = t('Rozdanie zakończone.');
      tableAction.firstElementChild.textContent = t('Kliknij stół, aby przejść do następnego rozdania');
    } else {
      $('status').textContent = match.single ? winnerText(winners, names)
        : t(cycleFinished ? 'Koniec cyklu' : 'Koniec partii');
      if (canContinueCycle) tableAction.firstElementChild.textContent = t('Kliknij stół, aby rozpocząć kolejną partię');
      window.GameVictory?.(won && !canContinueCycle, t('Wygrywasz!'), tableFelt);
      if (match.single) actions.append(button(t('Zagraj ponownie'), restartTraining, true));
    }
  } else {
    const number = game.tricks.length + 1;
    $('status').textContent = t('Lewa') + ' ' + number + ' / 13 · ' + (game.turn === 0 ? t('Twój ruch') : t('Gra {player}', names[game.turn]));
    if (game.turn !== 0) timer = setTimeout(() => {
      const view = computerView(game);
      const card = activeDifficulty === 'easy' ? computerCard(view, view.legal)
        : activeDifficulty === 'hard' ? decideHardCard(view)
        : decideComputerCard(view);
      layCard(card);
    }, playPace().move);
  }

  if (!lastDeal || game.phase !== 'done') window.GameVictory?.(false);
  renderShell();
  if (showTrickHistory) renderTrickHistory(names);
  const result = game.phase === 'review' ? game.tricks.at(-1) : null;
  const collectedTricks = result ? game.tricks.slice(0, -1) : game.tricks;
  const hand = game.phase === 'done' ? [] : choosingTrump ? game.hands[0].slice(0, 7) : game.hands[0];
  if (choosingTrump) actions.append(createTrumpPicker({
    label: t('Wybierz atu'),
    language: $('language').value,
    availableSuits: hand.map(suit),
    noTrumpLabel: t('Bez atu'),
    onChoose: chooseTrump,
  }));
  $('hand').closest('.hand-area').hidden = game.phase === 'done';
  const orderedHand = [...hand].sort((a, b) => a - b);
  const focusedAvatar = document.activeElement?.closest('#table .player-avatar-button');
  $('table').classList.toggle('table-with-scores', showScores);
  $('table').classList.toggle('puzzle-table', puzzle);
  if (puzzle) renderPuzzleTable(names, legal, orderedHand);
  else $('table').replaceChildren(tableFelt, ...names.flatMap((name, player) => {
    const seat = document.createElement('section');
    const position = seatPositions[player];
    seat.className = 'seat';
    seat.dataset.position = position;
    seat.classList.toggle('winner', result?.taker === player);
    const heading = document.createElement('strong');
    heading.className = 'gc-player-name';
    heading.textContent = name;
    const signedPoints = result?.points > 0 ? '+' + result.points : '−' + Math.abs(result?.points ?? 0);
    const tricksWon = collectedTricks.filter(trick => trick.taker === player).length;
    const count = document.createElement('span');
    count.className = 'trick-stack';
    count.classList.toggle('stack-empty', tricksWon === 0);
    count.style.setProperty('--stack-offsets', Math.max(0, tricksWon - 1));
    count.setAttribute('aria-label', name + ' · ' + t('Liczba wziętych lew') + ': ' + tricksWon);
    count.setAttribute('role', 'img');
    for (let index = 0; index < tricksWon; index++) {
      const back = document.createElement('i');
      back.style.setProperty('--layer', index);
      count.append(back);
    }
    const badge = document.createElement('b');
    badge.textContent = tricksWon;
    count.append(badge);
    const seatCards = document.createElement('div');
    seatCards.className = 'seat-cards';
    const handSlot = document.createElement('div');
    handSlot.className = 'seat-hand-slot';
    seatCards.append(handSlot, count);
    const seatName = document.createElement('div');
    seatName.className = 'seat-name';
    if (game.phase === 'play' && game.turn === player) seatName.setAttribute('aria-current', 'true');
    seatName.append(withPlayerTurnIndicator(avatarEditor.avatar(player), { minTouchTarget: true }), heading);
    seat.append(seatName, seatCards);
    const fan = handFan(player, orderedHand);
    if (fan) handSlot.append(fan);
    if (showScores && result?.taker === player) {
      const score = document.createElement('span');
      score.className = 'trick-points gc-player-value';
      score.textContent = signedPoints + ' ' + t('pkt');
      seatName.append(score);
    }
    const entry = game.trick.find(item => item.player === player);
    if (!entry) return [seat];
    const card = face(document.createElement('span'), entry.card);
    card.classList.add('played');
    card.classList.toggle('winning-card', result?.taker === player);
    card.dataset.position = position;
    card.setAttribute('role', 'img');
    card.setAttribute('aria-label', name + ': ' + card.getAttribute('aria-label'));
    if (result?.taker === player) {
      const mark = document.createElement('span');
      mark.className = 'trick-mark';
      mark.textContent = '✓';
      mark.setAttribute('aria-hidden', 'true');
      card.append(mark);
    }
    return [seat, card];
  }));
  if (focusedAvatar) $(focusedAvatar.id)?.focus({ preventScroll: true });

  $('hand').classList.toggle('empty-hand', !hand.length);
  $('hand').classList.toggle('lift-playable', $('lift-playable').checked);
  $('hand').style.setProperty('--gaps', Math.max(1, hand.length - 1));
  $('hand').replaceChildren(...orderedHand.map((card, index) => {
    const control = face(choosingTrump ? document.createElement('span') : button('', () => layCard(card, control)), card);
    const offset = (index - (hand.length - 1) / 2) / Math.max(1, (hand.length - 1) / 2);
    control.style.setProperty('--drop', 9 * offset ** 2 + 'px');
    if (choosingTrump) control.setAttribute('role', 'img');
    else control.disabled = !legal.includes(card);
    return control;
  }));
  $('hand-title').textContent = choosingTrump ? t('Pierwsze siedem kart') : t('Twoje karty');
  renderMainScorecard(names, scores, totals);
  if (introduction?.open || $('restart').open) clearTimeout(timer);
  renderScoreHistory();
  renderMatchResult(names, totals, winners, matchFinished && !match.single, cyclePart, cycleFinished, seriesTotals, overallWinners);
}

function togglePlayerScoreHistory(player) {
  const history = $('deal-score-history');
  scoreHistoryPlayer = history.open && scoreHistoryPlayer === player ? null : player;
  history.open = scoreHistoryPlayer !== null;
  renderScoreHistory();
  if (history.open) {
    const scroll = history.closest('[data-gc-history-scroll]');
    const bottom = history.querySelector('summary').getBoundingClientRect().bottom;
    const edge = scroll.getBoundingClientRect().bottom;
    if (bottom > edge) scroll.scrollTop += bottom - edge;
  }
}

function renderMainScorecard(names, scores, totals) {
  const { mode } = game;
  const columns = [];
  if (!match.single || mode === 'robber') {
    const penalties = match.format === 'classic' && !match.single;
    columns.push({
      label: t(penalties ? 'Punkty karne' : 'Rozbójnik'),
      shortLabel: t(penalties ? 'Kary' : 'Rozb.'),
      points: player => scores.negative[player]
    });
  }
  if (!match.single || mode === 'recover') {
    columns.push({
      label: t('Odgrywka'), shortLabel: t('Odgr.'),
      points: player => (mode === 'robber' || trainingContracts[mode]) && scores.positive[player] === 0
        ? '—' : scores.positive[player]
    });
  }
  if (match.single ? mode === 'puzzle' : match.includePuzzle) {
    columns.push({ label: t('Układanka'), shortLabel: t('Ukł.'), points: player => mode === 'puzzle' ? scores.puzzle[player] : '—' });
  }
  columns.push({ label: t('Razem'), points: player => totals[player] });

  const focused = document.activeElement.closest('#scores button[data-player]');
  const categories = names.map((label, id) => ({ id, label, action: true }));
  mainScorecard.configure({ categoryLabel: t('Gracz'), columns, categories });
  mainScorecard.update({
    categories: categories.map(({ id }) => ({
      id,
      cells: columns.map(({ points }) => ({ text: signedScore(points(id)) }))
    }))
  });

  const numberFormat = new Intl.NumberFormat($('language').value);
  for (const historyButton of $('scores').querySelectorAll('[data-scorecard-action]')) {
    const player = Number(historyButton.dataset.scorecardAction);
    const name = names[player];
    const place = numberFormat.format(playerPlace(totals, player));
    const badge = document.createElement('span');
    badge.className = 'score-place';
    badge.textContent = place + '.';
    badge.title = t('Miejsce {place}', place);
    badge.setAttribute('aria-hidden', 'true');
    const label = document.createElement('bdi');
    label.className = 'gc-scorecard__action-label';
    label.textContent = name;
    const portrait = avatarEditor.thumbnail(player);
    historyButton.className = 'score-history-button';
    historyButton.title = name;
    historyButton.dataset.player = player;
    historyButton.setAttribute('aria-controls', 'deal-score-history');
    historyButton.setAttribute('aria-label', name + ' · ' + badge.title + ' · ' + t('Punkty za rozdania'));
    historyButton.replaceChildren(badge, portrait, label);

    const playerControls = document.createElement('span');
    playerControls.className = 'gc-scorecard__row-actions';
    historyButton.replaceWith(playerControls);
    playerControls.append(historyButton);
    if (!$('lock-avatar-editing').checked) {
      const edit = button('✎', () => avatarEditor.open(player, '#score-edit-player-' + player));
      edit.className = 'gc-scorecard__secondary-action';
      edit.id = 'score-edit-player-' + player;
      edit.setAttribute('aria-haspopup', 'dialog');
      edit.setAttribute('aria-controls', 'avatar-dialog');
      edit.dataset.player = player;
      edit.setAttribute('aria-label', avatarEditor.label(player));
      edit.title = edit.getAttribute('aria-label');
      playerControls.append(edit);
    }
  }

  if (focused) {
    const { className, dataset } = focused;
    $('scores').querySelector(`.${className}[data-player="${dataset.player}"]`)?.focus({ preventScroll: true });
  }
}

function outcomeFor(totals) {
  const winners = topPlayers(totals);
  return winners.length > 1 ? 'draw' : winners[0] === 0 ? 'win' : 'completed-loss';
}

const topPlayers = totals => totals.flatMap((points, player) => points === Math.max(...totals) ? [player] : []);
const playerPlace = (totals, player) => 1 + totals.filter(points => points > totals[player]).length;
const signedScore = points => points > 0 ? '+' + points : String(points);

function winnerText(winners, names) {
  if (winners.length > 1) return t('Remis') + ' · ' + winners.map(player => names[player]).join(', ');
  return winners[0] === 0 ? t('Wygrywasz!') : t('Wygrywa') + ' · ' + names[winners[0]];
}

function renderMatchResult(names, totals, winners, finished, cyclePart, cycleFinished, seriesTotals, overallWinners) {
  const summary = $('match-result');
  summary.hidden = !finished;
  if (finished) {
    $('match-result-title').textContent = t(cycleFinished ? 'Koniec cyklu' : 'Koniec partii');
    $('match-result-winner').textContent = winnerText(overallWinners, names);
    const result = cycleFinished ? seriesTotals : totals;
    $('match-result-player').textContent = t('Twoje miejsce') + ' · ' + playerPlace(result, 0) + '. · ' + signedScore(result[0]) + ' ' + t('pkt');
    $('match-result-last').hidden = !cycleFinished;
    if (cycleFinished) $('match-result-last').textContent = t('Ostatnia partia') + ' · ' + winnerText(winners, names);
  }
  $('cycle-standings').hidden = !cyclePart;
  if (!cyclePart) return;

  const parts = finished ? [...match.cycle.results, totals] : match.cycle.results;
  const completedTotals = finished ? seriesTotals : cycleTotals(match, [0, 0, 0, 0]);
  const columns = Array.from({ length: cycleLength }, (_, index) => ({
    label: String(index + 1),
    scores: parts[index]
  }));
  columns.push({ label: t('Razem'), scores: parts.length ? completedTotals : null });
  const categories = names.map((name, id) => ({
    id,
    label: parts.length ? playerPlace(completedTotals, id) + '. ' + name : name
  }));
  cycleScorecard.configure({ categoryLabel: t('Gracz'), columns, categories, adaptiveHeaders: true });
  cycleScorecard.update({
    categories: categories.map(({ id }) => ({
      id,
      cells: columns.map(({ scores }) => ({ text: scores ? signedScore(scores[id]) : '—' }))
    }))
  });
}

function startNextCyclePart() {
  const next = nextCycleMatch(match, game);
  if (!next) return;
  loadSession({ ...gameRecord(), ...next, started: true, past: [], future: [], scorecardOpen: undefined });
  saveGame();
  render();
  const area = $('game-area');
  if (area.classList.contains('game-fullscreen')) area.scrollTop = 0;
  else area.scrollIntoView({ block: 'start' });
  $('hand').querySelector('button:enabled')?.focus({ preventScroll: true });
}

const mainScorecard = mountScorecard($('match-scores-table'), { onChoose: togglePlayerScoreHistory });
const cycleScorecard = mountScorecard($('cycle-scores-table'));
$('scores').addEventListener('click', event => {
  if (!event.target.closest('button')) event.target.closest('tr')?.querySelector('[data-scorecard-action]')?.click();
});

const dealScoresTable = $('deal-scores-table');
const dealScorecard = mountScorecard(dealScoresTable);
$('deal-score-history').addEventListener('toggle', renderScoreHistory);

function renderScoreHistory() {
  const panel = $('deal-score-history');
  for (const control of $('scores').querySelectorAll('.score-history-button')) {
    control.setAttribute('aria-expanded', String(panel.open && Number(control.dataset.player) === scoreHistoryPlayer));
  }
  if (!panel.open) return;

  const deals = [...(match.dealHistory ?? [])];
  if (game.phase === 'done') deals.push({ number: match.number, mode: game.mode, points: game.points });
  dealScoresTable.hidden = deals.length === 0;
  $('deal-scores-empty').hidden = deals.length > 0;
  dealScorecard.configure({
    categoryLabel: t('Rozdanie'),
    columns: seatNames.map((_, player) => ({
      label: playerName(player),
      truncateLabel: true,
      highlight: player === scoreHistoryPlayer
    })),
    categories: deals.map(deal => ({
      id: deal.number,
      label: deal.number + ' · ' + t(dealTitle(deal.mode))
    }))
  });
  dealScorecard.update({
    categories: deals.map(deal => {
      // Older sessions stored completed tricks with their signed points.
      const points = deal.points ?? (deal.tricks ?? []).reduce((totals, trick) => {
        totals[trick.taker] += trick.points;
        return totals;
      }, [0, 0, 0, 0]);
      return { id: deal.number, cells: points.map(score => ({ text: signedScore(score) })) };
    })
  });
}

function restartTraining() {
  if (!startSelectedGame(currentVariant())) {
    gameSaved = false;
    render();
  }
}

const newGameDialog = $('restart');
const updateNewGame = GamesChestNewGame.mount($('new-game-controls'), {
  startId: 'new-game',
  onStart: opener => openNewGameDialog(opener, false),
  dialog: newGameDialog,
  optionsId: 'pick-variant',
  onOptions: opener => openNewGameDialog(opener, true)
});
const refreshToolbar = GamesChestToolbar.mount(document.querySelector('.game-toolbar'));
const showNewGameDialog = GamesChestNewGameDialog.mount(newGameDialog, { sharedWindow: true });
const variantTabs = [$('choose-full-match'), $('choose-single-contract')];
const trainingDealerSelect = $('training-dealer');
const restartWarning = $('restart-warning');
let automaticTrainingDealer;
function selectedTrainingDealer() {
  return trainingDealerSelect.value === '' ? automaticTrainingDealer : Number(trainingDealerSelect.value);
}
function renderTrainingLeader() {
  $('training-opening-player').textContent = playerName(nextSeat(selectedTrainingDealer()));
}
function prepareTrainingDealer() {
  const previous = lastTrainingDealer();
  automaticTrainingDealer = nextTrainingDealer(previous);
  const mode = t(previous === undefined ? 'Losowo' : 'Kolejno');
  trainingDealerSelect.replaceChildren(new Option(`${mode} · ${playerName(automaticTrainingDealer)}`, ''),
    ...seatNames.map((_, seat) => new Option(playerName(seat), String(seat))));
  trainingDealerSelect.value = '';
  renderTrainingLeader();
}
trainingDealerSelect.onchange = renderTrainingLeader;

function showNewGameType(practice) {
  $('full-match-options').hidden = practice;
  $('single-contract-options').hidden = !practice;
  for (const [index, tab] of variantTabs.entries()) {
    const selected = Boolean(index) === practice;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
}
for (const [index, tab] of variantTabs.entries()) {
  tab.onclick = () => showNewGameType(Boolean(index));
  tab.onkeydown = event => {
    const destination = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    showNewGameType(Boolean(destination));
    variantTabs[destination].focus();
  };
}
function selectNewGameVariant(value) {
  newGameDialog.querySelector(`input[value="${value}"]`).checked = true;
}
function currentVariant() {
  return match.single ? 'single-' + match.single
    : formatOption({ 'match-format': match.cycle ? 'cycle' : match.format, 'include-puzzle': match.includePuzzle });
}
function needsRestartConfirmation() {
  const complete = game.phase === 'done' && match.number === matchLength(match)
    && (!match.cycle || match.cycle.results.length === cycleLength - 1);
  return started && !complete;
}
function openNewGameDialog(opener, chooseVariant) {
  const selection = currentVariant();
  const practice = selection.startsWith('single-');
  const confirm = needsRestartConfirmation();
  if (!chooseVariant && !confirm && startSelectedGame(selection)) return;

  $('variant-picker').hidden = !chooseVariant;
  newGameDialog.toggleAttribute('data-gc-dialog-fixed-height', chooseVariant);
  if (chooseVariant) prepareTrainingDealer();
  selectNewGameVariant(practice ? preferredVariant : selection);
  selectNewGameVariant(practice ? selection : 'single-no-tricks');
  showNewGameType(practice);
  restartWarning.hidden = !confirm;
  $('training-save-error').hidden = confirm || chooseVariant;
  clearTimeout(timer);
  showNewGameDialog({ opener, initialFocus: chooseVariant ? variantTabs[Number(practice)] : undefined });
}

$('new-game-form').onsubmit = event => {
  event.preventDefault();
  const group = $('single-contract-options').hidden ? 'full-variant' : 'single-variant';
  const chooseVariant = !$('variant-picker').hidden;
  const selection = chooseVariant ? new FormData(event.currentTarget).get(group) : currentVariant();
  const dealer = chooseVariant && group === 'single-variant' ? selectedTrainingDealer() : undefined;
  if (!startSelectedGame(selection, dealer)) $('training-save-error').hidden = false;
};
function startSelectedGame(selection, dealer) {
  const practice = selection.startsWith('single-');
  const session = practice ? freshSession(selection.slice(7), preferredVariant, dealer) : freshSession(null, selection);
  const saved = practice ? saveTraining(session)
    : write(gameKey, session) && (!match.single || write(trainingKey, { active: false, lastDealer: match.dealer }));
  if (!saved) return false;
  if (!practice) {
    preferredVariant = selection;
    optionsSaved = persistProfile(currentPreferences(), mergeProgress());
  }
  loadSession(session);
  gameSaved = true;
  if (newGameDialog.open) newGameDialog.close('start');
  render();
  return true;
}
newGameDialog.addEventListener('close', () => {
  if (newGameDialog.returnValue !== 'start') render();
});

const renderHelp = GamesChestHelpDialog.mount($('help'), {
  opener: $('help-button'),
  beforeOpen: () => {
    renderHelp({ heading: t('Jak grać'), closeLabel: t('Zamknij') });
  },
  restoreFocus: () => GamesChestToolbar.focus($('help-button')),
});

$('next-trick').onclick = () => {
  if (game.mode === 'puzzle' && game.phase === 'play' && game.turn === 0 && !$('auto-puzzle-pass').checked) {
    humanMove(() => playPuzzle(game));
  } else if (game.phase === 'review') update(() => advance(game));
  else if (game.phase === 'done' && match.number < matchLength(match)) {
    ({ match, game } = nextMatchDeal(match, game));
    scorecardOpen = undefined;
    applySavedScorecard();
    saveGame();
    render();
  } else if (game.phase === 'done' && match.cycle) startNextCyclePart();
  if ((game.phase === 'play' && game.turn === 0) || (game.phase === 'trump' && game.leader === 0)) {
    $('hand').querySelector('button:enabled')?.focus({ preventScroll: true });
  }
};
function applySavedScorecard() {
  if (historyPanel.active === 'trick-history') return;
  const open = scorecardOpen ?? game.phase === 'done';
  historyPanel.select(open ? 'scorecard' : undefined);
}

function setFullscreen(full) {
  const area = $('game-area');
  if (area.classList.toggle('game-fullscreen', full)) area.scrollTop = 0;
  document.body.toggleAttribute('data-gc-page-fullscreen', full);
  renderShell();
}
$('fullscreen').onclick = async () => {
  if (document.fullscreenElement === document.documentElement) {
    await document.exitFullscreen();
    return;
  }
  const full = !$('game-area').classList.contains('game-fullscreen');
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (full && !installed && document.fullscreenEnabled) {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      return;
    } catch {
      // Use the in-page layout when the browser denies fullscreen.
    }
  }
  setFullscreen(full);
};
document.addEventListener('fullscreenchange', event => {
  if (event.target === document.documentElement) {
    setFullscreen(document.fullscreenElement === document.documentElement);
  }
});
document.addEventListener('keydown', event => {
  if (!event.defaultPrevented && event.key === 'Escape' && !document.fullscreenElement && !document.querySelector('dialog[open]')) {
    setFullscreen(false);
  }
});
$('undo').onclick = () => restoreHistory(past, future);
$('redo').onclick = () => restoreHistory(future, past);
function saveOptions() {
  optionsSaved = persistProfile(currentPreferences(), mergeProgress());
  render();
}
$('settings-save-retry').onclick = saveOptions;

const previousBackupOptions = {
  'show-scores': value => typeof value === 'boolean',
  'show-history': value => typeof value === 'boolean'
};
const difficultyBackupOptions = {
  ...previousBackupOptions,
  difficulty: value => difficulties.includes(value)
};
const puzzleBackupOptions = {
  ...difficultyBackupOptions,
  'include-puzzle': value => typeof value === 'boolean'
};
const paceBackupOptions = {
  ...puzzleBackupOptions,
  'play-pace': value => Object.hasOwn(playPaces, value)
};
const liftBackupOptions = {
  ...paceBackupOptions,
  'lift-playable': value => typeof value === 'boolean'
};
const legacyBackupOptions = {
  ...liftBackupOptions,
  'show-trick-history': value => typeof value === 'boolean'
};
const formatBackupOptions = {
  ...legacyBackupOptions,
  'match-format': value => ['robbers', 'classic', 'cycle'].includes(value)
};
const puzzlePassBackupOptions = {
  ...formatBackupOptions,
  'auto-puzzle-pass': value => typeof value === 'boolean'
};
const backupSchema = {
  game: 'kierki',
  languages,
  options: { ...puzzlePassBackupOptions, 'lock-avatar-editing': value => typeof value === 'boolean' },
  validProgress(progress) {
    if (!progress || Object.keys(progress).length !== 2 || !Object.hasOwn(progress, 'results')
      || !Array.isArray(progress.unlockedThemes) || new Set(progress.unlockedThemes).size !== progress.unlockedThemes.length
      || !progress.unlockedThemes.every(id => id === 'ukraine' || Object.hasOwn(themeRewards, id))) return false;
    const records = progress.results;
    return records && typeof records === 'object' && !Array.isArray(records)
      && Object.entries(records).every(([id, outcome]) => id.length > 0 && id.length <= 200 && (typeof outcome === 'string' ? outcome === 'loss' || isCompleted(outcome) : validPointsRecord(outcome)));
  }
};
function parseBackup(text) {
  const optionSchemas = [backupSchema.options, puzzlePassBackupOptions, formatBackupOptions, legacyBackupOptions, liftBackupOptions, paceBackupOptions, puzzleBackupOptions, difficultyBackupOptions, previousBackupOptions];
  for (const options of optionSchemas) {
    try {
      const candidate = GamesChestBackup.parse(text, { ...backupSchema, options });
      candidate.preferences.difficulty ??= $('difficulty').value;
      candidate.preferences['include-puzzle'] ??= includesPuzzle();
      candidate.preferences['match-format'] ??= 'robbers';
      candidate.preferences['play-pace'] ??= $('play-pace').value;
      candidate.preferences['lift-playable'] ??= $('lift-playable').checked;
      candidate.preferences['show-trick-history'] ??= $('show-trick-history').checked;
      candidate.preferences['auto-puzzle-pass'] ??= false;
      candidate.preferences['lock-avatar-editing'] ??= $('lock-avatar-editing').checked;
      return candidate;
    } catch (error) {
      if (error.code !== 'invalid' || options === previousBackupOptions) throw error;
    }
  }
}
let backupNotice;
let pendingBackup;
let importGeneration = 0;
const transferCopy = () => progressTransferStrings[$('language').value] ?? progressTransferStrings.en;
const transferErrors = () => preferencesTransferStrings[$('language').value] ?? preferencesTransferStrings.en;
const errorLabels = { locked: 6, unavailable: 7, invalid: 8, game: 9, version: 10, read: 11, write: 12, export: 13 };

function renderBackup() {
  const copy = transferCopy();
  backupControls.status.textContent = (backupNotice ?? []).map(code => code === 'success'
    ? copy[4] : transferErrors()[errorLabels[code] ?? errorLabels.invalid]).join(' ');
}

const backupDialog = $('confirm-progress');
const openBackupConfirmation = GamesChestDialogWindow.mountConfirmation(backupDialog, {
  beforeConfirm: restoreBackup,
});

function showImport(candidate) {
  const copy = transferCopy();
  const merged = mergeProgress(candidate.progress);
  pendingBackup = candidate;
  $('progress-import-description').textContent = copy[6];
  $('progress-import-stats').textContent = copy[12] + ': ' + [
    t('Ukończone partie') + ' ' + completedCount(results) + ' / ' + completedCount(merged.results),
    copy[11] + ' ' + earnedThemes(results, unlockedThemes).length + ' / ' + merged.unlockedThemes.length
  ].join(' · ');
  $('cancel-progress').textContent = copy[7];
  $('restore-progress').textContent = copy[8];
  $('progress-import-error').hidden = true;
  openBackupConfirmation({ opener: backupControls.importButton, heading: copy[5], closeLabel: t('Zamknij') });
}

backupControls.exportButton.onclick = () => {
  try {
    const text = GamesChestBackup.stringify(currentPreferences(), mergeProgress(), backupSchema);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = 'kierki-backup.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
    backupNotice = undefined;
  } catch { backupNotice = ['export']; }
  renderBackup();
};
backupControls.importButton.onclick = () => backupControls.file.click();
backupControls.file.onchange = async ({ currentTarget: input }) => {
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  const generation = ++importGeneration;
  backupNotice = undefined;
  renderBackup();
  try {
    if (file.size > GamesChestBackup.maxBytes) throw Object.assign(Error(), { code: 'invalid' });
    let text;
    try { text = await file.text(); } catch { throw Object.assign(Error(), { code: 'read' }); }
    if (generation !== importGeneration || !$('options').open) return;
    showImport(parseBackup(text));
  } catch (error) {
    if (generation !== importGeneration || !$('options').open) return;
    backupNotice = [error.code];
    renderBackup();
  }
};
$('options').addEventListener('close', () => {
  importGeneration++;
  if (backupDialog.open) backupDialog.close();
});
backupDialog.addEventListener('close', () => {
  pendingBackup = undefined;
  if (backupDialog.returnValue === 'confirm') render();
});
function restoreBackup() {
  if (!pendingBackup) return false;
  const progress = mergeProgress(pendingBackup.progress);
  const imported = GamesChestPreferences.resolveTheme(pendingBackup.preferences, theme,
    id => Object.hasOwn(themes, id), id => !Object.hasOwn(themeRewards, id) || progress.unlockedThemes.includes(id));
  if (!persistProfile(imported.preferences, progress)) {
    $('progress-import-error').textContent = transferErrors()[errorLabels.write];
    $('progress-import-error').hidden = false;
    $('progress-import-error').scrollIntoView({ block: 'nearest' });
    return false;
  }
  const preferences = imported.preferences;
  for (const id of optionIds) optionInput(id).checked = preferences[id];
  $('language').value = preferences.language;
  $('difficulty').value = preferences.difficulty;
  $('play-pace').value = preferences['play-pace'];
  preferredVariant = formatOption(preferences);
  contrast = preferences.contrast;
  theme = preferences.theme;
  saveGame();
  optionsSaved = true;
  backupNotice = ['success', ...(imported.skipped ? [imported.skipped] : [])];
  return true;
}
for (const id of optionIds) {
  if (id !== 'show-history') optionInput(id).onchange = saveOptions;
}
$('language').onchange = saveOptions;
$('difficulty').onchange = saveOptions;
$('play-pace').onchange = saveOptions;
const updateThemeTrigger = GamesChestThemeGallery.mountTrigger($('theme'), { dialog: $('theme-gallery'), open: openGallery });
$('contrast').onclick = () => { contrast = !contrast; saveOptions(); };
migrateThemes();
migrateAchievementRewards();
saveGame();
render();
introduction = GamesChestWelcome.mount({
  game: 'kierki',
  destination: settingsDialog.querySelector('.settings-body'),
  getTitle: language => translate('Wprowadzenie do Kierek', language),
  getContent: language => {
    const content = $('welcome-content').content.cloneNode(true);
    for (const element of content.querySelectorAll('[data-t]')) {
      element.textContent = translate(element.dataset.t, language);
      element.removeAttribute('data-t');
    }
    return content;
  },
  showTips: false,
  onOpen: () => clearTimeout(timer),
  onClose: render,
});
