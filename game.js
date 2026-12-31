{
  const $ = (s, el = document) => el.querySelector(s), E = Engine, r = Math.random;
  const dock = $('#dock'), seats = $('#seats'), cardsEl = $('#cards'), totalEl = $('#total'), eventEl = $('#event');
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('mmam.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('mmam.' + k, JSON.stringify(v)); } catch { } } };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const signed = (x, d = 0) => (Math.abs(x) < .05 ? '' : x > 0 ? '+' : '−') + Math.abs(x).toFixed(d);
  const opts = { game: 'cards', level: 'medium', long: false, own: false, calm: false, ...store.get('opts2', {}) };
  let g = null, keys = null, run = 0, frame = 0, sound = store.get('sound', true), chip = 1;
  const plain = x => x.toFixed(1).replace('.0', '');

  // ---------- Daily challenge: day 1 was 31 December 2026, by the player's own calendar ----------
  const today = () => { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 31)) / 864e5) + 1; };
  const daily = () => { const d = store.get('daily', {}); return d.day === today() ? d : { day: today(), log: [], cash: [500, 500, 500, 500] }; };
  const streak = () => { const x = store.get('streak', { day: 0, n: 0 }); return x.day >= today() - 1 ? x.n : 0; };


  // ---------- Sound: short synthesised clicks, no audio files ----------
  let ac;
  function play(kind) {
    if (!sound) return;
    try {
      ac ||= new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime, out = ac.createGain(); out.connect(ac.destination);
      if (kind === 'card') { const n = ac.createBuffer(1, 1600, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < 1600; i++) d[i] = (r() * 2 - 1) * (1 - i / 1600) ** 3; const s = ac.createBufferSource(); s.buffer = n; out.gain.value = .16; s.connect(out); s.start(t); return; }
      (kind === 'win' ? [523, 784] : kind === 'lose' ? [294, 220] : [440]).forEach((f, i) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(.09, t + i * .09); v.gain.exponentialRampToValueAtTime(.001, t + i * .09 + .22); o.connect(v).connect(out); o.start(t + i * .09); o.stop(t + i * .09 + .24); });
    } catch { }
  }

  // ---------- Table ----------
  const LOOK = [['#f7b7a3', '<path d="M8 27a17 19 0 0 1 34 0v14H8z" fill="#3b2430"/><circle cx="25" cy="28" r="12" fill="#ffd9c2"/><path d="M13 25q12-13 24 0l-3-9H16z" fill="#3b2430"/><g fill="none" stroke="#3b2430" stroke-width="1.6"><circle cx="20" cy="29" r="4"/><circle cx="30" cy="29" r="4"/></g>'],
  ['#9fd6b4', '<circle cx="25" cy="27" r="13" fill="#b9784c"/><path d="M12 24q2-13 13-13t13 13l-5-4H17z" fill="#f2efe6"/><path d="M14 31q11 16 22 0v5q-11 12-22 0z" fill="#f2efe6"/><circle cx="20" cy="27" r="1.7"/><circle cx="30" cy="27" r="1.7"/>'],
  ['#ffd66b', '<circle cx="25" cy="29" r="12" fill="#f3c59b"/><path d="M11 22h29l5 3H11z" fill="#d23f2f"/><path d="M13 22q2-12 12-12t12 12z" fill="#ef5a45"/><circle cx="21" cy="29" r="1.7"/><circle cx="30" cy="29" r="1.7"/><path d="M20 35q6 4 10-1" fill="none" stroke="#5a2d1a" stroke-width="1.8"/>']];
  const drawSeats = maker => seats.innerHTML = E.BOTS.map((b, i) => `<div class="seat ${maker === i + 1 ? 'maker' : ''}" id="seat${i + 1}"><svg viewBox="0 0 50 50" aria-hidden="true"><rect width="50" height="50" fill="${LOOK[i][0]}"/>${LOOK[i][1]}</svg>${b.name}</div>`).join('');
  const say = (i, text, cls = '') => { const s = $('#seat' + i); $('.say', s)?.remove(); s.insertAdjacentHTML('beforeend', `<span class="say ${cls}">${text}</span>`); };
  const corner = c => `<span>${E.name(c.r)}<br>${'♠♥♦♣'[c.s]}</span>`;
  const front = c => `<div class="face front ${E.red(c) ? 'r' : ''}">${corner(c)}<b>${c.v}</b>${corner(c)}</div>`;
  const DOTS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const die = c => `<svg class="die" viewBox="0 0 100 100" aria-hidden="true"><rect y="6" width="100" height="94" rx="19" fill="#cfc9b8"/><rect width="100" height="94" rx="19" fill="#fffdf7"/>${DOTS[c.r].map(i => `<circle cx="${23 + i % 3 * 27}" cy="${21 + Math.floor(i / 3) * 26}" r="9.5" fill="${c.r === 1 ? '#d42f2a' : '#10231d'}"/>`).join('')}</svg>${c.v !== c.r ? `<b class="worth">worth ${c.v}</b>` : ''}`;
  const CUP = '<svg class="cup" viewBox="0 0 100 118" aria-hidden="true"><path d="M20 8h60l14 98q-44 18-88 0z" fill="#c8482b"/><path d="M58 8h22l14 98q-14 6-26 7z" fill="#a83a21"/><path d="M8 92l-2 14q44 18 88 0l-2-14q-42 16-84 0z" fill="#ffc93f"/><rect x="17" y="3" width="66" height="12" rx="6" fill="#e9674a"/></svg>';
  function drawCards(cards, game) {
    cardsEl.style.setProperty('--n', cards.length); cardsEl.className = game;
    cardsEl.innerHTML = cards.map((c, i) => `<div class="slot" style="animation-delay:${i * 130}ms"><div class="card" role="img" aria-label="${game === 'dice' ? 'Hidden die' : 'Face-down card'}">${game === 'dice' ? CUP : '<div class="face back"></div>'}</div></div>`).join('');
  }
  function flip(i, c, game) {
    const el = cardsEl.querySelectorAll('.card')[i]; if (game === 'dice') el.insertAdjacentHTML('afterbegin', die(c)); else el.insertAdjacentHTML('beforeend', front(c));
    el.offsetWidth; el.classList.add('up'); el.setAttribute('aria-label', game === 'dice' ? `Die showing ${c.r}, worth ${c.v}` : `${E.name(c.r)} of ${['spades', 'hearts', 'diamonds', 'clubs'][c.s]}, worth ${c.v}`); play('card');
  }
  const pips = () => $('#pips').innerHTML = g ? Array.from({ length: g.n }, (_, i) => `<i class="${i < g.log.length ? (!g.L.feedback ? 'done' : g.log[i].good ? 'good' : 'bad') : i === g.log.length ? 'now' : ''}"></i>`).join('') : '';
  const cash = () => { $('#cash').hidden = !g; if (g) $('#cash b').textContent = Math.round(g.cash[0]); };
  const wait = ms => new Promise(f => setTimeout(f, calm ? Math.min(ms, 120) : ms));

  function timer(end) {
    cancelAnimationFrame(frame); const bar = $('.time'); if (!g.time) { bar.style.visibility = 'hidden'; return; }
    const t0 = performance.now(), my = run, i = $('i', bar);
    const tick = t => { if (my !== run) return; const left = 1 - (t - t0) / g.time / 1000; if (left <= 0) return end(); i.style.transform = `scaleX(${Math.min(1, left)})`; bar.classList.toggle('low', left < .25); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
  }
  const stop = () => { cancelAnimationFrame(frame); keys = null; };

  // ---------- A game ----------
  function start(asDaily) {
    run++; const d = daily(), o = asDaily ? { game: 'cards', level: 'medium', own: false, calm: false, long: false } : { ...opts };
    g = { ...o, daily: asDaily ? d.day : 0, seed: asDaily ? `daily-${d.day}` : `${Math.random()}`, L: E.LEVELS[o.level], n: o.long ? 16 : 8, cash: asDaily ? [...d.cash] : [500, 500, 500, 500], log: asDaily ? [...d.log] : [] };
    g.time = o.calm ? 0 : g.L.time; chip = 1; cash(); if (asDaily && d.done) return result(true); round();
  }

  async function round() {
    const my = ++run; stop(); const { h, maker, quote } = E.plan(g.seed, g.log.length, g.game, g.level);
    pips(); drawSeats(maker); totalEl.textContent = ''; eventEl.innerHTML = h.events.map(t => `<span>${t}</span>`).join(' '); dock.innerHTML = ''; drawCards(h.cards, g.game);
    h.cards.forEach((_, i) => setTimeout(() => my === run && play('card'), i * 130));
    await wait(560 + h.cards.length * 60); if (my !== run) return;
    h.cards.forEach((c, i) => c.up && flip(i, c, g.game)); await wait(300); if (my !== run) return;
    maker ? trade(h, maker, quote) : make(h);
  }

  function trade(h, maker, q) {
    const cap = { 1: E.maxBuy(g.cash[0], q), '-1': E.maxSell(g.cash[0], q, h) }; say(maker, `${q.bid} at ${q.ask}`);
    const sizes = [5 * h.size, 10 * h.size, 20 * h.size, 'Max']; let size = sizes[chip];
    for (const s of [1, -1]) if (cap[s] >= 5) cap[s] -= cap[s] % 5; // round numbers keep the profit sums easy
    dock.innerHTML = `<div class="time"><i></i></div><div class="two"><button class="px s" id="sell">Sell at<b>${q.bid}</b></button><button class="px b" id="buy">Buy at<b>${q.ask}</b></button></div><div class="row">${sizes.map(s => `<button class="chip" data-s="${s}">${s}</button>`).join('')}<button id="pass">Pass</button></div><p class="ask" id="note"></p>`;
    const units = side => size === 'Max' ? cap[side] : Math.min(size, cap[side]);
    const show = () => { dock.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === String(size))); const a = units(1), b = units(-1); $('#note').innerHTML = a === b ? `Trading <b>${a} units</b>` : `Buy <b>${a}</b> or sell <b>${b}</b>, the most your balance covers`; if (size !== 'Max' && a >= size && b >= size) $('#note').innerHTML = `Trading <b>${size} units</b>`; $('#buy').disabled = !a; $('#sell').disabled = !b; };
    const act = side => { const u = side ? units(side) : 0; if (side && !u) return; stop(); play(); const trades = []; if (u) trades.push(side > 0 ? { buyer: 0, seller: maker, units: u, price: q.ask } : { buyer: maker, seller: 0, units: u, price: q.bid }); finish(h, maker, q, trades, side, u); };
    dock.querySelectorAll('.chip').forEach(b => b.onclick = () => { chip = sizes.findIndex(s => String(s) === b.dataset.s); size = sizes[chip]; show(); });
    $('#buy').onclick = () => act(1); $('#sell').onclick = () => act(-1); $('#pass').onclick = () => act(0); show();
    keys = e => { if (e.key === 'ArrowRight') act(1); else if (e.key === 'ArrowLeft') act(-1); else if (e.key === ' ') act(0); else if (/^[1-4]$/.test(e.key)) { chip = e.key - 1; size = sizes[chip]; show(); } else return; e.preventDefault(); };
    timer(() => act(0));
  }

  function make(h) {
    const wide = h.wide, tick = g.game === 'dice' ? 5 : 10, top = Math.max(g.game === 'dice' ? 20 : 45, h.high); let [bid, ask] = g.game === 'dice' ? [9, 11] : [22, 26];
    dock.innerHTML = `<div class="time"><i></i></div><p class="ask"><b>You make the market.</b> Up to ${wide} apart.</p><div class="line" id="line"><i></i>${Array.from({ length: Math.floor(top / tick) + 1 }, (_, i) => i * tick).map(x => `<span style="left:${100 * x / top}%">${x}</span>`).join('')}</div><div class="two"><div class="step"><button data-b="-1" aria-label="Lower bid">−</button><div><b id="bid"></b>You buy</div><button data-b="1" aria-label="Raise bid">+</button></div><div class="step"><button data-a="-1" aria-label="Lower ask">−</button><div><b id="ask"></b>You sell</div><button data-a="1" aria-label="Raise ask">+</button></div></div><button class="gold" id="post"></button>`;
    const line = $('#line'), show = () => { $('#bid').textContent = bid; $('#ask').textContent = ask; $('#post').textContent = `Post ${bid} at ${ask}`; const i = $('i', line); i.style.left = 100 * bid / top + '%'; i.style.width = 100 * (ask - bid) / top + '%'; };
    // Moving one side past the limit drags the other side along.
    const set = (b, a, lead) => { b = Math.round(b); a = Math.round(a); if (lead === 'b') a = Math.min(Math.max(a, b + 1), b + wide); else b = Math.max(Math.min(b, a - 1), a - wide); if (b < 1 || a > top) return; bid = b; ask = a; show(); };
    dock.querySelectorAll('[data-b]').forEach(x => x.onclick = () => set(bid + +x.dataset.b, ask, 'b')); dock.querySelectorAll('[data-a]').forEach(x => x.onclick = () => set(bid, ask + +x.dataset.a, 'a'));
    const drag = e => { const b = line.getBoundingClientRect(), w = ask - bid, mid = (e.clientX - b.left) / b.width * top, lo = Math.min(Math.max(1, Math.round(mid - w / 2)), Math.floor(top) - w); set(lo, lo + w, 'b'); };
    line.onpointerdown = e => { line.setPointerCapture(e.pointerId); drag(e); line.onpointermove = drag; }; line.onpointerup = line.onpointercancel = () => line.onpointermove = null;
    const post = quoted => { stop(); play(); const q = quoted ? { bid, ask } : null, room = q && { 1: E.maxSell(g.cash[0], q, h), '-1': E.maxBuy(g.cash[0], q) }; finish(h, 0, q, [], 0, 0, room); };
    $('#post').onclick = () => post(true); show();
    keys = e => { const k = e.key; if (k === 'ArrowLeft') set(bid - 1, ask - 1, 'b'); else if (k === 'ArrowRight') set(bid + 1, ask + 1, 'b'); else if (k === 'ArrowUp') ask - bid < wide && ((ask - bid) % 2 ? set(bid - 1, ask, 'b') : set(bid, ask + 1, 'a')); else if (k === 'ArrowDown') ask - bid > 1 && ((ask - bid) % 2 ? set(bid + 1, ask, 'b') : set(bid, ask - 1, 'a')); else if (k === 'Enter') post(true); else return; e.preventDefault(); };
    timer(() => post(false));
  }

  async function finish(h, maker, q, trades, side, units, room) {
    const my = run, k = g.log.length, said = {}; dock.innerHTML = '';
    if (q) for (let i = 1; i < 4; i++) {
      if (i === maker) continue; const o = E.order(g.seed, k, i, h, q, g.level); let u = Math.min(o.units, o.side > 0 ? E.maxBuy(g.cash[i], q) : E.maxSell(g.cash[i], q, h)); if (room && o.side) { u = Math.min(u, room[o.side]); room[o.side] -= u; }
      if (o.side && u > 0) { trades.push(o.side > 0 ? { buyer: i, seller: maker, units: u, price: q.ask } : { buyer: maker, seller: i, units: u, price: q.bid }); said[i] = [`${o.side > 0 ? 'Buys' : 'Sells'} ${u}`, o.side > 0 ? 'b' : 's']; } else said[i] = ['Passes'];
    }
    const p = E.settle(trades, h.total), v = verdict(h, maker, q, side, p[0], trades), mine = trades.filter(t => !t.buyer || !t.seller), entry = { good: v.good, edge: v.edge, text: v.text, pnl: p[0], traded: !!mine.length };
    g.log.push(entry); g.cash = g.cash.map((c, i) => i ? Math.max(0, c + p[i]) : c + p[0]);
    // Saved before the reveal, so reloading the page can't undo a daily decision.
    if (g.daily) store.set('daily', { day: g.daily, log: g.log, cash: g.cash });
    for (const i in said) { say(i, ...said[i]); await wait(260); if (my !== run) return; }
    await wait(300); if (my !== run) return;
    for (let i = 0; i < h.cards.length; i++) if (!h.cards[i].up) { flip(i, h.cards[i], g.game); await wait(420); if (my !== run) return; }
    totalEl.textContent = `Total ${h.total}${h.bonus ? `, with ${h.bonus} added` : ''}`; await wait(300); if (my !== run) return;
    if (g.own && mine.length) return askPnl(h, mine, entry);
    reveal(entry);
  }

  // Optional: the player works out their own profit. A wrong answer costs nothing.
  function askPnl(h, mine, entry) {
    const count = f => mine.filter(f).reduce((a, t) => a + t.units, 0), sold = count(t => !t.seller), bought = count(t => !t.buyer), at = f => mine.find(f)?.price;
    const line = [sold && `sold <b>${sold} at ${at(t => !t.seller)}</b>`, bought && `bought <b>${bought} at ${at(t => !t.buyer)}</b>`].filter(Boolean).join(' and ');
    dock.innerHTML = `<p class="ask">You ${line}.</p><form id="sum"><label for="mine">Your profit or loss</label><input id="mine" type="text" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="0"><div class="two"><button type="button" class="px s small" id="loss">It’s a loss</button><button type="button" class="px b small" id="gain">It’s a profit</button></div></form>`;
    const box = $('#mine'); box.focus({ preventScroll: true });
    const send = sign => { const n = parseInt(box.value.replace(/[^\d]/g, ''), 10); if (isNaN(n)) return box.focus(); entry.own = sign * n === entry.pnl || n === 0 && entry.pnl === 0; reveal(entry); };
    $('#gain').onclick = () => send(1); $('#loss').onclick = () => send(-1); $('#sum').onsubmit = e => { e.preventDefault(); if (/^\s*[-−]/.test(box.value)) send(-1); };
  }

  function reveal(v) {
    cash(); pips(); if (v.traded) play(v.pnl > 0 ? 'win' : v.pnl < 0 ? 'lose' : '');
    const last = g.log.length >= g.n || g.cash[0] < 1, sum = v.own === undefined ? '' : v.own ? 'Your sum was right. ' : 'Your sum was off. ';
    dock.innerHTML = `<div class="pnl ${v.pnl > 0 ? 'up' : v.pnl < 0 ? 'dn' : ''}">${v.traded ? signed(v.pnl) || '0' : 'No trade'}</div><p class="verdict" aria-live="polite">${sum}${g.L.feedback ? v.text : last ? 'See how each decision held up.' : 'Fair values are shown at the end.'}</p><div class="row"><button class="gold" id="next">${last ? 'See result' : 'Next round'}</button></div>`;
    const go = () => last ? result() : round(); $('#next').onclick = go; $('#next').focus({ preventScroll: true });
  }

  // One line per round. It grades the decision, using only what was visible, never the luck.
  function verdict(h, maker, q, side, pnl, trades) {
    // quick is the mental estimate (8 a card); fair also allows for the cards you can see.
    const quick = plain(h.quick), exact = h.fair.toFixed(1), f = quick === plain(h.fair) ? quick : `${quick} (${exact} exactly)`;
    if (!maker) {
      if (!q) return { good: false, edge: 0, text: `Time ran out before you quoted. Fair was ${f}.` };
      const edge = trades.reduce((a, t) => a + t.units * (t.seller === 0 ? t.price - h.fair : h.fair - t.price), 0), off = (q.bid + q.ask) / 2 - h.fair;
      if (h.fair > q.ask) return { good: false, edge, text: `Fair was ${f}, above your ask, so you were selling too cheaply.` };
      if (h.fair < q.bid) return { good: false, edge, text: `Fair was ${f}, below your bid, so you were paying too much.` };
      return { good: true, edge, text: `Good market: fair was ${f}${Math.abs(off) > 1 ? `, though your quote sat ${Math.abs(off).toFixed(1)} too ${off > 0 ? 'high' : 'low'}` : ''}.${pnl < 0 ? ' The cards went against you.' : ''}` };
    }
    const buy = h.fair - q.ask, sell = q.bid - h.fair, best = Math.max(buy, sell), mine = side > 0 ? buy : sell, word = side > 0 ? 'buy' : 'sell', price = side > 0 ? q.ask : q.bid, units = side ? trades[0].units : 0;
    if (!side) return best < .5 * h.scale ? { good: true, edge: 0, text: `Good pass: fair was ${f}, so there was no real edge.` } : { good: false, edge: 0, text: `Fair was ${f}, so ${buy > sell ? 'buying at ' + q.ask : 'selling at ' + q.bid} was worth ${signed(best, 1)} a unit.` };
    if (Math.abs(mine) < .05) return { good: false, edge: units * mine, text: `Fair was ${f}, so ${word}ing at ${price} had no edge either way.` };
    if (mine > 0) return { good: true, edge: units * mine, text: `Good ${word}: fair was ${f}, worth ${signed(mine, 1)} a unit.${pnl < 0 ? ' The cards went against you.' : ''}` };
    return { good: false, edge: units * mine, text: `Fair was ${f}, so ${word}ing at ${price} gave up ${Math.abs(mine).toFixed(1)} a unit.${pnl > 0 ? ' You got lucky.' : ''}` };
  }

  const LINK = 'https://yerlankarassay.github.io/make-me-a-market/';
  function result(again) {
    run++; stop(); const me = Math.round(g.cash[0]), good = g.log.filter(l => l.good).length, edge = g.log.reduce((a, l) => a + l.edge, 0), sums = g.log.filter(l => l.own !== undefined);
    const rows = [['You', me], ...E.BOTS.map((b, i) => [b.name, Math.round(g.cash[i + 1])])].sort((a, b) => b[1] - a[1]), place = ['1st', '2nd', '3rd', '4th'][rows.findIndex(x => x[0] === 'You')], max = Math.max(1, rows[0][1]);
    let note;
    if (g.daily) {
      if (!again) { store.set('streak', { day: g.daily, n: streak() + (store.get('streak', {}).day === g.daily ? 0 : 1) }); store.set('daily', { day: g.daily, log: g.log, cash: g.cash, done: true }); }
      note = `Day ${g.daily}. ${streak() > 1 ? `You’re on a ${streak()}-day streak.` : 'Come back tomorrow to start a streak.'}`;
    } else { const key = `best.${g.game}.${g.level}.${g.n}`, best = store.get(key, 0); if (me > best) store.set(key, me); note = me > best ? best ? `New best at this level. Your last was ${best}.` : 'Your first score at this level is saved.' : `Your best at this level is ${best}.`; }
    eventEl.textContent = ''; totalEl.textContent = ''; pips(); drawSeats(0); $('#cash').hidden = true; cardsEl.className = '';
    cardsEl.innerHTML = `<div class="end" style="align-self:center"><h1>You finished on ${me}</h1><p class="ask" style="margin-top:8px"><b>${good} of ${g.log.length}</b> good decisions, worth <b>${signed(edge) || '0'}</b> on average${sums.length ? `<br><b>${sums.filter(l => l.own).length} of ${sums.length}</b> profit sums right` : ''}</p></div>`;
    dock.innerHTML = `<div style="display:grid;gap:7px">${rows.map(([n, c]) => `<div class="rank ${n === 'You' ? 'me' : ''}">${n}<span><i style="width:${Math.max(1, 100 * c / max)}%"></i></span><b>${c}</b></div>`).join('')}</div><p class="ask">${note}</p><div class="row"><button class="gold" id="again">${g.daily ? 'Practise' : 'Play again'}</button><button id="copy">${g.daily ? 'Copy to share' : 'Copy result'}</button><button id="menu">Menu</button></div><details ${g.L.feedback ? '' : 'open'}><summary>Round by round</summary><ol>${g.log.map(l => `<li class="${l.good ? 'good' : 'bad'}">${l.text} <b>${l.traded ? signed(l.pnl) || '0' : ''}</b></li>`).join('')}</ol></details>`;
    $('#again').onclick = () => start(false); $('#menu').onclick = home; $('#again').focus({ preventScroll: true });
    const text = g.daily ? `Make Me a Market, day ${g.daily}\n${g.log.map(l => l.good ? '🟩' : '🟥').join('')}\nFinished on ${me}, ${place} of 4\n${LINK}` : `Make Me a Market (${g.game}, ${g.L.name.toLowerCase()}): finished on ${me}, ${place} of 4, ${good}/${g.log.length} good decisions.\n${LINK}`;
    $('#copy').onclick = async e => { const b = e.target; try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Copy blocked'; } };
  }

  const ABOUT = { easy: '30 seconds, no events, loose bot prices', medium: '20 seconds, simple events, sharper bots', hard: '15 seconds, sometimes two events, answers at the end' };
  function home() {
    run++; stop(); g = null; cash(); pips(); drawSeats(0); eventEl.textContent = ''; totalEl.textContent = '';
    const show = () => { const dice = opts.game === 'dice', a = dice ? [{ r: 5, v: 5 }, { r: 2, v: 2 }] : [{ r: 12, s: 1, v: 12 }, { r: 9, s: 0, v: 9 }]; drawCards([0, 0, 0], opts.game); a.forEach((c, i) => { const el = cardsEl.querySelectorAll('.card')[i]; el.insertAdjacentHTML(dice ? 'afterbegin' : 'beforeend', dice ? die(c) : front(c)); el.classList.add('up'); }); };
    const seg = (k, label, a) => `<div class="seg" role="group" aria-label="${label}">${a.map(([v, t]) => `<button data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div>`, d = daily();
    dock.innerHTML = `<div class="start"><h1>What’s the total worth?</h1></div><div class="row">${seg('game', 'Game', [['cards', 'Cards'], ['dice', 'Dice']])}${seg('level', 'Level', Object.entries(E.LEVELS).map(([k, l]) => [k, l.name]))}</div><p class="ask" id="about"></p><div class="row">${[['long', '16 rounds'], ['own', 'Work out my P&L'], ['calm', 'No timer']].map(([k, t]) => `<button class="opt" data-t="${k}">${t}</button>`).join('')}</div><div class="two"><button class="gold" id="play">Deal me in</button><button id="daily"><b>Daily challenge</b><small>${d.done ? `Done: ${Math.round(d.cash[0])}${streak() > 1 ? `, ${streak()}-day streak` : ''}` : d.log.length ? `Carry on from round ${d.log.length + 1}` : streak() ? `${streak()}-day streak to keep` : 'Same cards for everyone, one try'}</small></button></div>`;
    const mark = () => { dock.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', opts[b.dataset.k] === b.dataset.v)); dock.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', !!opts[b.dataset.t])); $('#about').textContent = opts.calm ? ABOUT[opts.level].replace(/^\d+ seconds/, 'No timer') : ABOUT[opts.level]; };
    dock.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const was = opts.game; opts[b.dataset.k] = b.dataset.v; store.set('opts2', opts); mark(); if (was !== opts.game) show(); });
    dock.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { opts[b.dataset.t] = !opts[b.dataset.t]; store.set('opts2', opts); mark(); }); mark(); show();
    const begin = asDaily => { if (store.get('seen', false)) return start(asDaily); store.set('seen', true); $('#rules').showModal(); $('#rules').addEventListener('close', () => start(asDaily), { once: true }); };
    $('#play').onclick = () => begin(false); $('#daily').onclick = () => begin(true);
  }

  document.addEventListener('keydown', e => { if (keys && !$('#rules').open && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target.closest('header') && /^( |Enter)$/.test(e.key))) keys(e); });
  const label = () => { $('#sound').textContent = sound ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', sound); };
  $('#sound').onclick = () => { sound = !sound; store.set('sound', sound); label(); }; $('#home').onclick = home; $('#help').onclick = () => $('#rules').showModal(); $('#closeRules').onclick = () => $('#rules').close();
  label(); home();
}
