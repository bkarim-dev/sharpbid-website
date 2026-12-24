/* The homepage story: drawing, building, count, marked-up drawing.
   Scrolling drives it. Everything it shows is also on the page without it. */
(function () {
  'use strict';
  const $ = i => document.getElementById(i), root = document.documentElement, M = window.MODEL, fmt = n => Math.round(n).toLocaleString('en-CA');
  const rows = [...$('lines').children], names = rows.map(r => r.dataset.t), qOut = rows.map(r => r.querySelector('.q'));
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), seg = (x, a, b) => clamp((x - a) / (b - a), 0, 1), ease = t => t * t * (3 - 2 * t);

  /* ---------- the two rates under the marked-up drawing ---------- */
  const rc = $('rate-c'), rf = $('rate-f'), num = e => { const v = e.value.replace(/[^0-9.]/g, '').slice(0, 7); if (v !== e.value) e.value = v; return parseFloat(v) || 0; };
  [rc, rf].forEach(e => e.addEventListener('input', () => { $('answer').textContent = '$' + fmt(num(rc) * 832.4 + num(rf) * 1988.75); }));

  let live = root.classList.contains('live') && !!M;

  /* ---------- the list of trades ---------- */
  const full = qOut.map(o => o.textContent);                       // the page arrives with every quantity already in it
  let was = M, cur = M, grow = 1;                                  // the building's height can change: from one model to the next
  const qty = i => { const a = was.QTY[names[i]].v, b = cur.QTY[names[i]].v; return grow < 1 ? a + (b - a) * ease(grow) : b; };
  if (M) $('sum').textContent = fmt(M.total);
  /* a chosen trade is also the trade on the form */
  const FORM = { concrete: 'Concrete / formwork', framing: 'Drywall & steel stud', drywall: 'Drywall & steel stud', ceilings: 'Acoustic ceilings (ACT)', flooring: 'Flooring / Div 09', glazing: 'Glazing / Div 08', envelope: 'Roofing & building envelope', metals: 'Misc metals / Div 05', painting: 'Painting' };
  const SAY = { framing: 'steel stud', ceilings: 'ceiling', metals: 'misc metals' }, next = $('next'), from = $('from');
  /* the starting price and the size it covers are read from the price list further down, so the two always agree */
  const cost = k => { const r = document.querySelector('#trades tr[data-t~="' + k + '"]'); return r ? 'from ' + r.cells[2].textContent + ' for projects up to ' + r.cells[1].textContent : ''; };
  /* what people do with the model, once per visit each */
  const told = {}, tell = (name, k, v) => { const id = name + v; if (told[id] || typeof window.gtag !== 'function') return; told[id] = 1; window.gtag('event', name, { [k]: v }); };
  /* your own rate on the chosen trade: stays on the page, one for each trade */
  const price = $('price'), rate = $('price-r'), rates = {}, panel = document.querySelector('.count .panel'), UNIT = { 'm³': 'cubic metre', LF: 'linear foot', SF: 'square foot' }; let chosen = null;
  function total() {
    if (!chosen) return; const i = names.indexOf(chosen), v = M ? Math.round(qty(i)) : parseFloat(full[i].replace(/,/g, '')), u = full[i].split(' ')[1];
    $('price-q').textContent = fmt(v) + ' ' + u + ' ×'; $('price-a').textContent = '$' + fmt(v * num(rate)); rate.placeholder = '/' + u; rate.setAttribute('aria-label', 'Your rate per ' + (UNIT[u] || u));
  }
  rate.addEventListener('input', () => { tell('model_use', 'action', 'rate'); num(rate); rates[chosen] = rate.value; total(); });
  function priced(k) {
    chosen = k; price.hidden = !k; panel.classList.toggle('priced', !!k); if (!k) return;
    if (window.innerWidth >= 900) rows[names.indexOf(k)].append(price); else panel.prepend(price);
    rate.value = rates[k] || ''; total();
  }
  let lights = () => {};
  function mark(k) {
    priced(k);
    next.textContent = k ? 'Send ' + (SAY[k] || k) + ' drawings' : 'Send your drawings'; from.textContent = k ? cost(k) : live ? 'or tap any piece of the building' : 'or pick a trade to see it';
    rows.forEach((r, i) => { r.classList.toggle('out', names[i] === k); r.querySelector('button').setAttribute('aria-pressed', String(names[i] === k)); }); if (k) { $('q-trade').value = FORM[k]; lights(); }
  }

  /* ---------- still version ---------- */
  const swap = $('swap'); let S = null;
  function still() {
    live = false; lights = () => {}; root.classList.remove('live'); document.body.classList.remove('in-stage'); if (S) { S.lose(); S = null; $('model').remove(); } if (M && cur !== M) { was = cur = M; grow = 1; $('storeys').textContent = 6; }
    let at = null; mark(null);
    rows.forEach((r, i) => { r.classList.remove('on', 'wait'); r.querySelector('button').onclick = () => { at = at === names[i] ? null : names[i]; rows.forEach((x, n) => x.classList.toggle('on', names[n] === at)); mark(at); const pic = '/assets/home/still/' + (at || 'open'); $('shot').srcset = pic + '-m.webp 1100w, ' + pic + '.webp 1600w'; $('shot').src = pic + '.webp'; }; });
    [...$('pick-line').querySelectorAll('button')].forEach(b => b.onclick = () => { rows[names.indexOf(b.dataset.t)].querySelector('button').click(); $('count').scrollIntoView({ block: 'start' }); });
    qOut.forEach((o, i) => { o.textContent = full[i]; }); if (M) $('sum').textContent = fmt(M.total); $('what').hidden = true;
    ['hero', 'count', 'sheet'].forEach(i => { $(i).classList.remove('off'); $(i).removeAttribute('style'); });
    $('sheet').querySelector('svg').removeAttribute('style'); document.querySelector('.say').removeAttribute('style');
    swap.hidden = true;
  }
  window.goStill = still;
  swap.onclick = () => { still(); window.scrollTo({ top: 0, behavior: 'instant' }); }; swap.hidden = !live;
  if (!live) { still(); tell('home_view', 'mode', 'still'); return; }

  /* ---------- live version ---------- */
  mark(null);
  const stage = $('stage'), pin = $('pin'), canvas = $('model'), hero = $('hero'), count = $('count'), plan = $('sheet'), svg = plan.querySelector('svg'), say = document.querySelector('.say'), line = $('pick-line'), tags = $('tags'), host = $('night');
  const small = () => pin.clientWidth < 900, KEEP = !!window.KEEP3D || /[?&]3d/.test(location.search);
  let tag = []; const tagged = fresh => { tags.textContent = ''; tag = cur.levels.map((t, i) => { const li = document.createElement('li'); li.textContent = t; li.classList.toggle('new', i === fresh); tags.append(li); return li; }); }; tagged();
  let where = {};
  function measure() {
    const p = pin.getBoundingClientRect(), rel = e => { const r = e.getBoundingClientRect(); return [r.left - p.left, r.top - p.top, r.right - p.left, r.bottom - p.top]; };
    where = { say: rel(say), line: rel(line), panel: rel(panel), svg: rel(svg) };
  }
  function region(name, w, h) {
    if (name === 'night') return small() ? [2, 2, w - 2, h - 2] : [6, 2, w - 10, h - 4];
    const sm = w < 900, g = sm ? 14 : 28;
    if (name === 'plan') return where.svg;
    if (name === 'whole') return sm ? w < 600 ? [4, where.say[3] + 6, w * 1.2, h - 62] : [10, where.say[3] + 10, w - 10, h - 74] : [Math.max(w * .37, 380), h * .1, w - 26, h - 84];
    if (sm) return name === 'open' ? [g, h < 560 ? 16 : 6, w - 52, where.panel[1] - (w >= 600 ? 84 : h < 560 ? 26 : 50)] : [g, 10, w - g, where.panel[1] - 12];
    return name === 'open' ? [where.panel[2] + 60, 22, w - 110, h - 60] : [where.panel[2] + Math.max(36, w * .062), 24, w - 30, h - 40];
  }

  let s = 0, sT = 0, rise = 0, born = 0, picked = null, peek = null, peekT = 0, pickS = 0, spinT = 0, spin = 0, last = 0, raf = 0, seen = true, hold = 0, sweep = 0;
  const go = Array(16).fill(0), hi = Array(16).fill(0), SW0 = .95, SW1 = 1.95, OUT = 2.15, IN = 3.0;
  const INTRO = 4700, read = () => { const r = stage.getBoundingClientRect(); sT = clamp((66 - r.top) / pin.clientHeight, 0, 9); if (picked && Math.abs(sT - pickS) > .3 && performance.now() > hold && document.activeElement !== rate) pick(null); where3d(); kick(); };
  function pick(k) {
    if (k) tell('model_use', 'action', 'trade'); picked = k; pickS = sT; mark(k); kick();
  }
  rows.forEach((r, i) => { r.querySelector('button').onclick = () => pick(picked === names[i] ? null : names[i]); });
  const goTo = v => { hold = performance.now() + 2500; sT = v; window.scrollTo({ top: stage.offsetTop - 66 + v * pin.clientHeight, behavior: 'instant' }); kick(); };
  const pull = k => { pick(k); pickS = 2.02; s = Math.max(s, 1.9); goTo(2.02); };       // straight to the count, with this trade out on the ground
  line.querySelectorAll('button').forEach(b => b.onclick = () => pull(b.dataset.t));
  /* tabbing into a part that has not been scrolled to yet brings it into view */
  [[hero, 0], [count, 2.02], [plan, 3.2]].forEach(([el, v]) => el.addEventListener('focusin', () => { if (el.classList.contains('off')) goTo(v); }));

  line.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') { const b = e.target.closest('button'); peek = b ? b.dataset.t : null; kick(); } });
  line.addEventListener('pointerleave', () => { peek = null; kick(); });
  line.addEventListener('focusin', e => { peek = e.target.matches(':focus-visible') && e.target.dataset.t || null; kick(); }); line.addEventListener('focusout', () => { peek = null; kick(); });

  /* the building itself: point at a piece to see what it is, tap it to pull that trade out */
  const what = $('what'); let hov = null, asked = 0, moved = false, idle = performance.now();
  const canAsk = () => S && mode === 'stage' && !cutOn && grow === 1 && rise === 1 && s < OUT && Math.abs(s - sT) < .02;
  function point(e) {
    if (e.pointerType !== 'mouse' || px !== null || !canAsk() || performance.now() - asked < 80) return;
    asked = performance.now(); const b = pin.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, k = S.ask(x, y);
    if (k) { const i = names.indexOf(k); what.firstChild.textContent = i < 0 ? 'Foundations' : rows[i].querySelector('span').textContent; what.lastChild.textContent = i < 0 ? '832.40 m³' : fmt(qty(i)) + ' ' + cur.QTY[k].u; what.style.transform = `translate(${Math.min(x + 16, b.width - 230)}px,${Math.max(4, y - 44)}px)`; }
    what.hidden = !k; canvas.style.cursor = k ? 'pointer' : ''; if (k !== hov) hov = k; kick();
  }
  const unpoint = () => { if (hov || !what.hidden) { hov = null; what.hidden = true; canvas.style.cursor = ''; kick(); } };
  canvas.addEventListener('pointermove', point); canvas.addEventListener('pointerleave', unpoint);
  canvas.addEventListener('click', e => {
    if (moved || !canAsk()) return;
    const b = pin.getBoundingClientRect(), k = S.ask(e.clientX - b.left, e.clientY - b.top); unpoint();
    if (k === 'foundations') { pick(null); goTo(3.2); } else if (k && k !== picked) { if (s < .8) pull(k); else pick(k); } else if (picked) pick(null);
  });

  /* ---------- the section line: drag it through the building and look inside ---------- */
  const cutter = $('cutter'), Z0 = 19, Z1 = -12.6; let cutT = 0, cut = 0, cutOn = false, cutMoved = false, used = false, demo = 0, grab = [0, 0];
  const cutZ = t => Z0 + (Z1 - Z0) * t, cutAt = t => S.spot(S.edge[0], 0, cutZ(t));
  function setCut(v) { cutT = clamp(v, 0, 1); const n = Math.round(cutT * 100); cutter.setAttribute('aria-valuenow', n); cutter.setAttribute('aria-valuetext', n ? n + '% of the way through' : 'Closed'); kick(); }
  function use() { demo = 0; tell('model_use', 'action', 'turn or cut'); if (!used) { used = true; cutter.classList.add('used'); } }
  function along(x, y) {                                           // the point on the line's track nearest to the finger
    const a = cutAt(0), b = cutAt(1), dx = b[0] - a[0], dy = b[1] - a[1], want = (x - a[0]) * dx + (y - a[1]) * dy; let lo = 0, up = 1;
    for (let i = 0; i < 14; i++) { const m = (lo + up) / 2, p = cutAt(m); if ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy < want) lo = m; else up = m; } return (lo + up) / 2;
  }
  const local = e => { const b = pin.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cutter.addEventListener('pointerdown', e => { if (e.button) return; use(); cutOn = true; cutMoved = false; const p = local(e), c = cutAt(cut); grab = [p[0] - c[0], p[1] - c[1], p[0], p[1]]; cutter.setPointerCapture(e.pointerId); cutT = cut; kick(); });
  cutter.addEventListener('pointermove', e => { if (!cutOn) return; const p = local(e); if (Math.hypot(p[0] - grab[2], p[1] - grab[3]) > 4) cutMoved = true; if (cutMoved) setCut(along(p[0] - grab[0], p[1] - grab[1])); });
  ['pointerup', 'pointercancel'].forEach(n => cutter.addEventListener(n, () => { cutOn = false; kick(); }));
  cutter.addEventListener('click', () => { if (cutMoved) { cutMoved = false; return; } use(); setCut(cutT > .3 ? 0 : .6); });
  cutter.addEventListener('keydown', e => { const d = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05, PageUp: .2, PageDown: -.2, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); use(); setCut(cutT + d); } });

  /* ---------- add a storey, take one off: everything is counted again ---------- */
  const less = $('less'), more = $('more'), high = () => small() ? 8 : 9; let n = 6, own = 6, dir = 0, level = 0, swapped = true;
  function fill() { rows.forEach((r, i) => r.querySelectorAll('dd').forEach((d, j) => { const q = cur.QTY[names[i]].more[j]; d.textContent = fmt(q[1]) + ' ' + q[2]; })); $('storeys').textContent = n; less.disabled = n <= 4; more.disabled = n >= high(); }
  function settleNow() { if (grow === 1) return; if (!swapped) { S.storeys(n); swapped = true; tagged(); } grow = 1; was = cur; }
  function storeys(to, quiet) {
    if (!S || to === n || to < 4 || to > high()) return; settleNow();
    was = cur; cur = M.model(to); dir = to > n ? 1 : -1; level = Math.min(n, to); n = to; fill(); unpoint();
    if (!quiet) own = to; if (quiet) { S.storeys(n); was = cur; tagged(); from.textContent = 'or tap any piece of the building'; $('said').textContent = ''; kick(); return; }
    tell('model_use', 'action', 'storeys'); grow = 0; swapped = dir > 0; if (swapped) { S.storeys(n); tagged(level); }
    if (picked) { const i = names.indexOf(picked); go[i] = Math.min(go[i], .66); pickS = sT; } else hold = performance.now() + 1500;
    from.textContent = 'Addenda in the bid period are included.';
    $('said').textContent = `${n} storeys, ${fmt(cur.total)} pieces.` + (chosen ? ` ${rows[names.indexOf(chosen)].querySelector('span').textContent}, ${fmt(cur.QTY[chosen].v)} ${cur.QTY[chosen].u}.` : ''); kick();
  }
  /* work out the next height while nothing is moving, so the button answers at once */
  const ahead = () => { const f = () => { if (n < high()) M.model(n + 1); }; window.requestIdleCallback ? requestIdleCallback(f) : setTimeout(f, 200); };
  less.onclick = () => storeys(n - 1); more.onclick = () => storeys(n + 1); fill();

  /* ---------- night: the building moves down beside the form, and the lights follow what has been filled in ---------- */
  const form = $('quote-form'), card = form.closest('.send'), sendBtn = form.querySelector('button[type=submit]'), none = Array(16).fill(0); let mode = 'stage', seenPin = true, seenHost = false, lit = 0, litT = 0, up = 0, stamp = 0, sent = false;
  lights = () => {
    const f = $('file-list').children.length || $('q-drawings').value.trim(), mail = $('q-email'), pc = /(\d+)%/.exec(sendBtn.textContent), done = sent; sent = card.classList.contains('is-sent');
    if (sent && !done && small()) setTimeout(() => host.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    litT = n / 6 * (sent ? 7.3 : .5 + ($('q-trade').value ? 1.5 : 0) + (f ? 2 : 0) + (mail.value && mail.checkValidity() ? 1.5 : 0) + (pc ? pc[1] / 125 : 0));
    if (sent && S) S.mark(($('received-ref').querySelector('strong') || {}).textContent || ''); kick();
  };
  ['input', 'change'].forEach(e => form.addEventListener(e, () => lights()));
  { const o = new MutationObserver(() => lights()); o.observe($('file-list'), { childList: true }); o.observe(card, { attributes: true, attributeFilter: ['class'] }); o.observe(sendBtn, { childList: true, characterData: true, subtree: true }); }
  function where3d() {
    if (!S) return;
    if (mode === 'stage' && sT > 3.15 && (s > 3.1 || !seenPin)) { s = sT; settleNow(); if (picked) pick(null); acts(1, 1); if (n !== own) storeys(own, true); lights(); mode = 'night'; host.append(canvas); canvas.style.opacity = ''; px = null; spinT = 0; up = Math.min(up, seenHost ? 1 : 0); S.size(); if (seenHost) dusk(last || performance.now()); }
    else if (mode === 'night' && sT < 3.05) { mode = 'stage'; pin.prepend(canvas); px = null; spinT = spin = 0; s = seenPin && sT > 2.9 ? 3.05 : sT; measure(); S.size(); stage3d(performance.now(), 0); }
    seen = mode === 'night' ? seenHost : seenPin;
  }
  function dusk(now) {
    const dt = Math.min(48, now - last); last = now; let busy = up < 1; up = Math.min(1, up + dt / 1900);
    if (up > .8) { if (Math.abs(litT - lit) > .004) { lit += (litT - lit) * (1 - Math.exp(-dt / 520)); busy = true; } else lit = litT; }
    const st = sent && lit > litT * .85 ? 1 : 0; if (stamp !== st) { stamp = st ? Math.min(1, stamp + dt / 520) : 0; busy = true; }
    const want = spinT + (small() ? 0 : Math.sin(now / 5200) * .06); if (Math.abs(want - spin) > .0002) { spin += (want - spin) * Math.min(1, dt / 200); busy = true; }
    S.draw({ rise: (1 - Math.pow(1 - up, 1.6)) * 1.08, open: 0, flat: 0, ghost: 0, clear: 0, go: none, hi: none, view: ['night', null, 0], pickT: 0, spin, night: 1, lit, stamp, sun: 1.6, busy });
    if (busy || (!small() && now - idle < 30000)) kick();
  }

  const shownQ = Array(9).fill(-1); let shownSum = -1;
  function lists() {                                              // the numbers run up as each trade turns yellow
    const f = seg(s, SW0, SW1) * 9; let sum = 0;
    rows.forEach((r, i) => {
      const t = picked || rise < 1 ? 1 : clamp((f - i) * 1.6, 0, 1), v = Math.round(qty(i) * ease(t));
      if (shownQ[i] !== v) { shownQ[i] = v; qOut[i].textContent = v ? fmt(v) + ' ' + cur.QTY[names[i]].u : ''; if (names[i] === chosen) total(); }
      const now = picked ? names[i] === picked : hov ? names[i] === hov : f > i && f < i + 1 && f < 9;
      r.classList.toggle('on', now); r.classList.toggle('wait', !picked && f <= i);
      sum += (was.each[i] + (cur.each[i] - was.each[i]) * ease(grow)) * ease(t);
    });
    const n = Math.round(sum); if (n !== shownSum) { shownSum = n; $('sum').textContent = fmt(n); }
    return f;
  }
  const show = (el, o) => { el.style.opacity = o; el.classList.toggle('off', o < .01); };

  const pace = [], slow = []; let moving = false, stop = false, judged = false, away = false;
  document.addEventListener('visibilitychange', () => { away = true; });
  function frame(now) {
    raf = 0; if (!seen || stop || !S) return; if (mode === 'night') { last = Math.max(last, now - 48); dusk(now); return; }
    const gapMs = now - last, dt = Math.min(48, gapMs); last = now;
    if (!KEEP && !judged && born && rise > .24 && !document.hidden) {                 // too slow here? then show the pictures instead
      pace.push(gapMs);
      if (pace.length === 22 || now - born > 3700) { judged = true; const v = pace.slice(2).sort((a, b) => a - b); if (!away && v[v.length >> 1] > 70) { stop = true; still(); tell('home_view', 'mode', 'still, too slow'); return; } }
    }
    if (!KEEP && moving && gapMs < 400) { slow.push(gapMs); if (slow.length === 24) { slow.sort((a, b) => a - b); if (slow[12] > 30 && S.ease()) measure(); slow.length = 0; } } else slow.length = 0;   // struggling: draw a little coarser
    if (!born) born = now;
    if (rise < 1) { rise = Math.min(1, (now - born) / INTRO); if (sT > .1) rise = 1; if (rise === 1) { tell('home_view', 'mode', '3d'); S.warm(); if (sT < .02 && !used) demo = now + 900; } }
    stage3d(now, dt);
  }
  function stage3d(now, dt) {
    const k = 1 - Math.exp(-dt / 95); let busy = rise < 1;
    if (Math.abs(sT - s) > .0004) { s += (sT - s) * k; busy = true; } else s = sT;
    const kp = dt / 1500; names.forEach((n, i) => { const to = n === picked ? 1 : 0; if (go[i] !== to) { go[i] = to ? Math.min(1, go[i] + kp) : Math.max(0, go[i] - kp * 1.5); busy = true; } });
    if (grow < 1) { grow = Math.min(1, grow + dt / 1500); busy = true; if (!swapped && grow > .6) { S.storeys(n); swapped = true; tagged(); } if (grow === 1) { was = cur; ahead(); } }
    let show1 = cutT; if (demo) { const d = (now - demo) / 3000; busy = true; if (sT > .02 || d >= 1) demo = 0; else show1 = d < 0 ? 0 : .64 * ease(seg(d, 0, .42)) * (1 - ease(seg(d, .62, 1))); }
    const cutWant = show1 * (1 - seg(s, .02, .2)); if (Math.abs(cutWant - cut) > .0015) { cut += (cutWant - cut) * Math.min(1, dt / (cutOn ? 40 : 110)); busy = true; } else cut = cutWant;
    const sway = small() || cut > 0 || cutOn ? 0 : Math.sin(now / 4200) * .035, want = spinT + sway; if (Math.abs(want - spin) > .0002) { spin += (want - spin) * Math.min(1, dt / 180); busy = true; }
    const wantPeek = peek && s < .3 && rise === 1 ? 1 : 0; if (Math.abs(wantPeek - peekT) > .002) { peekT += (wantPeek - peekT) * Math.min(1, dt / 170); busy = true; } else peekT = wantPeek;
    const f = lists();
    const open = ease(seg(s, .12, .85)), q = seg(s, OUT, IN), pt = ease(clamp(Math.max(...go) * 1.25, 0, 1)) * (1 - seg(q, 0, .3));
    names.forEach((n, i) => { const to = wantPeek ? (n === peek ? 1 : 0) : hov ? (n === hov && !picked ? 1 : 0) : !picked && q === 0 && s > SW0 - .02 && f > i && f < i + 1 && f < 9 ? 1 : 0; if (Math.abs(hi[i] - to) > .004) { hi[i] += (to - hi[i]) * Math.min(1, dt / 70); busy = true; } else hi[i] = to; });
    const col = ease(seg(q, .5, .82)); for (let i = 9; i < 16; i++) hi[i] = col;
    const over = ease(seg(q, .12, .9)), ink = seg(q, .92, 1);
    const sw1 = !picked && q === 0 && f > 0 && f < 9 && s > SW0 - .02 ? 1 : 0; if (Math.abs(sw1 - sweep) > .004) { sweep += (sw1 - sweep) * Math.min(1, dt / 160); busy = true; } else sweep = sw1;
    let lead = null, li = 0; go.forEach((g, i) => { if (g > li) { li = g; lead = names[i]; } });
    const lift = seg(rise, .2, 1), r0 = 1 - Math.pow(1 - lift, 1.6), late = ease(seg(s, .12, .85)) * .45 * (1 - ease(seg(q, 0, .4)));
    { const to = q > .72 ? 6 : own; if (n !== to) storeys(to, true); }                // the drawing is for six storeys; everywhere else the visitor's height stays
    S.draw({ rise: Math.min(r0 * 1.08, 1 - .845 * ease(seg(q, 0, .62))), open: Math.max(open, peekT * .3) * (1 - ease(seg(q, 0, .4))) * (1 - pt), flat: ease(seg(q, .72, .94)), ghost: Math.max(pt, sweep * .95, peekT * .7), clear: ink >= 1 ? 1 : 0, go, hi, view: q > 0 ? ['open', 'plan', over] : ['whole', 'open', open], pick: lead, pickT: pt, spin, busy,
      plot: ease(seg(rise, 0, .25)), sun: lift < 1 ? ease(lift) : 1 + late, cut: cut > .001 ? cutZ(cut) : undefined, fresh: grow < 1 && (dir > 0 || !swapped) ? [level, dir > 0 ? grow : 1 - grow / .6] : null, settle: grow === 1 ? 1 : dir > 0 ? Math.min(1, grow / .55) : swapped ? (grow - .6) / .4 : 1 });

    acts(q, ink);
    const ca = rise < 1 ? 0 : 1 - seg(s, .05, .15); cutter.hidden = ca < .01; if (ca >= .01) { const p = cutAt(cut), p2 = cutAt(Math.min(1.2, cut + .1)); cutter.style.opacity = ca; cutter.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; cutter.style.setProperty('--a', Math.atan2(p2[1] - p[1], p2[0] - p[0]).toFixed(3) + 'rad'); }
    const tf = seg(open, .8, 1) * (1 - pt) * (1 - seg(q, 0, .08)) * (grow < 1 ? ease(seg(grow, .6, 1)) : 1); tags.style.opacity = tf;
    let above = 1e4; if (tf > 0) tag.forEach((t, i) => { const p = S.spot(S.hw + 3.2, S.levelY(i, open), S.hd - (i > 1 ? 8 : 0)), fits = above - p[1] > 13 && p[1] > 14; t.hidden = !fits; if (!fits) return; above = p[1]; t.style.transform = `translate(${p[0].toFixed(1)}px,${(p[1] - 11).toFixed(1)}px)`; });
    moving = busy; if (hov && (q > 0 || Math.abs(s - sT) > .02)) unpoint();
    if (busy || (!small() && s < 2.3 && now - idle < 30000)) kick();          // stands still once nobody is there
    if (s > 3.15) where3d();
  }
  function acts(q, ink) {
    const hf = 1 - seg(s, .1, .42); show(hero, hf); say.style.transform = `translateY(${-s * 90}px)`;
    show(count, seg(s, .55, .85) * (1 - seg(q, 0, .16))); show(plan, seg(q, .8, 1)); svg.style.opacity = ink; canvas.style.opacity = small() ? 1 - ink : ''; plan.style.pointerEvents = ink === 1 ? '' : 'none'; plan.classList.toggle('inked', ink === 1);
  }
  function kick() { if (!raf && !stop) raf = requestAnimationFrame(frame); }

  /* a phone turned on its side, or a very low window, has no room for the model: carry on with the pictures, at the same place */
  let wide = innerWidth; addEventListener('resize', () => {
    const turned = innerWidth !== wide || !matchMedia('(pointer: coarse)').matches; wide = innerWidth; if (!live || !turned || innerHeight >= 500) return;
    const at = mode === 'night' ? $('quote') : s < .5 ? hero : s < 2.6 ? count : plan; stop = true; still(); at.scrollIntoView({ block: 'start', behavior: 'instant' });
  });

  let px = null, s0 = 0;
  ['pointermove', 'scroll', 'keydown'].forEach(n => addEventListener(n, () => { const was = idle; idle = performance.now(); if (idle - was > 30000) kick(); }, { passive: true }));
  canvas.addEventListener('pointerdown', e => { moved = false; use(); if (mode === 'stage' && s > OUT) return; px = e.clientX; s0 = spinT; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (px === null) return; if (Math.abs(e.clientX - px) > 6) { moved = true; unpoint(); } spinT = clamp(s0 - (e.clientX - px) / 260, -1.1, 1.6); kick(); });
  ['pointerup', 'pointercancel'].forEach(n => canvas.addEventListener(n, () => { px = null; }));

  const fonts = document.fonts ? Promise.race([Promise.all(['800 20px "Big Shoulders"', '500 12px "IBM Plex Mono"', '600 15px "IBM Plex Sans"', '400 15px "IBM Plex Sans"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve();
  fonts.then(() => {
    if (!live) return;
    measure();
    try { S = M.start(canvas, { small: small(), region, dpr: window.DPR }); } catch (e) { console.warn(e); return still(); }
    canvas.classList.add('ready');
    addEventListener('scroll', read, { passive: true }); read(); s = sT; if (s > .1) rise = 1;
    let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { if (!S || mode !== 'stage') return; measure(); S.size(); read(); }, 60); }).observe(pin);
    let t2; new ResizeObserver(() => { clearTimeout(t2); t2 = setTimeout(() => { if (S && mode === 'night') { S.size(); dusk(performance.now()); } }, 60); }).observe(host);
    new IntersectionObserver(e => { seenPin = e[e.length - 1].isIntersecting; document.body.classList.toggle('in-stage', seenPin); where3d(); if (seen) { last = performance.now(); kick(); } }).observe(pin);
    new IntersectionObserver(e => { seenHost = e[e.length - 1].isIntersecting; where3d(); if (seen) { last = performance.now(); kick(); } }, { rootMargin: '0px 0px -12% 0px' }).observe(host);
    canvas.addEventListener('webglcontextlost', () => { stop = true; still(); });
    lights(); ahead(); if (window.KEEP3D) window.STAGE = { setCut(v) { use(); cut = v; setCut(v); }, storeys, get n() { return n; }, get mode() { return mode; }, get lit() { return lit; }, get cut() { return cut; }, jump(v, r) { s = sT = v; if (r !== undefined) { rise = r; born = performance.now() - r * INTRO; } kick(); }, pick, get s() { return s; }, set go1(k) { names.forEach((n, i) => { go[i] = n === k ? 1 : 0; }); } };
    last = performance.now(); kick();
  });
})();
