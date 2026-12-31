const test = require('node:test'), assert = require('node:assert'), E = require('../engine.js');
const r = E.rng(7);
test('fair value matches the average total for every event', () => {
  for (const make of [() => null, ...E.EVENTS]) {
    let d = 0, z = 0; const n = 40000, text = (make(r) || {}).text || 'no event';
    for (let i = 0; i < n; i++) { const h = E.deal(r, make(r)), x = h.total - h.fair; d += x; z += x * x; assert.ok(h.total >= h.low && h.total <= h.high, text); }
    assert.ok(Math.abs(d / n) < 4.5 * Math.sqrt(z) / n, `${text}: bias ${d / n}`);
  }
});
test('at least one card is always hidden', () => { for (let i = 0; i < 2000; i++) assert.ok(E.deal(r, E.pick(r, E.EVENTS)(r)).cards.some(c => !c.up)); });
test('settlement is zero-sum and signed correctly', () => {
  const p = E.settle([{ buyer: 1, seller: 0, units: 10, price: 26 }, { buyer: 0, seller: 2, units: 5, price: 22 }], 29);
  assert.equal(p[0], 5); assert.equal(p.reduce((a, b) => a + b), 0);
});
test('an order at the limit never takes cash below zero', () => {
  for (let i = 0; i < 20000; i++) { const h = E.deal(r, E.pick(r, E.EVENTS)(r)), q = E.botQuote(r, h, E.pick(r, E.BOTS)); assert.ok(500 + E.maxBuy(500, q) * (h.total - q.ask) >= 0); assert.ok(500 + E.maxSell(500, q, h) * (q.bid - h.total) >= 0); }
});
test('the same seed deals the same cards', () => assert.deepEqual(E.deal(E.rng(3)), E.deal(E.rng(3))));
test('an ace showing is 30 by the quick estimate and 29.8 exactly', () => {
  for (let i = 0; i < 5000; i++) { const h = E.deal(r), up = h.cards.filter(c => c.up); if (up.length === 1 && up[0].r === 14) { assert.equal(h.quick, 30); assert.equal(h.fair.toFixed(1), '29.8'); } }
});
