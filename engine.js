// Game maths: dealing, events, fair value, bots and settlement. No page code, so it runs in Node too.
(function (root) {
  const RANK = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const name = r => RANK[r] || String(r);
  const red = c => c.s === 1 || c.s === 2; // suits: 0 spades, 1 hearts, 2 diamonds, 3 clubs

  // ---------- Random numbers ----------
  // Every game runs from a seed, so the same seed always gives the same game.
  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return (h ^ h >>> 13) >>> 0; };
  const from = (...parts) => rng(hash(parts.join(':')));
  const int = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = (r, a) => a[int(r, 0, a.length - 1)];
  const norm = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const shuffle = (r, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = int(r, 0, i);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sum = a => a.reduce((x, y) => x + y, 0);

  // ---------- Events ----------
  // keep() filters the deck or the die faces, value() changes what one pays,
  // more deals an extra one, bonus is added to the total.
  // Every event must leave the average at a whole or half number, so it can be done in your head. The tests check this.
  const EVENTS = {
    cards: [
      { text: 'Only cards worth 10 or more', keep: c => c.r >= 10 },       // 12
      { text: 'Only cards worth 10 or less', keep: c => c.r <= 10 },       // 6
      { text: 'Only cards worth 7 or less', keep: c => c.r <= 7 },         // 4.5
      { text: 'Only cards worth 6 or more', keep: c => c.r >= 6 },         // 10
      { text: 'Only even cards', keep: c => c.r % 2 === 0 },               // 8
      { text: 'Only odd cards', keep: c => c.r % 2 === 1 },                // 8
      { text: 'Only red cards', keep: red },                               // 8
      { text: 'Only black cards', keep: c => !red(c) },                    // 8
      { text: 'Aces are worth 1', value: c => c.r === 14 ? 1 : c.r },      // 7
      { text: 'Kings are worth 0', value: c => c.r === 13 ? 0 : c.r },     // 7
      { text: 'Sevens are worth 20', value: c => c.r === 7 ? 20 : c.r },   // 9
      { text: 'Red cards pay double', value: c => red(c) ? c.r * 2 : c.r },// 12
      { text: 'A fourth card is dealt', more: 1 },
      { text: '10 is added to the total', bonus: 10 }
    ],
    dice: [
      { text: 'Dice only land on even numbers', keep: c => c.r % 2 === 0 },// 4
      { text: 'Dice only land on odd numbers', keep: c => c.r % 2 === 1 }, // 3
      { text: 'Dice never land on 6', keep: c => c.r < 6 },                // 3
      { text: 'Dice never land on 1', keep: c => c.r > 1 },                // 4
      { text: 'Sixes are worth 0', value: c => c.r === 6 ? 0 : c.r },      // 2.5
      { text: 'Sixes are worth 12', value: c => c.r === 6 ? 12 : c.r },    // 4.5
      { text: 'Every die pays double', value: c => c.r * 2 },              // 7
      { text: 'A fourth die is rolled', more: 1 },
      { text: '5 is added to the total', bonus: 5 }
    ]
  };
  const adds = e => !!(e.more || e.bonus);

  // ---------- Levels ----------
  // events is the chance of one each round after the first, two the chance that it's joined by a second.
  // quotes scales how far bot prices sit from fair, orders how badly bots misjudge yours.
  const LEVELS = {
    easy: { name: 'Easy', time: 30, events: 0, two: 0, quotes: 1.4, orders: 1.6, feedback: true },
    medium: { name: 'Intermediate', time: 20, events: .6, two: 0, quotes: 1, orders: 1, feedback: true },
    hard: { name: 'Hard', time: 15, events: .8, two: .3, quotes: .8, orders: .5, feedback: false }
  };
  // Dice totals move less than cards, so prices are tighter and orders bigger.
  const GAMES = { cards: { count: 3, scale: 1, wide: 6, size: 1 }, dice: { count: 3, scale: .55, wide: 3, size: 2 } };

  // ---------- Dealing ----------
  function deal(r, events = [], game = 'cards') {
    const G = GAMES[game], n = G.count + sum(events.map(e => e.more || 0)), bonus = sum(events.map(e => e.bonus || 0));
    let pool = game === 'dice' ? [1, 2, 3, 4, 5, 6].map(f => ({ r: f })) : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].flatMap(f => [0, 1, 2, 3].map(s => ({ r: f, s })));
    events.forEach(e => { if (e.keep) pool = pool.filter(e.keep); });
    const worth = events.find(e => e.value); pool = pool.map(c => ({ ...c, v: worth ? worth.value(c) : c.r }));
    const usual = sum(pool.map(c => c.v)) / pool.length; // the average before any are seen, such as 8 or 3.5
    const drawn = game === 'dice' ? Array.from({ length: n }, () => ({ ...pick(r, pool) })) : shuffle(r, pool).slice(0, n);
    const up = Math.min(n - 1, pick(r, [0, 1, 1, 2, 2])), k = n - up;
    const cards = drawn.map((c, i) => ({ ...c, up: i < up })), seen = drawn.slice(0, up), base = sum(seen.map(c => c.v)) + bonus;
    // Cards you can see have left the deck, which shifts the exact average slightly. Dice have no memory.
    const rest = (game === 'dice' ? pool : pool.filter(c => !seen.includes(c))).map(c => c.v).sort((a, b) => a - b);
    const mean = sum(rest) / rest.length, ends = game === 'dice' ? [k * rest[0], k * rest[rest.length - 1]] : [sum(rest.slice(0, k)), sum(rest.slice(-k))];
    return { game, cards, events: events.map(e => e.text), bonus, hidden: k, usual, quick: base + k * usual, fair: base + k * mean, low: base + ends[0], high: base + ends[1], total: base + sum(drawn.slice(up).map(c => c.v)), scale: G.scale, wide: G.wide, size: G.size };
  }

  // ---------- Bots ----------
  // They see only what you see. sd is how far off an estimate tends to be, margin is the edge a bot wants.
  const BOTS = [
    { name: 'Ada', sd: 1.2, margin: 1.2, size: [2, 5] },
    { name: 'Moss', sd: .6, margin: .5, size: [5, 10] },
    { name: 'Kit', sd: 2.4, margin: 0, size: [5, 10, 15] }
  ];
  function botQuote(r, h, b, L = LEVELS.medium) { const w = int(r, 1, h.wide), bid = Math.max(1, Math.round(h.fair + norm(r) * (1 + b.sd) * h.scale * L.quotes - w / 2)); return { bid, ask: bid + w }; }
  function botOrder(r, h, b, q, L = LEVELS.medium) {
    const est = h.fair + norm(r) * b.sd * h.scale * L.orders * Math.sqrt(h.hidden / 2), units = pick(r, b.size) * h.size, m = b.margin * h.scale;
    if (est > q.ask + m) return { side: 1, units };
    if (est < q.bid - m) return { side: -1, units };
    return r() < .15 ? { side: r() < .5 ? 1 : -1, units: b.size[0] * h.size } : { side: 0, units: 0 };
  }

  // ---------- A round ----------
  // Depends only on the seed and the round number, never on what the player did before.
  function plan(seed, k, game = 'cards', level = 'medium') {
    const L = LEVELS[level], r = from(seed, k), all = shuffle(from(seed, 'events'), EVENTS[game]), maker = (k + int(from(seed, 'seat'), 0, 3)) % 4, events = [];
    if (k > 0 && r() < L.events) { const e = all[k % all.length]; events.push(e); if (r() < L.two && !adds(e)) events.push(pick(r, all.filter(adds))); }
    const h = deal(r, events, game);
    return { h, maker, quote: maker ? botQuote(r, h, BOTS[maker - 1], L) : null };
  }
  const order = (seed, k, i, h, q, level) => botOrder(from(seed, k, 'bot', i), h, BOTS[i - 1], q, LEVELS[level]);

  // ---------- Money ----------
  // The most you can trade: a buy must be affordable, a sell must survive the highest total.
  const maxBuy = (cash, q) => Math.max(0, Math.floor(cash / q.ask));
  const maxSell = (cash, q, h) => Math.max(0, Math.floor(cash / Math.max(1, h.high - q.bid)));
  // trades are { buyer, seller, units, price }. Returns each player's profit; it always sums to zero.
  function settle(trades, total, players = 4) { const p = Array(players).fill(0); trades.forEach(t => { p[t.buyer] += t.units * (total - t.price); p[t.seller] += t.units * (t.price - total); }); return p; }

  const api = { rng, hash, int, pick, name, red, EVENTS, LEVELS, GAMES, BOTS, adds, deal, botQuote, botOrder, plan, order, maxBuy, maxSell, settle };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : this);
