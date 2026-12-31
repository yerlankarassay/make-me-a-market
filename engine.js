// Game maths: dealing, fair value, bots and settlement. No page code, so it runs in Node too.
(function (root) {
  const RANK = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const name = r => RANK[r] || String(r);
  const red = c => c.s === 1 || c.s === 2; // suits: 0 spades, 1 hearts, 2 diamonds, 3 clubs

  // Pass a seeded rng to replay the same game (for tests, or a daily challenge later).
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, a) => a[int(r, 0, a.length - 1)];
  const norm = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const shuffle = (r, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = int(r, 0, i);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sum = a => a.reduce((x, y) => x + y, 0);

  // To add an event: keep() filters the deck, value() changes what a card pays,
  // cards sets how many are dealt, bonus is added to the total. All are optional.
  const EVENTS = [
    () => ({ text: 'Only cards worth 10 or more', keep: c => c.r >= 10 }),
    () => ({ text: 'Only cards worth 7 or less', keep: c => c.r <= 7 }),
    () => ({ text: 'Only even cards', keep: c => c.r % 2 === 0 }),
    () => ({ text: 'Only odd cards', keep: c => c.r % 2 === 1 }),
    () => ({ text: 'Only red cards', keep: red }),
    () => ({ text: 'Only black cards', keep: c => !red(c) }),
    () => ({ text: 'No jacks, queens or kings', keep: c => c.r < 11 || c.r === 14 }),
    () => ({ text: 'Aces are worth 1', value: c => c.r === 14 ? 1 : c.r }),
    () => ({ text: 'Red cards pay double', value: c => red(c) ? c.r * 2 : c.r }),
    () => ({ text: 'A fourth card is dealt', cards: 4 }),
    () => ({ text: '10 is added to the total', bonus: 10 }),
    r => { const k = int(r, 2, 14), v = pick(r, [0, 20]); return { text: `Every ${name(k)} is worth ${v}`, value: c => c.r === k ? v : c.r }; }
  ];

  const fullDeck = () => [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].flatMap(r => [0, 1, 2, 3].map(s => ({ r, s })));

  function deal(r, event) {
    const e = event || {}, n = e.cards || 3;
    let deck = fullDeck(); if (e.keep) deck = deck.filter(e.keep);
    deck = shuffle(r, deck).map(c => ({ ...c, v: e.value ? e.value(c) : c.r }));
    const usual = sum(deck.map(c => c.v)) / deck.length; // average card before any are seen, such as 8
    const cards = deck.slice(0, n), up = Math.min(n - 1, pick(r, [0, 1, 1, 2, 2]));
    cards.forEach((c, i) => c.up = i < up);
    // Everything not face up could still be a hidden card.
    const rest = deck.slice(up).map(c => c.v).sort((a, b) => a - b), k = n - up, base = sum(cards.slice(0, up).map(c => c.v)) + (e.bonus || 0);
    return { cards, event: e.text || '', bonus: e.bonus || 0, hidden: k, average: sum(rest) / rest.length, fair: base + k * sum(rest) / rest.length, quick: base + k * usual, low: base + sum(rest.slice(0, k)), high: base + sum(rest.slice(-k)), total: sum(cards.map(c => c.v)) + (e.bonus || 0) };
  }

  // sd is how far off a bot's estimate tends to be, margin is the edge it wants, size its order range.
  const BOTS = [
    { name: 'Ada', sd: 1.2, margin: 1.2, size: [2, 6] },
    { name: 'Moss', sd: .6, margin: .5, size: [3, 9] },
    { name: 'Kit', sd: 2.4, margin: 0, size: [5, 14] }
  ];
  function botQuote(r, h, b) { const w = int(r, 1, 6), bid = Math.max(1, Math.round(h.fair + norm(r) * (1 + b.sd) - w / 2)); return { bid, ask: bid + w }; }
  function botOrder(r, h, b, q) {
    const est = h.fair + norm(r) * b.sd * Math.sqrt(h.hidden / 2), units = int(r, ...b.size);
    if (est > q.ask + b.margin) return { side: 1, units };
    if (est < q.bid - b.margin) return { side: -1, units };
    return r() < .15 ? { side: r() < .5 ? 1 : -1, units: Math.ceil(units / 3) } : { side: 0, units: 0 };
  }

  // The most you can trade: a buy must be affordable, a sell must survive the highest total.
  const maxBuy = (cash, q) => Math.max(0, Math.floor(cash / q.ask));
  const maxSell = (cash, q, h) => Math.max(0, Math.floor(cash / Math.max(1, h.high - q.bid)));

  // trades are { buyer, seller, units, price }. Returns each player's profit; it always sums to zero.
  function settle(trades, total, players = 4) { const p = Array(players).fill(0); trades.forEach(t => { p[t.buyer] += t.units * (total - t.price); p[t.seller] += t.units * (t.price - total); }); return p; }

  const api = { rng, int, pick, norm, shuffle, name, red, EVENTS, BOTS, deal, botQuote, botOrder, maxBuy, maxSell, settle };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : this);
