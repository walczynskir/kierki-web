import { advance, cardPenalty, legalCards, play, rank, suit, trickPoints, winner } from './engine.js?v=training-contracts-2';

// Count ranks still with opponents, without assigning cards to individual seats.
function outside(card, choices, played) {
  const start = card - rank(card) + 2;
  let lower = 0, higher = 0;
  for (let other = start; other < start + 13; other++) {
    if (played[other] || choices.includes(other)) continue;
    if (other < card) lower++;
    else higher++;
  }
  return { lower, higher };
}

function lead(choices, played, number) {
  const critical = number === 6;
  let best, lowest = Infinity;
  for (const card of choices) {
    const { lower, higher } = outside(card, choices, played);
    const forced = higher === 0;
    const risk = forced ? 1 : lower / (lower + higher);
    const length = choices.reduce((n, c) => n + (suit(c) === suit(card)), 0);
    const cost = risk * (critical ? 100 : 12) + (critical ? 0 : length)
      + (forced ? cardPenalty(card) : -rank(card) / 20);
    if (cost < lowest) {
      lowest = cost;
      best = card;
    }
  }
  return best;
}

// A small preference in close simulations, never a requirement to take a trick.
// Cash a master cheaply while retaining a way out. Before tricks 6 and 13
// a low return can guarantee that another player takes the extra nine points.
function preference(view, played, card) {
  if (!view.trick.length) return 0;
  const top = winner(view.trick, null).card;
  if (suit(card) !== suit(top)) return cardPenalty(card) / 4;
  if (card < top || view.trick.length !== 3) return 0;
  const number = view.tricks.length + 1;
  const points = -trickPoints('robber', [...view.trick, { card, player: view.turn }], number);
  if (points > 5) return 0;
  const rest = view.hand.filter(c => c !== card);
  const exits = legalCards({ phase: 'play', mode: 'robber', turn: 0, hands: [rest], trick: [] });
  const exit = exits.some(c => {
    const { lower, higher } = outside(c, view.hand, played);
    return higher && (!lower || number === 12);
  });
  if (!exit) return 0;
  if (number === 5 || number === 12) return 3;
  const master = outside(card, view.hand, played).higher === 0;
  return master && view.legal.some(c => c < top) ? 2 : 0;
}

function continuation(game, played) {
  const choices = legalCards(game);
  if (choices.length === 1) return choices[0];
  const number = game.tricks.length + 1;
  if (!game.trick.length) return lead(choices, played, number);
  const top = winner(game.trick, null).card;
  if (suit(choices[0]) !== suit(top)) {
    const danger = card => rank(card) + cardPenalty(card);
    return choices.reduce((a, b) => danger(b) > danger(a) ? b : a);
  }
  let under, over;
  for (const card of choices) {
    if (card < top) {
      if (under === undefined || card > under) under = card;
    } else if (over === undefined || cardPenalty(card) < cardPenalty(over)
      || (cardPenalty(card) === cardPenalty(over) && card > over)) over = card;
  }
  return under ?? over;
}

export function robberValue(view) {
  const visible = new Uint8Array(52);
  for (const trick of [...view.tricks, view.trick]) {
    for (const { card } of trick) visible[card] = 1;
  }
  const bias = new Map(view.legal.map(card => [card, preference(view, visible, card)]));
  // Past points are constant across options. Every
  // candidate uses the same sampled deals and the engine's actual rules.
  return (hands, card) => {
    const adjustment = bias.get(card);
    const played = visible.slice();
    const game = {
      mode: 'robber', phase: 'play', trump: null, turn: view.turn,
      hands: hands.map(hand => hand.slice()), trick: view.trick.slice(),
      tricks: Array(view.tricks.length), points: [0, 0, 0, 0]
    };
    let risk = 0;
    for (;;) {
      if (!play(game, card)) throw new Error('Illegal simulated Robber move');
      played[card] = 1;
      if (game.phase === 'review') {
        // In otherwise close lines, avoid relying on a narrow escape in the
        // two tricks with a surcharge. This affects decisions, not scoring.
        if (game.turn === view.turn && (game.tricks.length === 6 || game.tricks.length === 13)) risk += 2;
        advance(game);
        if (game.phase === 'done') return game.points[view.turn] + adjustment - risk;
      }
      card = continuation(game, played);
    }
  };
}
