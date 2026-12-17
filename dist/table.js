import { createCardTableSeat } from './vendor/games-chest-ui/card-table.js';
import { suits, suit, rank } from './engine.js?v=training-contracts-2';
import { rankLabel } from './locale.js?v=1.30.0';

export const positions = ['south', 'west', 'north', 'east'];

export function playingCard(id, language, label) {
  const value = rank(id);
  return { id, rank: String(rankLabel(value, 'en')), suit: suit(id), index: String(rankLabel(value, language)), label };
}

// Reserve space for two complete faces and eleven exposed indices. A lone
// eight is centred. A terminal eight stays flush against the opposing stack.
const endHeight = 14;
const step = (100 - 2 * endHeight) / 11;
const edge = 50 + step / 2;
// Each exposed index occupies roughly one fifth of its face. Limit the
// hidden part to the overlap with its neighbour, so it cannot protrude
// past a compact end card.
const coveredHeight = 5 * step;
const centre = (100 - endHeight) / 2;
function topOf(value, { low, high }) {
  const height = value === low || value === high ? endHeight : coveredHeight;
  if (value > 8) return 100 - edge - height - step * (value - 9);
  if (value < 8) return edge + step * (7 - value);
  if (low === high) return centre;
  if (low === 8) return 100 - edge;
  if (high === 8) return edge - height;
  return (100 - height) / 2;
}

export function puzzleColumns(game, legal, card, suitName) {
  const columns = document.createElement('div');
  columns.className = 'puzzle-columns';
  for (const [i, color] of suits.entries()) {
    const column = document.createElement('div');
    column.className = 'puzzle-column';
    column.setAttribute('role', 'group');
    column.setAttribute('aria-label', suitName(color));
    columns.append(column);
    const id = value => i * 13 + value - 2;
    const range = game.rows[color];
    function hint(value, top, size) {
      const target = document.createElement('span');
      const available = legal.includes(id(value));
      const data = card(id(value));
      target.className = 'puzzle-hint';
      target.classList.toggle('available', available);
      target.textContent = data.index + color;
      target.style.top = top + '%';
      target.style.height = size + '%';
      target.style.setProperty('--hint-size', (size - 1) + 'cqh');
      target.setAttribute('aria-hidden', 'true');
      column.append(target);
    }
    if (!range) {
      hint(8, centre, endHeight);
      continue;
    }
    const { low, high } = range;
    for (let value = high; value >= low; value--) {
      const data = card(id(value));
      const end = value === low || value === high;
      const face = end ? GamesChestPlayingCard.face(data, 'mini')
        : GamesChestPlayingCard.face(data, 'full', { band: value > 8 ? 'bottom' : value < 8 ? 'top' : 'center' });
      face.dataset.card = data.id;
      face.style.height = (end ? endHeight : coveredHeight) + '%';
      face.style.top = topOf(value, range) + '%';
      if (!end && value !== 8) {
        face.style.clipPath = value > 8 ? 'inset(60% 0 0)' : 'inset(0 0 60%)';
      }
      face.style.zIndex = end ? 8 : Math.abs(value - 8);
      face.classList.toggle('puzzle-last-card', game.lastMove?.card === data.id);
      column.append(face);
    }
    // A hint fits only in the free space beyond the last rank, including 2/A.
    if (high < 14 && legal.includes(id(high + 1))) {
      const room = topOf(high, range);
      const size = Math.min(10, room - .6);
      hint(high + 1, room - size - .6, size);
    }
    if (low > 2 && legal.includes(id(low - 1))) {
      const top = topOf(low, range) + endHeight + .6;
      hint(low - 1, top, Math.min(10, 100 - top));
    }
  }
  return columns;
}

function puzzleSeat(game, player, card, t) {
  const place = game.finishOrder.indexOf(player) + 1;
  const count = game.hands[player].length;
  const latest = game.lastMove?.player === player;
  const previous = latest ? game.lastMove.card : game.lastMoves?.[player];
  let move;
  if (game.phase !== 'done' && (player !== 0 || latest && previous === null)) {
    if (previous === null) move = { type: 'pass', label: t('Pas') };
    else if (previous !== undefined) {
      const data = card(previous);
      move = { type: 'card', label: data.index + data.suit, suit: data.suit };
    }
  }
  return {
    move, value: place ? place + '.' : count, showCount: !place, winner: place === 1,
    valueLabel: place ? t('Miejsce {place}', place) : t('Karty: {count}', count)
  };
}

export function renderTable({ game, names, avatar, card, suitName, legal, showScores, t }) {
  const places = document.getElementById('places');
  const middle = document.getElementById('middle');
  const focused = places.contains(document.activeElement) && document.activeElement.id;
  const puzzle = game.mode === 'puzzle';
  const result = game.phase === 'review' ? game.tricks.at(-1) : null;
  const collected = result ? game.tricks.slice(0, -1) : game.tricks;
  for (const seat of places.querySelectorAll('[data-gc-card-seat]')) seat.remove();
  for (const [player, name] of names.entries()) {
    const count = collected.filter(trick => trick.taker === player).length;
    const winner = result?.taker === player;
    const info = puzzle ? puzzleSeat(game, player, card, t) : {
      winner, value: count, showCount: true, valueLabel: t('Liczba wziętych lew') + ': ' + count,
      status: winner && showScores ? (result.points > 0 ? '+' : '') + result.points + ' ' + t('pkt') : undefined
    };
    places.append(createCardTableSeat({
      place: positions[player], avatar: avatar(player), name, ...info,
      cards: player && game.phase !== 'done' ? Math.min(7, game.hands[player].length) : 0,
      active: game.phase === 'play' && game.turn === player
    }));
  }
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  const scene = puzzle ? puzzleColumns(game, legal, card, suitName) : document.createElement('div');
  if (!puzzle) {
    GamesChestCardTrick.render(scene, game.trick.map(({ player, card: id }) => {
      const face = card(id);
      return { place: positions[player], winner: result?.taker === player,
        card: { ...face, label: names[player] + ': ' + face.label } };
    }), { seats: 4 });
  }
  scene.id = 'middle';
  middle.replaceWith(scene);
}
