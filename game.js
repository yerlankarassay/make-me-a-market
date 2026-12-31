{
  const $ = (s, el = document) => el.querySelector(s), E = Engine, r = Math.random;
  const dock = $('#dock'), seats = $('#seats'), cardsEl = $('#cards'), totalEl = $('#total'), eventEl = $('#event');
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('mmam.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('mmam.' + k, JSON.stringify(v)); } catch { } } };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const signed = (x, d = 0) => (Math.abs(x) < .05 ? '' : x > 0 ? '+' : '−') + Math.abs(x).toFixed(d);
  const opts = { pace: 20, rounds: 8, ...store.get('opts', {}) };
  let g = null, keys = null, run = 0, frame = 0, sound = store.get('sound', true), size = 10;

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
  function drawCards(cards) {
    cardsEl.style.setProperty('--n', cards.length);
    cardsEl.innerHTML = cards.map((c, i) => `<div class="slot" style="animation-delay:${i * 130}ms"><div class="card" role="img" aria-label="Face-down card"><div class="face back"></div></div></div>`).join('');
  }
  function flip(i, c) { const el = cardsEl.querySelectorAll('.card')[i]; el.insertAdjacentHTML('beforeend', front(c)); el.offsetWidth; el.classList.add('up'); el.setAttribute('aria-label', `${E.name(c.r)} of ${['spades', 'hearts', 'diamonds', 'clubs'][c.s]}, worth ${c.v}`); play('card'); }
  const pips = () => $('#pips').innerHTML = g ? Array.from({ length: g.n }, (_, i) => `<i class="${i < g.log.length ? (g.log[i].good ? 'good' : 'bad') : i === g.log.length ? 'now' : ''}"></i>`).join('') : '';
  const cash = () => { $('#cash').hidden = !g; if (g) $('#cash b').textContent = Math.round(g.cash[0]); };
  const wait = ms => new Promise(f => setTimeout(f, calm ? Math.min(ms, 120) : ms));

  function timer(end) {
    cancelAnimationFrame(frame); const bar = $('.time'); if (!opts.pace) { bar.style.visibility = 'hidden'; return; }
    const t0 = performance.now(), my = run, i = $('i', bar);
    const tick = t => { if (my !== run) return; const left = 1 - (t - t0) / opts.pace / 1000; if (left <= 0) return end(); i.style.transform = `scaleX(${Math.min(1, left)})`; bar.classList.toggle('low', left < .25); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
  }
  const stop = () => { cancelAnimationFrame(frame); keys = null; };

  // ---------- A game ----------
  function start() { run++; g = { n: opts.rounds, cash: [500, 500, 500, 500], log: [], seat: E.int(r, 0, 3), events: [] }; cash(); round(); }

  async function round() {
    const my = ++run; stop(); const k = g.log.length, maker = (k + g.seat) % 4;
    // Events start in round 2. Each one comes up once before any repeats.
    let ev = null; if (k > 0 && r() < .6) { if (!g.events.length) g.events = E.shuffle(r, E.EVENTS); ev = g.events.pop()(r); }
    const h = E.deal(r, ev); pips(); drawSeats(maker); totalEl.textContent = ''; eventEl.innerHTML = h.event ? `<span>${h.event}</span>` : ''; dock.innerHTML = ''; drawCards(h.cards);
    h.cards.forEach((_, i) => setTimeout(() => my === run && play('card'), i * 130));
    await wait(560 + h.cards.length * 60); if (my !== run) return;
    h.cards.forEach((c, i) => c.up && flip(i, c)); await wait(300); if (my !== run) return;
    maker ? trade(h, maker) : make(h);
  }

  function trade(h, maker) {
    const q = E.botQuote(r, h, E.BOTS[maker - 1]), cap = { 1: E.maxBuy(g.cash[0], q), '-1': E.maxSell(g.cash[0], q, h) }, big = Math.max(cap[1], cap[-1]); say(maker, `${q.bid} at ${q.ask}`);
    const sizes = [5, 10, 20, 'Max']; if (!sizes.includes(size)) size = 10;
    dock.innerHTML = `<div class="time"><i></i></div><div class="two"><button class="px s" id="sell">Sell at<b>${q.bid}</b></button><button class="px b" id="buy">Buy at<b>${q.ask}</b></button></div><div class="row">${sizes.map(s => `<button class="chip" data-s="${s}">${s}</button>`).join('')}<button id="pass">Pass</button></div><p class="ask" id="note"></p>`;
    const units = side => size === 'Max' ? cap[side] : Math.min(size, cap[side]);
    const show = () => { dock.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === String(size))); const a = units(1), b = units(-1); $('#note').innerHTML = a === b ? `Trading <b>${a} units</b>` : `Buy <b>${a}</b> or sell <b>${b}</b>, the most your balance covers`; if (size !== 'Max' && a >= size && b >= size) $('#note').innerHTML = `Trading <b>${size} units</b>`; $('#buy').disabled = !a; $('#sell').disabled = !b; };
    const act = side => { const u = side ? units(side) : 0; if (side && !u) return; stop(); play(); const trades = []; if (u) trades.push(side > 0 ? { buyer: 0, seller: maker, units: u, price: q.ask } : { buyer: maker, seller: 0, units: u, price: q.bid }); finish(h, maker, q, trades, side, u); };
    dock.querySelectorAll('.chip').forEach(b => b.onclick = () => { size = b.dataset.s === 'Max' ? 'Max' : +b.dataset.s; show(); });
    $('#buy').onclick = () => act(1); $('#sell').onclick = () => act(-1); $('#pass').onclick = () => act(0); show();
    keys = e => { if (e.key === 'ArrowRight') act(1); else if (e.key === 'ArrowLeft') act(-1); else if (e.key === ' ') act(0); else if (/^[1-4]$/.test(e.key)) { size = sizes[e.key - 1]; show(); } else return; e.preventDefault(); };
    timer(() => act(0));
  }

  function make(h) {
    const top = Math.max(45, h.high); let bid = 22, ask = 26;
    dock.innerHTML = `<div class="time"><i></i></div><p class="ask"><b>You make the market.</b> Drag to set it.</p><div class="line" id="line"><i></i>${[0, 10, 20, 30, 40, 50, 60, 70, 80].filter(x => x <= top).map(x => `<span style="left:${100 * x / top}%">${x}</span>`).join('')}</div><div class="two"><div class="step"><button data-b="-1" aria-label="Lower bid">−</button><div><b id="bid"></b>You buy</div><button data-b="1" aria-label="Raise bid">+</button></div><div class="step"><button data-a="-1" aria-label="Lower ask">−</button><div><b id="ask"></b>You sell</div><button data-a="1" aria-label="Raise ask">+</button></div></div><button class="gold" id="post"></button>`;
    const line = $('#line'), show = () => { $('#bid').textContent = bid; $('#ask').textContent = ask; $('#post').textContent = `Post ${bid} at ${ask}`; const i = $('i', line); i.style.left = 100 * bid / top + '%'; i.style.width = 100 * (ask - bid) / top + '%'; };
    // Moving one side past the 1 to 6 limit drags the other side along.
    const set = (b, a, lead) => { b = Math.round(b); a = Math.round(a); if (lead === 'b') a = Math.min(Math.max(a, b + 1), b + 6); else b = Math.max(Math.min(b, a - 1), a - 6); if (b < 1 || a > top) return; bid = b; ask = a; show(); };
    dock.querySelectorAll('[data-b]').forEach(x => x.onclick = () => set(bid + +x.dataset.b, ask, 'b')); dock.querySelectorAll('[data-a]').forEach(x => x.onclick = () => set(bid, ask + +x.dataset.a, 'a'));
    const drag = e => { const b = line.getBoundingClientRect(), w = ask - bid, mid = (e.clientX - b.left) / b.width * top, lo = Math.min(Math.max(1, Math.round(mid - w / 2)), Math.floor(top) - w); set(lo, lo + w, 'b'); };
    line.onpointerdown = e => { line.setPointerCapture(e.pointerId); drag(e); line.onpointermove = drag; }; line.onpointerup = line.onpointercancel = () => line.onpointermove = null;
    const post = quoted => { stop(); play(); const q = quoted ? { bid, ask } : null, room = q && { 1: E.maxSell(g.cash[0], q, h), '-1': E.maxBuy(g.cash[0], q) }; finish(h, 0, q, [], 0, 0, room); };
    $('#post').onclick = () => post(true); show();
    keys = e => { const k = e.key; if (k === 'ArrowLeft') set(bid - 1, ask - 1, 'b'); else if (k === 'ArrowRight') set(bid + 1, ask + 1, 'b'); else if (k === 'ArrowUp') ask - bid < 6 && ((ask - bid) % 2 ? set(bid - 1, ask, 'b') : set(bid, ask + 1, 'a')); else if (k === 'ArrowDown') ask - bid > 1 && ((ask - bid) % 2 ? set(bid + 1, ask, 'b') : set(bid, ask - 1, 'a')); else if (k === 'Enter') post(true); else return; e.preventDefault(); };
    timer(() => post(false));
  }

  async function finish(h, maker, q, trades, side, units, room) {
    const my = run; dock.innerHTML = '';
    if (q) for (let i = 1; i < 4; i++) {
      if (i === maker) continue; const o = E.botOrder(r, h, E.BOTS[i - 1], q); let u = Math.min(o.units, o.side > 0 ? E.maxBuy(g.cash[i], q) : E.maxSell(g.cash[i], q, h)); if (room && o.side) { u = Math.min(u, room[o.side]); room[o.side] -= u; }
      if (o.side && u > 0) { trades.push(o.side > 0 ? { buyer: i, seller: maker, units: u, price: q.ask } : { buyer: maker, seller: i, units: u, price: q.bid }); say(i, `${o.side > 0 ? 'Buys' : 'Sells'} ${u}`, o.side > 0 ? 'b' : 's'); } else say(i, 'Passes');
      await wait(260); if (my !== run) return;
    }
    await wait(300); if (my !== run) return;
    for (let i = 0; i < h.cards.length; i++) if (!h.cards[i].up) { flip(i, h.cards[i]); await wait(420); if (my !== run) return; }
    totalEl.textContent = `Total ${h.total}`; await wait(300); if (my !== run) return;
    const p = E.settle(trades, h.total); g.cash = g.cash.map((c, i) => i ? Math.max(0, c + p[i]) : c + p[0]);
    const v = verdict(h, maker, q, side, p[0], trades); g.log.push({ ...v, pnl: p[0] }); cash(); pips(); const traded = trades.some(t => !t.buyer || !t.seller); if (traded) play(p[0] > 0 ? 'win' : p[0] < 0 ? 'lose' : '');
    const last = g.log.length >= g.n || g.cash[0] < 1;
    dock.innerHTML = `<div class="pnl ${p[0] > 0 ? 'up' : p[0] < 0 ? 'dn' : ''}">${traded ? signed(p[0]) || '0' : 'No trade'}</div><p class="verdict" aria-live="polite">${v.text}</p><div class="row"><button class="gold" id="next">${last ? 'See result' : 'Next round'}</button></div>`;
    const go = () => last ? result() : round(); $('#next').onclick = go; $('#next').focus({ preventScroll: true });
  }

  // One line per round. It grades the decision, using only what was visible, never the luck.
  function verdict(h, maker, q, side, pnl, trades) {
    // quick is the mental estimate (8 a card); fair also allows for the cards you can see.
    const exact = h.fair.toFixed(1), quick = h.quick.toFixed(1), f = quick === exact ? exact.replace('.0', '') : `${quick.replace('.0', '')} (${exact} exactly)`;
    if (!maker) {
      if (!q) return { good: false, edge: 0, text: `Time ran out before you quoted. Fair was ${f}.` };
      const edge = trades.reduce((a, t) => a + t.units * (t.seller === 0 ? t.price - h.fair : h.fair - t.price), 0), off = (q.bid + q.ask) / 2 - h.fair;
      if (h.fair > q.ask) return { good: false, edge, text: `Fair was ${f}, above your ask, so you were selling too cheaply.` };
      if (h.fair < q.bid) return { good: false, edge, text: `Fair was ${f}, below your bid, so you were paying too much.` };
      return { good: true, edge, text: `Good market: fair was ${f}${Math.abs(off) > 1 ? `, though your quote sat ${Math.abs(off).toFixed(1)} too ${off > 0 ? 'high' : 'low'}` : ''}.${pnl < 0 ? ' The cards went against you.' : ''}` };
    }
    const buy = h.fair - q.ask, sell = q.bid - h.fair, best = Math.max(buy, sell), mine = side > 0 ? buy : sell, word = side > 0 ? 'buy' : 'sell', price = side > 0 ? q.ask : q.bid, units = side ? trades[0].units : 0;
    if (!side) return best < .5 ? { good: true, edge: 0, text: `Good pass: fair was ${f}, so there was no real edge.` } : { good: false, edge: 0, text: `Fair was ${f}, so ${buy > sell ? 'buying at ' + q.ask : 'selling at ' + q.bid} was worth ${signed(best, 1)} a unit.` };
    if (Math.abs(mine) < .05) return { good: false, edge: units * mine, text: `Fair was ${f}, so ${word}ing at ${price} had no edge either way.` };
    if (mine > 0) return { good: true, edge: units * mine, text: `Good ${word}: fair was ${f}, worth ${signed(mine, 1)} a unit.${pnl < 0 ? ' The cards went against you.' : ''}` };
    return { good: false, edge: units * mine, text: `Fair was ${f}, so ${word}ing at ${price} gave up ${Math.abs(mine).toFixed(1)} a unit.${pnl > 0 ? ' You got lucky.' : ''}` };
  }

  function result() {
    run++; stop(); const me = Math.round(g.cash[0]), good = g.log.filter(l => l.good).length, edge = g.log.reduce((a, l) => a + l.edge, 0), rows = [['You', me], ...E.BOTS.map((b, i) => [b.name, Math.round(g.cash[i + 1])])].sort((a, b) => b[1] - a[1]), place = rows.findIndex(x => x[0] === 'You'), key = `best.${g.n}`, best = store.get(key, 0), max = Math.max(1, rows[0][1]);
    if (me > best) store.set(key, me); eventEl.textContent = ''; totalEl.textContent = ''; drawSeats(0); $('#cash').hidden = true;
    cardsEl.innerHTML = `<div class="end" style="align-self:center"><h1>You finished on ${me}</h1><p class="ask" style="margin-top:8px"><b>${good} of ${g.log.length}</b> good decisions, worth <b>${signed(edge) || '0'}</b> on average</p></div>`;
    dock.innerHTML = `<div style="display:grid;gap:7px">${rows.map(([n, c]) => `<div class="rank ${n === 'You' ? 'me' : ''}">${n}<span><i style="width:${Math.max(1, 100 * c / max)}%"></i></span><b>${c}</b></div>`).join('')}</div><p class="ask">${me > best ? best ? `New best. Your last was ${best}.` : 'Your first score is saved in this browser.' : `Your best is ${best}.`}</p><div class="row"><button class="gold" id="again">Play again</button><button id="copy">Copy result</button><button id="menu">Settings</button></div>`;
    $('#again').onclick = start; $('#menu').onclick = home; $('#again').focus({ preventScroll: true });
    $('#copy').onclick = async e => { const b = e.target; try { await navigator.clipboard.writeText(`Make Me a Market: finished on ${me}, ${['1st', '2nd', '3rd', '4th'][place]} of 4, ${good}/${g.log.length} good decisions.${/^https?:/.test(location.href) && location.hostname.endsWith('github.io') ? ' ' + location.href : ''}`); b.textContent = 'Copied'; } catch { b.textContent = 'Copy blocked'; } };
  }

  function home() {
    run++; stop(); g = null; cash(); pips(); drawSeats(0); eventEl.textContent = ''; totalEl.textContent = '';
    drawCards([0, 0, 0]);[{ r: 12, s: 1, v: 12 }, { r: 9, s: 0, v: 9 }].forEach((c, i) => { const el = cardsEl.querySelectorAll('.card')[i]; el.insertAdjacentHTML('beforeend', front(c)); el.classList.add('up'); });
    const seg = (k, a) => `<div class="seg" role="group" aria-label="${k}">${a.map(([v, t]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${opts[k] === v}">${t}</button>`).join('')}</div>`;
    dock.innerHTML = `<div class="start"><h1>What are these cards worth?</h1></div><p class="ask">Price the total, then trade it with three bots.</p><div class="row">${seg('pace', [[20, '20 seconds'], [10, '10 seconds'], [0, 'No timer']])}${seg('rounds', [[8, '8 rounds'], [16, '16 rounds']])}</div><div class="row"><button class="gold" id="play">Deal me in</button></div>`;
    dock.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { opts[b.dataset.k] = +b.dataset.v; store.set('opts', opts); dock.querySelectorAll(`[data-k=${b.dataset.k}]`).forEach(x => x.setAttribute('aria-pressed', x === b)); }); $('#play').onclick = () => { if (store.get('seen', false)) return start(); store.set('seen', true); $('#rules').showModal(); $('#rules').addEventListener('close', start, { once: true }); };
  }

  document.addEventListener('keydown', e => { if (keys && !$('#rules').open && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target.closest('header') && /^( |Enter)$/.test(e.key))) keys(e); });
  const label = () => { $('#sound').textContent = sound ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', sound); };
  $('#sound').onclick = () => { sound = !sound; store.set('sound', sound); label(); }; $('#home').onclick = home; $('#help').onclick = () => $('#rules').showModal(); $('#closeRules').onclick = () => $('#rules').close();
  label(); home();
}
