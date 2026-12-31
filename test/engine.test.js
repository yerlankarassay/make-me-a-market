const test = require('node:test'), assert = require('node:assert'), E = require('../engine.js');
const r = E.rng(7), games = ['cards', 'dice'];
const sets = g => [[], ...E.EVENTS[g].map(e => [e]), ...E.EVENTS[g].filter(e => !E.adds(e)).flatMap(e => E.EVENTS[g].filter(E.adds).map(a => [e, a]))];
test('fair value matches the average total for every event and pair of events', () => {
  for (const g of games) for (const ev of sets(g)) {
    let d = 0, z = 0; const n = 12000, label = g + ': ' + ev.map(e => e.text).join(' + ');
    for (let i = 0; i < n; i++) { const h = E.deal(r, ev, g), x = h.total - h.fair; d += x; z += x * x; assert.ok(h.total >= h.low && h.total <= h.high, label); }
    assert.ok(Math.abs(d / n) < 4.5 * Math.sqrt(z) / n, `${label}: bias ${d / n}`);
  }
});
test('every average is a whole or half number, so no calculator is needed', () => { for (const g of games) for (const ev of sets(g)) { const u = E.deal(r, ev, g).usual; assert.ok(Number.isInteger(u * 2), `${ev.map(e => e.text)}: ${u}`); } });
test('at least one is always hidden', () => { for (const g of games) for (let i = 0; i < 2000; i++) assert.ok(E.deal(r, [], g).cards.some(c => !c.up)); });
test('settlement is zero-sum and signed correctly', () => {
  const p = E.settle([{ buyer: 1, seller: 0, units: 10, price: 26 }, { buyer: 0, seller: 2, units: 5, price: 22 }], 29);
  assert.equal(p[0], 5); assert.equal(p.reduce((a, b) => a + b), 0);
});
test('an order at the limit never takes cash below zero', () => {
  for (const g of games) for (let i = 0; i < 10000; i++) { const h = E.deal(r, E.pick(r, sets(g)), g), q = E.botQuote(r, h, E.pick(r, E.BOTS)); assert.ok(500 + E.maxBuy(500, q) * (h.total - q.ask) >= 0); assert.ok(500 + E.maxSell(500, q, h) * (q.bid - h.total) >= 0); }
});
test('an ace showing is 30 by the quick estimate and 29.8 exactly', () => {
  for (let i = 0; i < 5000; i++) { const h = E.deal(r), up = h.cards.filter(c => c.up); if (up.length === 1 && up[0].r === 14) { assert.equal(h.quick, 30); assert.equal(h.fair.toFixed(1), '29.8'); } }
});
test('dice have no memory, so quick and exact always agree', () => { for (let i = 0; i < 3000; i++) { const h = E.deal(r, [], 'dice'); assert.ok(Math.abs(h.quick - h.fair) < 1e-9); } });
test('a daily seed gives everyone the same rounds, and days differ', () => {
  const day = s => JSON.stringify(Array.from({ length: 8 }, (_, k) => E.plan(s, k)));
  assert.equal(day('daily-1'), day('daily-1')); assert.notEqual(day('daily-1'), day('daily-2'));
});
test('you make the market in a quarter of rounds, easy has no events, and only hard has two', () => {
  const most = { easy: 0, medium: 0, hard: 0 };
  for (const l in E.LEVELS) for (let s = 0; s < 300; s++) { let mine = 0; for (let k = 0; k < 8; k++) { const p = E.plan(s, k, 'cards', l); mine += !p.maker; most[l] = Math.max(most[l], p.h.events.length); if (!k) assert.equal(p.h.events.length, 0); } assert.equal(mine, 2); }
  assert.deepEqual(most, { easy: 0, medium: 1, hard: 2 });
});
