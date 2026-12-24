/* SharpBid homepage model.
   The building is the fictitious sample project behind SharpBid's published concrete sample:
   six storeys over one parkade level, on the S-101 grid (7 bays of 8.4 m by 4 bays of 8.0 m).
   One instance per real piece, in metres. Every count on the page comes from the pieces made here,
   and make(n) can build it n storeys high, so adding a storey recounts everything.
   All movement runs on the graphics card, so a phone only has to redraw, not recalculate. */
(function () {
  const T = window.THREE, BX = 8.4, BZ = 8, W = 58.8, D = 32;
  const Y0 = .06, TOPF = .9;                         // the sheet, and the top of the footings on it
  const P1 = TOPF, L1 = P1 + 3.5, H1 = 4.2, H = 3.1; // parkade, level 1, storey heights
  const yOf = l => l === 1 ? L1 : L1 + H1 + (l - 2) * H, GAP = 4.1;     // GAP: how far each storey lifts when the building opens
  const TR = ['concrete', 'framing', 'drywall', 'ceilings', 'flooring', 'glazing', 'envelope', 'metals', 'painting'];
  const FD = ['SF1', 'SF2', 'F1', 'F2', 'MF1', 'WC', 'SOG'];
  const FCOL = ['#E68D4C', '#C5635C', '#8DBFE8', '#A89DE2', '#8DCFD2', '#16232B', '#DDF1E5'];   // the S-101 markup colours, as they sit on white paper
  const idx = {}; TR.forEach((k, i) => idx[k] = i); FD.forEach((k, i) => idx[k] = 9 + i);

  const pad1 = [], pad2 = [], panelTurn = Math.PI / 2;
  for (let i = 1; i < 7; i++) for (let j = 1; j < 4; j++) if (!((i === 3 || i === 4) && j < 3)) pad1.push([i * BX, j * BZ]);
  for (let i = 1; i < 7; i++) pad2.push([i * BX, 0, 0], [i * BX, D, 0]);
  for (let j = 1; j < 4; j++) pad2.push([.85, j * BZ, 1], [W, j * BZ, 1]);
  const tone = { white: '#ffffff', conc: '#e4e8e3', panel: '#fbfcfa', pale: '#eef1ec', glass: '#aebfc5', ink: '#22323b', stud: '#cfd8d8', mid: '#dbe1dc' };

  /* ---------- the pieces, for a building of so many storeys ---------- */
  function make(LEVELS) {
  const TOP = LEVELS + 1, ROOF = yOf(TOP);
  const geoms = { box: [], win: [], rail: [], stair: [] }, kinds = {};
  // id, geometry, trade, level, centre, size, turn, explode offset, options
  function add(id, g, tr, l, x, y, z, sx, sy, sz, ry, ox, oy, oz, o) {
    o = o || {};
    const p = { id, tr: idx[tr], l, x: x - W / 2, y, z: z - D / 2, sx, sy, sz, ry: ry || 0, ox: ox || 0, oy: oy || 0, oz: oz || 0,
      tone: o.tone || 'white', ln: o.ln === undefined ? 1 : o.ln, out: !!o.out, t: o.t, q: o.q || 0, lay: o.lay || 0, n: o.n || 1 };        // n: sheets in the piece
    geoms[g].push(p); (kinds[id] = kinds[id] || []).push(p); return p;
  }

  // foundations, to S-101
  const F = (k, x, z, sx, sy, sz, y, t) => add(k, 'box', k, 0, x, y, z, sx, sy, sz, 0, 0, 0, 0, { t, tone: 'conc', out: true });
  F('SOG', W / 2, D / 2, W, .15, D, P1 + .02, .05);
  [0, D].forEach(z => F('SF1', 1.35 + 57.95 / 2, z, 57.95, .4, 1, Y0 + .5, .02));
  F('SF1', W, D / 2, 1, .4, 31, Y0 + .5, .02);
  F('SF2', .6, D / 2, 1.5, .4, 33, Y0 + .5, .02);
  pad1.forEach(p => F('F1', p[0], p[1], 3, .75, 3, Y0 + .4, .0));
  pad2.forEach(p => F('F2', p[0], p[1], p[2] ? 2 : 2.4, .6, p[2] ? 2.4 : 2, Y0 + .45, .0));
  F('MF1', 29.4, 12, 10.4, .9, 10, Y0 + .45, .03);
  const pw = 3.5, wy = P1 + pw / 2;
  const wall = (x, z, sx, sz) => F('WC', x, z, sx, pw, sz, wy, .07);
  wall(W / 2, D, W + .3, .3); wall(0, D / 2, .3, D); wall(W, D / 2, .3, D); wall(25.65, 0, 51.6, .3); wall(58.3, 0, 1.2, .3);
  pad1.forEach(p => F('WC', p[0], p[1], .5, pw, .5, wy, .08));
  [[29.4, 8, 8.7, .3], [29.4, 16, 8.7, .3], [25.2, 12, .3, 8], [33.6, 12, .3, 8], [28.2, 12, .3, 8], [26.7, 13.1, 3, .3]].forEach(a => wall(...a));

  // which bays exist on each level: a full first floor, a long block above it, the top floor set back
  const span = l => l === 1 ? [0, W, 0, D] : l < LEVELS ? [0, W, 0, 24] : [BX, W, 0, 24];
  const inCore = (x, z) => x > 25.2 && x < 33.6 && z > 8 && z < 16;
  const tm = (l, k) => .16 + (l - 1) * .63 / LEVELS + k;    // when a piece goes in while the building goes up
  for (let l = 1; l <= TOP; l++) {
    const s = span(Math.min(l, LEVELS)), y = yOf(l);
    for (let x = s[0]; x < s[1] - 1; x += BX) for (let z = s[2]; z < s[3] - 1; z += BZ)
      add('slab', 'box', 'concrete', l, x + BX / 2, y - .13, z + BZ / 2, BX, .25, BZ, 0, 0, 0, 0, { tone: 'conc', out: true, t: tm(l, 0), q: BX * BZ * .25 });
    if (l === 2) for (let x = 0; x < W - 1; x += BX) add('slab', 'box', 'concrete', 2, x + BX / 2, y - .13, 28, BX, .25, 8, 0, 0, 0, 0, { tone: 'conc', out: true, t: tm(2, 0), q: BX * 8 * .25 });
    if (l === LEVELS) for (let z = 0; z < 24; z += BZ) add('slab', 'box', 'concrete', l, BX / 2, y - .13, z + BZ / 2, BX, .25, BZ, 0, 0, 0, 0, { tone: 'conc', out: true, t: tm(l, 0), q: BX * BZ * .25 });
  }
  for (let l = 1; l <= LEVELS; l++) {
    const s = span(l), y = yOf(l), h = l === 1 ? H1 : H, ch = h - .25, cy = y + ch / 2, up = .9;
    for (let x = s[0]; x <= s[1] + .1; x += BX) for (let z = s[2]; z <= s[3] + .1; z += BZ) {
      if (inCore(x + .01, z + .01) || inCore(x - .01, z - .01)) continue;
      const px = Math.min(s[1] - .75, Math.max(s[0] + .75, x)), pz = Math.min(s[3] - .75, Math.max(s[2] + .75, z));
      add('column', 'box', 'concrete', l, px, cy, pz, .5, ch, .5, 0, 0, 0, 0, { tone: 'conc', out: true, t: tm(l, .03), q: .25 * ch, lay: 1 });
    }
    const cw = (x, z, sx, sz, r) => add('core', 'box', 'concrete', l, x, cy, z, Math.max(sx, sz), ch, .3, r, 0, 0, 0, { tone: 'conc', out: true, t: tm(l, .04), q: sx * sz * ch, lay: 1 });
    cw(29.4, 8, 8.7, .3, 0); cw(29.4, 16, 8.7, .3, 0); cw(28.2, 12, .3, 7.7, panelTurn);
    [[9.55, 3.1], [14.45, 3.1]].forEach(([z, d]) => { cw(25.2, z, .3, d, panelTurn); cw(33.6, z, .3, d, panelTurn); });
    for (let k = 0; k < 2; k++) add('stair', 'stair', 'metals', l, 30.6 + k * 1.5, y + h * (k + .5) / 2, 12, 1.3, h / 2, 4.6, k ? Math.PI : 0, 0, .4, 0, { tone: 'ink', ln: 0, t: tm(l, .06) });
  }
  // penthouse over the core
  [[29.4, 7.4, 9.6, 0], [29.4, 16.6, 9.6, 0], [24.6, 12, 9.2, 1], [34.2, 12, 9.2, 1]].forEach(([x, z, w, r]) => {
    const n = Math.round(w / 1.2); for (let i = 0; i < n; i++) { const o = (i + .5) * w / n - w / 2;
      add('panel', 'box', 'envelope', TOP, x + (r ? 0 : o), ROOF + 1.45, z + (r ? o : 0), w / n - .05, 2.6, .12, r ? panelTurn : 0, r ? Math.sign(x - 29.4) * 2 : 0, 1.5, r ? 0 : Math.sign(z - 12) * 2, { tone: 'panel', out: true, t: .93, q: 2.6 * w / n, lay: 1 }); }
  });
  add('slab', 'box', 'concrete', TOP, 29.4, ROOF + 2.85, 12, 9.7, .2, 9.3, 0, 0, 1.5, 0, { tone: 'conc', out: true, t: .95, q: 9.7 * 9.3 * .2 });

  // partitions: 1.2 m modules, two studs and a board each side, track top and bottom. ply: layers of board on each side, [1, 2] for a rated wall with its second layer on one side
  function run(l, x, z, len, turn, ply) {
    const y = yOf(l), h = (l === 1 ? H1 : H) - .3, n = Math.max(1, Math.round(len / 1.2)), w = len / n, cx = turn ? 0 : 1, cz = turn ? 1 : 0, r = turn ? panelTurn : 0, layers = ply || [1, 1];
    for (let i = 0; i < n; i++) {
      const o = (i + .5) * w, px = x + cx * o, pz = z + cz * o;
      [-.25, .25].forEach(k => add('stud', 'box', 'framing', l, px + cx * k * w, y + h / 2, pz + cz * k * w, .06, h, .09, r, 0, .7, 0, { tone: 'stud', ln: .02, t: tm(l, .07), q: h, lay: 1 }));
      [-1, 1].forEach((s, e) => { const k2 = layers[e], off = .055 + .0125 * k2; add(k2 > 1 ? 'rated' : 'board', 'box', 'drywall', l, px + cz * s * off, y + h / 2, pz + cx * s * off, w - .02, h, .025 * k2, r, 0, .7, 0, { tone: 'white', ln: .42, t: tm(l, .09), q: w * h * k2, lay: 1, n: k2 }); });
    }
    [.02, h - .02].forEach(v => add('track', 'box', 'framing', l, x + cx * len / 2, y + v, z + cz * len / 2, len, .04, .1, r, 0, .7, 0, { tone: 'stud', ln: .02, t: tm(l, .065), q: len }));
    [-1, 1].forEach((s, e) => add('paint', 'box', 'painting', l, x + cx * len / 2 + cz * s * (.07 + .025 * layers[e]), y + h / 2, z + cz * len / 2 + cx * s * (.07 + .025 * layers[e]), len - .06, h - .04, .012, r, 0, .7, 0, { tone: 'white', ln: .5, t: tm(l, .11), q: len * h, lay: 1 }));
  }
  // a dropped board ceiling, in sheets, with its coat of paint underneath
  function drop(l, x0, x1, z0, z1) {
    const y = yOf(l) + H - .42, nx = Math.max(1, Math.round((x1 - x0) / 1.2)), nz = Math.max(1, Math.round((z1 - z0) / 2.4)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) add('lid', 'box', 'drywall', l, x0 + (i + .5) * dx, y, z0 + (j + .5) * dz, dx - .03, .025, dz - .03, 0, 0, 1.15, 0, { tone: 'white', ln: .34, t: tm(l, .1), q: dx * dz });
    add('coat', 'box', 'painting', l, (x0 + x1) / 2, y - .03, (z0 + z1) / 2, x1 - x0 - .06, .012, z1 - z0 - .06, 0, 0, 1.15, 0, { tone: 'white', ln: .3, t: tm(l, .11), q: (x1 - x0) * (z1 - z0) });
  }
  function door(l, x, z, turn) { add('door', 'box', 'painting', l, x, yOf(l) + 1.05, z, .92, 2.1, .16, turn ? panelTurn : 0, 0, .7, 0, { tone: 'mid', t: tm(l, .11), q: 2, lay: 1 }); }
  const floor = (id, l, x0, x1, z0, z1, tn) => add(id, 'box', 'flooring', l, (x0 + x1) / 2, yOf(l) + .03, (z0 + z1) / 2, x1 - x0 - .12, .03, z1 - z0 - .12, 0, 0, .25, 0, { tone: tn, ln: .8, t: tm(l, .1), q: (x1 - x0) * (z1 - z0) });
  let suites = 0;
  for (let l = 2; l <= LEVELS; l++) {
    const s = span(l), y = yOf(l);
    for (let x = s[0]; x < s[1] - 1; x += BX) {
      const core = Math.abs(x - 25.2) < .1;
      [0, 1].forEach(sd => {                              // a suite on the north side, one on the south
        const zf = sd ? 24 : 0, dir = sd ? -1 : 1, deep = core ? 7.6 : 11.1, seg = (a, b) => [Math.min(zf + dir * a, zf + dir * b), Math.abs(b - a)];
        suites++;
        const add1 = (dx, a, b, ply) => { const g = seg(a, b); run(l, x + dx, g[0], g[1], true, ply); };
        const flat = (dx, len, at, ply) => run(l, x + dx, zf + dir * at, len, false, ply), way = (dx, at, turn) => door(l, x + dx, zf + dir * at, turn), fz = (p, q) => { const g = seg(p, q); return [g[0], g[0] + g[1]]; };
        const lay = (id, x0, x1, p, q, tn) => { const g = fz(p, q); floor(id, l, x + x0, x + x1, g[0], g[1], tn); }, lid = (x0, x1, p, q) => { const g = fz(p, q); drop(l, x + x0, x + x1, g[0], g[1]); };
        if (x > s[0] + .1) add1(0, .5, deep, [2, 2]);                                              // to the suite next door
        add1(4.2, .5, 4.7); flat(.1, 3.1, 4.7); way(3.7, 4.7);                                // bedroom
        flat(.1, .7, 3.95); way(1.3, 3.95); flat(1.8, .7, 3.95); add1(2.5, 4, 4.6);            // its closet
        flat(.1, 2.4, 7.3); add1(2.6, 4.8, 6.1); way(2.6, 6.6, true);                          // bathroom
        lay('carpet', .1, 4.2, .4, 4.7, 'pale'); lay('plank', 4.2, 8.3, .4, deep, 'mid'); lay('tile', .1, 2.6, 4.7, 7.3, 'conc'); lay('plank', 2.6, 4.2, 4.7, deep, 'mid');
        lid(.1, 2.6, 4.75, 7.25); lid(2.65, 4.2, 4.75, deep);
        if (!core) {
          flat(.1, 2.4, 9.4); add1(2.6, 7.4, 7.9); add1(2.6, 8.85, 10); way(2.6, 8.4, true); way(2.6, 10.5, true);   // laundry, then a coat closet
          lay('tile', .1, 2.6, 7.3, 9.4, 'conc'); lay('plank', .1, 2.6, 9.4, deep, 'mid'); lid(.1, 2.6, 7.35, 9.35); lid(.1, 2.6, 9.45, 11.05); lid(4.2, 8.3, 8.6, 11.05);
          flat(.1, 6.7, 11.1, sd ? [2, 1] : [1, 2]); way(7.5, 11.1);                                              // to the corridor
        }
      });
      if (!core) {
        floor('carpet', l, x, x + BX, 11.2, 12.8, 'pale');
        for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) add('act', 'box', 'ceilings', l, x + .6 + i * 1.2, y + H - .5, 11.6 + j * .8, 1.17, .03, .58, 0, 0, 1.25, 0, { ln: .34, t: tm(l, .1), q: .72 });
      }
    }
  }
  // level 1: lobby, amenity and shops
  for (let i = 0; i < 49; i++) for (let j = 0; j < 53; j++) {
    const x = .6 + i * 1.2, z = .3 + j * .6; if (z > D - .3 || (x > 24.8 && x < 34 && z > 7.6 && z < 16.4)) continue;
    add('act', 'box', 'ceilings', 1, x, yOf(2) - .75, z, 1.17, .03, .57, 0, 0, 1.4, 0, { ln: .34, t: tm(1, .1), q: .72 });
  }
  [[8.4, 16.4, 15.2], [16.8, .4, 23], [42, .4, 31], [50.4, 16.4, 15.2]].forEach(([x, z, n]) => run(1, x, z, n, true, [2, 2]));
  run(1, 0.4, 16.2, 16.3, false, [2, 2]); run(1, 42.1, 16.2, 16.3, false, [2, 2]); [[16.8, 23.9, 1], [42, 31.4, 1], [29.4, 7.8, 0]].forEach(a => door(1, a[0], a[1], a[2]));
  for (let x = 0; x < W - 1; x += BX) for (let z = 0; z < D - 1; z += BZ) if (!inCore(x + 1, z + 1)) floor('tile', 1, x, x + BX, z, z + BZ, 'conc');

  // outside walls
  const M = BX / 6;
  function face(l, side, s) {
    const alongX = side < 2, len = alongX ? s[1] - s[0] : s[3] - s[2], n = Math.round(len / (alongX ? M : 4 / 3)), w = len / n, y = yOf(l), h = l === 1 ? H1 : H;
    const n0 = [[0, 1], [0, -1], [1, 0], [-1, 0]][side], fx = side === 2 ? s[1] : s[0], fz = side === 0 ? s[3] : s[2];
    for (let i = 0; i < n; i++) {
      const c = (i + .5) * w, x = alongX ? s[0] + c : fx, z = alongX ? fz : s[2] + c, r = alongX ? 0 : panelTurn;
      const put = (id, g, tr, yy, off, hh, dd, ww, o) => add(id, g, tr, l, x + n0[0] * off, yy, z + n0[1] * off, ww || w - .03, hh, dd, r, n0[0] * (o.m || 2.6), .35, n0[1] * (o.m || 2.6), Object.assign({ out: true, lay: 1 }, o));
      if (l === 1) { if (i % 2 === 0) add('store', 'win', 'glazing', 1, alongX ? s[0] + (i + 1) * w : fx + n0[0] * .1, y + 1.85, alongX ? fz + n0[1] * .1 : s[2] + (i + 1) * w, w * 2 - .04, 3.7, .16, r, n0[0] * 2.6, .35, n0[1] * 2.6, { tone: 'ink', out: true, t: tm(1, .16), q: w * 2 * 3.7, lay: 1, ln: .6 });
        put('fascia', 'box', 'envelope', y + 3.95, .16, .5, .2, 0, { tone: 'panel', t: tm(1, .2), q: w * .5 }); continue; }
      const u = i % 6, flip = (l + Math.floor(i / 6)) % 2, balc = side === 0 || side === 1 ? (flip ? u < 3 : u > 2) : false;
      const inner = (yy, hh) => {
        add('board', 'box', 'drywall', l, x - n0[0] * .2, yy, z - n0[1] * .2, w - .02, hh, .025, r, 0, .7, 0, { ln: .42, t: tm(l, .09), q: w * hh, lay: 1 });
        add('paint', 'box', 'painting', l, x - n0[0] * .22, yy, z - n0[1] * .22, w - .02, hh - .04, .012, r, 0, .7, 0, { ln: .3, t: tm(l, .11), q: w * hh, lay: 1 });
      };
      const glass = side < 2 ? (balc || u === (flip ? 4 : 1)) : (i * 7 + l * 3) % 5 < 2;
      if (glass) {
        const tall = balc, gh = tall ? 2.45 : 1.75, gy = tall ? y + 1.28 : y + 1.7;
        put('window', 'win', 'glazing', gy, .12, gh, .16, 0, { tone: 'ink', t: tm(l, .16), q: w * gh, ln: .6, m: 3 });
        put('panel', 'box', 'envelope', y + h - .3, .12, .56, .16, 0, { tone: 'panel', t: tm(l, .2), q: w * .56 });
        if (!tall) { put('panel', 'box', 'envelope', y + .4, .12, .82, .16, 0, { tone: 'panel', t: tm(l, .2), q: w * .82 }); inner(y + .42, .8); }
      } else {
        put('panel', 'box', 'envelope', y + h / 2 - .03, .12, h - .06, .16, 0, { tone: 'panel', t: tm(l, .2), q: w * h });
        [-.25, .25].forEach(k => add('stud', 'box', 'framing', l, x + (alongX ? k * w : 0) - n0[0] * .1, y + 1.4, z + (alongX ? 0 : k * w) - n0[1] * .1, .06, 2.8, .15, r, n0[0] * .8, .7, n0[1] * .8, { tone: 'stud', ln: .02, t: tm(l, .07), q: 2.8, lay: 1 }));
inner(y + 1.4, 2.8);
      }
      if (balc && (u === 0 || u === 3)) {                  // one balcony per suite, three modules wide
        const bx = s[0] + (i + 1.5) * w, bz = fz + n0[1] * .95;
        add('balcony', 'box', 'concrete', l, bx, y - .12, bz, w * 3, .2, 1.7, 0, 0, 0, n0[1] * 1.2, { tone: 'conc', out: true, t: tm(l, .13), q: w * 3 * 1.7 * .2 });
        [-1, 0, 1].forEach(k => add('rail', 'rail', 'metals', l, bx + k * w, y + .52, fz + n0[1] * 1.74, w, 1.05, .06, 0, 0, .5, n0[1] * 1.9, { tone: 'ink', ln: .45, out: true, t: tm(l, .24), q: w, lay: 1 }));
        [-1, 1].forEach(k => add('rail', 'rail', 'metals', l, bx + k * w * 1.47, y + .52, fz + n0[1] * .95, 1.55, 1.05, .06, panelTurn, k * .4, .5, n0[1] * 1.5, { tone: 'ink', ln: .45, out: true, t: tm(l, .24), q: 1.55, lay: 1 }));
      }
    }
  }
  for (let l = 1; l <= LEVELS; l++) for (let sd = 0; sd < 4; sd++) face(l, sd, span(l));
  // terraces and roof
  const guard = (y, l, x0, z0, x1, z1, ox, oz) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 1.4), al = x1 !== x0; for (let i = 0; i < n; i++) { const k = (i + .5) / n; add('rail', 'rail', 'metals', l, x0 + (x1 - x0) * k, y + .55, z0 + (z1 - z0) * k, len / n, 1.1, .06, al ? 0 : panelTurn, ox, 1.2, oz, { tone: 'ink', ln: .45, out: true, t: l === TOP ? .96 : tm(l, .24), q: len / n, lay: 1 }); } };
  guard(yOf(2), 2, .2, D - .15, W - .2, D - .15, 0, 1.4); guard(yOf(2), 2, .15, 24.4, .15, D - .3, -1.4, 0); guard(yOf(2), 2, W - .15, 24.4, W - .15, D - .3, 1.4, 0);
  const TL = LEVELS, ty = yOf(TL); guard(ty, TL, .15, .2, .15, 23.8, -1.4, 0); guard(ty, TL, .3, 23.85, BX - .2, 23.85, 0, 1.4); guard(ty, TL, .3, .15, BX - .2, .15, 0, -1.4);
  const par = (x, z, len, r, ox, oz) => { const n = Math.round(len / 1.4); for (let i = 0; i < n; i++) { const o = (i + .5) * len / n - len / 2; add('panel', 'box', 'envelope', TOP, x + (r ? 0 : o), ROOF + .35, z + (r ? o : 0), len / n - .03, .75, .2, r ? panelTurn : 0, ox, 1, oz, { tone: 'panel', out: true, t: .9, q: len / n * .75, lay: 1 }); } };
  par(33.6, 0, 50.4, 0, 0, -1.5); par(33.6, 24, 50.4, 0, 0, 1.5); par(BX, 12, 24, 1, -1.5, 0); par(W, 12, 24, 1, 1.5, 0);
  const roof = (l, x0, x1, z0, z1, y) => { const nx = Math.round((x1 - x0) / 2.4), nz = Math.round((z1 - z0) / 1.2); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (i + .5) * (x1 - x0) / nx, z = z0 + (j + .5) * (z1 - z0) / nz; if (l === TOP && x > 24.4 && x < 34.4 && z > 7.3 && z < 16.7) continue;
    add('roofins', 'box', 'envelope', l, x, y + .09, z, (x1 - x0) / nx - .02, .16, (z1 - z0) / nz - .02, 0, 0, l === TOP ? 1 : .6, 0, { tone: 'pale', ln: .28, out: true, t: l === TOP ? .86 : tm(l, .14), q: (x1 - x0) / nx * (z1 - z0) / nz }); } };
  roof(TOP, BX + .2, W - .2, .2, 23.8, ROOF); roof(2, .3, W - .3, 24.3, D - .3, yOf(2)); roof(TL, .3, BX - .2, .3, 23.7, ty);

  /* ---------- quantities, in the units each trade bids in ---------- */
  const sum = id => (kinds[id] || []).reduce((a, p) => a + p.q, 0), cnt = id => (kinds[id] || []).reduce((a, p) => a + p.n, 0), SF = 10.7639, LF = 3.28084, r10 = n => Math.round(n / 10) * 10;
  const QTY = {
    concrete: { n: 'Concrete', u: 'm³', v: Math.round(sum('slab') + sum('balcony') + sum('column') + sum('core')), more: [['Suspended slabs and balconies', Math.round(sum('slab') + sum('balcony')), 'm³'], ['Columns above grade', cnt('column'), 'EA'], ['Core walls', Math.round(sum('core')), 'm³']] },
    framing: { n: 'Steel studs', u: 'LF', v: r10(sum('stud') * LF), more: [['Studs, 24 in o.c.', cnt('stud'), 'EA'], ['Track, top and bottom', r10(sum('track') * LF), 'LF']] },
    drywall: { n: 'Drywall', u: 'SF', v: 0, more: [['Walls, first layer', r10((sum('board') + sum('rated') / 2) * SF), 'SF'], ['Second layer, rated walls', r10(sum('rated') / 2 * SF), 'SF'], ['Dropped ceilings', r10(sum('lid') * SF), 'SF'], ['Sheets', cnt('board') + cnt('rated') + cnt('lid'), 'EA']] },
    ceilings: { n: 'Ceilings', u: 'SF', v: r10(sum('act') * SF), more: [['Lay-in tiles, 2 × 4', cnt('act'), 'EA']] },
    flooring: { n: 'Flooring', u: 'SF', v: 0, more: [['Vinyl plank', r10(sum('plank') * SF), 'SF'], ['Carpet', r10(sum('carpet') * SF), 'SF'], ['Tile', r10(sum('tile') * SF), 'SF']] },
    glazing: { n: 'Glazing', u: 'SF', v: 0, more: [['Windows and balcony doors', cnt('window'), 'EA'], ['Storefront', r10(sum('store') * SF), 'SF']] },
    envelope: { n: 'Envelope', u: 'SF', v: 0, more: [['Wall panels', r10((sum('panel') + sum('fascia')) * SF), 'SF'], ['Roof and terrace insulation', r10(sum('roofins') * SF), 'SF']] },
    metals: { n: 'Misc metals', u: 'LF', v: r10(sum('rail') * LF), more: [['Guardrail', r10(sum('rail') * LF), 'LF'], ['Stair flights', cnt('stair'), 'EA']] },
painting: { n: 'Painting', u: 'SF', v: 0, more: [['Walls', r10(sum('paint') * SF), 'SF'], ['Board ceilings', r10(sum('coat') * SF), 'SF'], ['Doors, both sides', cnt('door') * 2, 'SIDES']] }
  };
  // where the lines under a trade add up to it, the total is their sum
  const tot = k => QTY[k].more.reduce((a, m) => m[2] === QTY[k].u ? a + m[1] : a, 0); ['drywall', 'flooring', 'envelope', 'painting'].forEach(k => { QTY[k].v = tot(k); });
  QTY.glazing.v = r10((sum('window') + sum('store')) * SF);

  /* ---------- each trade laid out in rows on the ground, in front of the building ---------- */
  const yard = {}, WIDE = { concrete: 96, framing: 88, drywall: 84, ceilings: 84, flooring: 124, glazing: 84, envelope: 108, metals: 84, painting: 112 }, LIFT = { board: 10, rated: 10, lid: 10, slab: 6, roofins: 8, paint: 3, coat: 3, track: 4 };
  TR.forEach((k, ti) => {
    const z0 = D / 2 + 16; let z = z0, wide = 0;
    Object.keys(kinds).forEach(id => {
      const ps = kinds[id]; if (ps[0].tr !== ti) return;
      const dims = p => p.lay ? [p.sx, p.sy, p.sz] : [p.sx, p.sz, p.sy];
      const ord = ps.slice().sort((a, b) => dims(b)[1] - dims(a)[1] || dims(b)[0] - dims(a)[0] || a.l - b.l), lift = LIFT[id] || 1, gap = id === 'stud' ? .1 : id === 'act' ? .16 : .45;
      const rows = []; let row = [], w = 0;
      ord.forEach((p, n) => { p.up = n % lift; if (p.up) { p.on = ord[n - p.up]; return; } const a = dims(p)[0]; if (w + a > WIDE[k] && row.length) { rows.push([row, w]); row = []; w = 0; } row.push(p); w += a + gap; }); rows.push([row, w]);
      rows.forEach(([r, rw], ri) => {
        const deep = Math.max(...r.map(p => dims(p)[1])); let x = -(ri === rows.length - 1 && rows.length > 1 ? rows[0][1] : rw) / 2;
        r.forEach(p => { const d = dims(p); p.spot = [x + d[0] / 2, d[2] / 2 + .05, z + deep / 2]; x += d[0] + gap; });
        wide = Math.max(wide, rw); z += deep + gap * 1.4;
      });
      ord.forEach(p => { if (p.on) p.spot = [p.on.spot[0], p.on.spot[1] + p.up * (id === 'board' || id === 'rated' || id === 'lid' ? .11 : .42), p.on.spot[2]]; });
      z += 2.4;
    });
    yard[k] = { w: wide, z0, z1: z - 2.4 };
  });
  const each = TR.map(() => 0); let total = 0; Object.values(geoms).forEach(g => g.forEach(p => { each[p.tr > 8 ? 0 : p.tr] += p.n; total += p.n; }));
  const levels = ['P1']; for (let l = 1; l <= LEVELS; l++) levels.push('L' + l); levels.push('Roof');
  return { n: LEVELS, geoms, kinds, QTY, yard, each, total, suites, levels, ROOF };
  }
  const made = {}, model = n => { const has = Object.keys(made); if (!made[n]) { if (has.length > 2) has.filter(k => +k !== 6).slice(0, 1).forEach(k => { delete made[k]; }); made[n] = make(n); } return made[n]; };

  /* ---------- geometry ---------- */
  const B = (x, y, z, px, py, pz) => new T.BoxGeometry(x, y, z).translate(px || 0, py || 0, pz || 0);
  function merge(list, pane) {
    let n = 0; const ix = []; list.forEach(g => { for (const i of g.index.array) ix.push(i + n); n += g.attributes.position.count; });
    const p = new Float32Array(n * 3), m = new Float32Array(n * 3), q = new Float32Array(n); let o = 0;
    list.forEach((g, i) => { p.set(g.attributes.position.array, o * 3); m.set(g.attributes.normal.array, o * 3); if (pane && pane.includes(i)) q.fill(1, o, o + g.attributes.position.count); o += g.attributes.position.count; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(m, 3)); g.setAttribute('pane', new T.BufferAttribute(q, 1)); g.setIndex(ix); return g;
  }
  function shape(k, small) {
    if (k === 'box') return merge([B(1, 1, 1)]);
    if (k === 'win') return merge([B(1, .035, 1, 0, .4825), B(1, .035, 1, 0, -.4825), B(.05, .93, 1, -.475), B(.05, .93, 1, .475), B(.9, .93, .4)], [4]);
    if (k === 'rail') { const g = [B(1, .05, 1.4, 0, .475), B(1, .03, .8, 0, -.4)]; for (let i = 0; i <= 10; i += small ? 2.5 : 1) g.push(B(i % 5 ? .012 : .03, .9, i % 5 ? .4 : 1, i / 10 - .5 + (i === 0 ? .015 : i === 10 ? -.015 : 0), .02)); return merge(g); }
    const g = [], n = 9; for (let i = 0; i < n; i++) g.push(B(.94, .035, 1 / n + .01, 0, -.5 + (i + 1) / n, -.5 + (i + .5) / n));
    [-.48, .48].forEach(x => { const s = new T.BoxGeometry(.04, .14, Math.SQRT2); s.rotateX(-Math.PI / 4); s.translate(x, 0, 0); g.push(s); }); return merge(g);
  }

  /* ---------- how a piece moves: the same few lines go into every shader ---------- */
  const HEAD = `
    attribute vec4 a0, a1, a2, a3, a4; attribute float pane;
    uniform float uRise, uOpen, uFlat, uGhost, uClear, uNew, uGrow, uFrom, uLit, uCut; uniform float uGo[16], uHi[16]; uniform vec3 uCol[16];
    varying vec3 vTint; varying float vLine; varying float vGone; varying float vId; varying float vZ; varying float vLamp; varying float vSlab;
    float gE, gR, gL; int gT;
    float rnd(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    void piece(){ gL = floor(a2.w / 16. + .01); gT = int(a2.w - gL * 16. + .5); float g = uGo[gT]; gE = clamp((g - a3.w * .6) / .4, 0., 1.); gE = gE * gE * (3. - 2. * gE);
      gR = clamp((uRise - a1.w) / .07, 0., 1.); 
      if (gL == uNew) gR = clamp((uGrow * 1.35 - .35 - (a1.w - uFrom) / .24 * .7) / .3, 0., 1.); gR = 1. - (1. - gR) * (1. - gR); }
    vec3 turn(vec3 v){ float lay = floor(a4.w * .5 + .01); float s = lay * gE * 1.5707963, c1 = cos(s), s1 = sin(s); v = vec3(v.x, v.y * c1 + v.z * s1, v.z * c1 - v.y * s1);
      float r = a0.w * (1. - gE), c = cos(r), q = sin(r); return vec3(v.x * c + v.z * q, v.y, v.z * c - v.x * q); }
    vec3 place(vec3 p){ vec3 h = a0.xyz + a2.xyz * uOpen; if (gL > uNew) h.y -= (1. - smoothstep(0., .5, uGrow)) * (3.1 + 4.1 * uOpen); h.y += (1. - gR) * 5.; vec3 v = mix(h, a3.xyz, gE); v.y += sin(gE * 3.14159) * 9.;
      v += turn(p * a1.xyz * smoothstep(0., .45, gR)); v.y *= mix(1., .004 * a1.y, uFlat); vZ = v.z; vec3 e = a1.xyz * .5; float c = abs(cos(a0.w)), q = abs(sin(a0.w)); vSlab = step(abs(h.z - uCut), e.x * q + e.z * c + .02); return v; }
    void tint(){ int t = gT; float hi = max(uHi[t], smoothstep(0., .25, uGo[t])); vec3 base = mix(a4.rgb, vec3(.42, .52, .56), pane);
      vec3 on = mix(uCol[t], uCol[t] * .82, pane); vec3 c = mix(base, on, hi); float g = uGhost * (1. - hi);
      vTint = mix(c, vec3(.905, .925, .896), g * .93); vLine = fract(a4.w * .5 + .0001) * 2. * mix(1., .16, g); vGone = uClear * (t > 8 ? 1. : 0.); vId = float(t + 1) / 32.;
      float h = rnd(vec3(floor((a0.x + 60.) / 4.2), gL, sign(a0.z + 4.))); vLamp = uLit < 0. ? 0. : pane * (t == 5 ? 1. : 0.) * max(step(h, .1), smoothstep(0., .5, uLit - (gL - 1.) - h * .5)) * (.72 + .28 * rnd(a0.xyz)); }`;
  const uni = { uRise: { value: 1 }, uOpen: { value: 0 }, uFlat: { value: 0 }, uGhost: { value: 0 }, uClear: { value: 0 }, uAsk: { value: 0 }, uNew: { value: 99 }, uGrow: { value: 1 }, uFrom: { value: 0 }, uLit: { value: -1 }, uCut: { value: 999 }, uGo: { value: Array(16).fill(0) }, uHi: { value: Array(16).fill(0) },
    uCol: { value: TR.map(() => new T.Color('#FFD84D')).concat(FCOL.map(c => new T.Color(c))) } };
  const HEADF = 'uniform float uAsk, uCut; varying vec3 vTint; varying float vLine; varying float vGone; varying float vId; varying float vZ; varying float vLamp; varying float vSlab;\n', CUT = '#include <clipping_planes_fragment>\nif (vZ > uCut || (!gl_FrontFacing && vSlab < .5)) discard;';
  /* a piece the section line runs through shows a yellow cut face, the way a section is poched */
  const END = 'if (!gl_FrontFacing) gl_FragColor = vec4(1., .847, .302, 1.); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .86, .42), vLamp); if (uAsk > .5) gl_FragColor = vec4(vId, 0., 0., 1.);';
  const wire = (m, tint, end, cut) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, uni);
    s.vertexShader = HEAD + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'piece(); vec3 objectNormal = turn(normal);').replace('#include <begin_vertex>', 'piece(); vec3 transformed = place(position); tint();');
    s.fragmentShader = HEADF + s.fragmentShader.replace('#include <clipping_planes_fragment>', cut || CUT).replace('#include <color_fragment>', tint || '').replace('#include <dithering_fragment>', end || ''); }; return m; };

  function build(m, k, base) {
    const order = {}, all = m.geoms[k].sort((a, b) => b.out - a.out); all.forEach(p => { p.k = order[p.id] = (order[p.id] || 0) + 1; });
    const lined = k === 'stair' ? null : all.filter(p => p.ln > .05), outer = ps => ps.filter(p => p.out).length;
    return { solid: batch(m, all, base), n: all.length, out: outer(all), line: lined && batch(m, lined, EDGE), ln: lined && lined.length, lout: lined && outer(lined) };
  }
  const EDGE = new T.EdgesGeometry(B(1, 1, 1));
  function batch(m, ps, shape) {
    const n = ps.length, c = new T.Color(), a = [0, 1, 2, 3, 4].map(() => new Float32Array(n * 4));
    ps.forEach((p, i) => {
      const lift = p.l === 0 ? 0 : p.l * GAP, sp = p.spot || [0, 0, 0]; c.set(tone[p.tone]);
      a[0].set([p.x, p.y, p.z, p.ry], i * 4); a[1].set([p.sx, p.sy, p.sz, p.t], i * 4); a[2].set([p.ox, p.oy + lift, p.oz, p.tr + 16 * p.l], i * 4);
      a[3].set([sp[0], sp[1], sp[2], p.k / m.kinds[p.id].length], i * 4); a[4].set([c.r, c.g, c.b, p.lay * 2 + Math.min(.98, p.ln)], i * 4);
    });
    const q = new T.InstancedBufferGeometry(), at = shape.attributes; Object.keys(at).forEach(x => q.setAttribute(x, at[x])); if (shape.index) q.setIndex(shape.index);
    if (!at.pane) q.setAttribute('pane', new T.BufferAttribute(new Float32Array(at.position.count), 1)); a.forEach((arr, i) => q.setAttribute('a' + i, new T.InstancedBufferAttribute(arr, 4))); q.instanceCount = n; return q;
  }

  /* ---------- the drawing on the ground: S-101 before anyone has marked it up ---------- */
  const SH = { x0: 14, x1: 808, y0: 106, y1: 706 }, wx = x => (x - 112) / 11 - W / 2, wz = y => (y - 214) / 11 - D / 2;
  function sheet(px, night) {
    const cv = document.createElement('canvas'), k = px / (SH.x1 - SH.x0); cv.width = px; cv.height = Math.round((SH.y1 - SH.y0) * k);
    const g = cv.getContext('2d'); const paper = night ? '#20333E' : '#fff', dark = '#16232B', mid = night ? '#8CA7B3' : '#46575F'; g.fillStyle = paper; g.fillRect(0, 0, cv.width, cv.height); g.scale(k, k); g.translate(-SH.x0, -SH.y0);
    const ink = night ? '#B4CAD4' : dark, soft = night ? '#587280' : '#7f8c91', line = (x0, y0, x1, y1, c, w, d) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(d || []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }, box = (x, y, w, h, c, lw, d) => { g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(d || []); g.strokeRect(x, y, w, h); };
    box(24, 116, 774, 580, ink, 2); line(24, 646, 798, 646, ink, 1.4);
    const X = i => 112 + i * 92.4, Y = j => 214 + j * 88;
    for (let i = 0; i < 8; i++) line(X(i), 196, X(i), 600, soft, .8, [14, 4, 2, 4]); for (let j = 0; j < 5; j++) line(72, Y(j), 774, Y(j), soft, .8, [14, 4, 2, 4]);
    pad1.forEach(p => box(112 + p[0] * 11 - 16.5, 214 + p[1] * 11 - 16.5, 33, 33, ink, 1)); pad2.forEach(p => { const w = p[2] ? 22 : 26.4, h = p[2] ? 26.4 : 22; box(112 + p[0] * 11 - w / 2, 214 + p[1] * 11 - h / 2, w, h, ink, .9, [4, 3]); });
    box(126.85, 208.5, 637.45, 363, ink, .9, [5, 3]); box(378.2, 291, 114.4, 110, ink, 1, [5, 3]);
    line(676.85, 214, 112, 214, ink, 4); line(112, 212, 112, 568, ink, 4); line(110, 566, 760.8, 566, ink, 4); line(758.8, 568, 758.8, 212, ink, 4); line(758.8, 214, 748.35, 214, ink, 4);
    box(389.2, 302, 92.4, 88, ink, 3.4); line(422.2, 302, 422.2, 390, ink, 3); line(389.2, 358, 423, 358, ink, 3);
    pad1.forEach(p => { g.fillStyle = ink; g.fillRect(112 + p[0] * 11 - 3, 214 + p[1] * 11 - 3, 6, 6); });
    box(676.85, 170, 71.5, 40, ink, 1, [4, 3]);
    g.textAlign = 'center'; g.textBaseline = 'middle'; const say = (s, x, y, f, c, al) => { g.font = f; g.fillStyle = c || ink; g.textAlign = al || 'center'; g.fillText(s, x, y); };
    const mono = '"IBM Plex Mono", monospace', sans = '"IBM Plex Sans", Arial, sans-serif';
    const bub = (x, y, t) => { g.setLineDash([]); g.beginPath(); g.arc(x, y, 12, 0, 7); g.fillStyle = paper; g.fill(); g.strokeStyle = ink; g.lineWidth = 1.4; g.stroke(); say(t, x, y + .6, '500 12px ' + mono); };
    for (let i = 0; i < 8; i++) bub(X(i), 612.2, i + 1); 'EDCBA'.split('').forEach((t, j) => bub(59.2, Y(j), t));
    line(110.35, 150, 760.45, 150, mid, 1); line(110.35, 144, 110.35, 156, mid, 1); line(760.45, 144, 760.45, 156, mid, 1); g.fillStyle = paper; g.fillRect(312, 140, 247, 20); say('59.10 m to outside of walls', 435.4, 150, '11.5px ' + mono, mid); say('Ramp', 712.6, 190, '11px ' + mono);
    [180, 560, 690].forEach(x => line(x, 646, x, 696, ink, 1));
    g.fillStyle = '#FFD84D'; g.fillRect(103, 659, 42, 25); say('SHARP', 76, 672, '800 20px "Big Shoulders", "Arial Narrow", sans-serif'); say('BID', 124, 672, '800 20px "Big Shoulders", "Arial Narrow", sans-serif', dark);
    say('Foundation plan', 196, 664, '600 15px ' + sans, ink, 'left'); say('One parkade level below grade. Sample, fictitious project.', 196, 682, '10.5px ' + sans, mid, 'left'); say('Scale 1:200', 576, 671, '12px ' + mono, ink, 'left'); say('S-101', 744, 671, '600 24px ' + sans);
    return cv;
  }

  const boxPts = (x0, x1, y0, y1, z0, z1) => { const p = []; [x0, x1].forEach(x => [y0, y1].forEach(y => [z0, z1].forEach(z => p.push(new T.Vector3(x, y, z))))); return p; };
  const hw = W / 2, hd = D / 2, NONE = 999;
  function viewsOf(m) {
    const R = m.ROOF, v = {
      whole: { pts: boxPts(-hw, hw, 0, R + 1, -hd, 10).concat(boxPts(-hw - 5, hw + 3, 0, 0, -hd, hd + 7)), c: [0, 10, 0], az: -.56, el: .3, dist: 190 },
      open: { pts: boxPts(-hw - 2, hw + 2, 0, R + GAP * (m.n + 1) + 3, -hd, hd), c: [0, 26, 0], az: -.62, el: .47, dist: 240 },
      plan: { pts: boxPts(wx(40), wx(782), 0, 0, wz(132), wz(632)), c: [0, 0, 0], az: 0, el: Math.PI / 2 - .0004, dist: 230 },
      night: { pts: boxPts(-hw, hw, 0, R + 4, -hd, 10).concat(boxPts(-40, 40, 0, 0, -26, 29.2)), c: [0, 10, 0], az: -.5, el: .2, dist: 190 }
    };
    TR.forEach(k => { const y = m.yard[k]; v[k] = { pts: boxPts(-y.w / 2, y.w / 2, 0, 1, y.z0, y.z1).concat(boxPts(-hw, hw, 0, R, -hd, hd)), c: [0, 6, y.z1 / 2], az: -.34, el: .52, dist: 300 }; });
    return v;
  }
  window.MODEL = Object.assign({ TR, FD, model, start, NONE }, model(6));

  /* ---------- the stage ---------- */
  function start(canvas, opt) {
    const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opt.still, powerPreference: 'high-performance' });
    R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 20, 900), C = h => new T.Color(h), uLine = { value: opt.small ? .6 : .8 }, uPlot = { value: 1 }, uNight = { value: 0 };
    const sky = new T.HemisphereLight(0xffffff, 0xe3e8e4, 1.95), sun = new T.DirectionalLight(0xffffff, 1.6); scene.add(sky, sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(opt.small ? 1024 : 2048, opt.small ? 1024 : 2048); sun.shadow.bias = -.0008; sun.shadow.normalBias = .12; sun.shadow.radius = 2.5;

    /* the sheet: it comes off the plotter from left to right, and turns into a blueprint at night */
    const tex = new T.CanvasTexture(sheet(opt.small ? 2048 : 3600)); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); tex.generateMipmaps = true;
    const sw = wx(SH.x1) - wx(SH.x0), sd = wz(SH.y1) - wz(SH.y0), flat = () => new T.PlaneGeometry(sw, sd).rotateX(-Math.PI / 2);
    const plot = (m, end) => { m.onBeforeCompile = q => { q.uniforms.uPlot = uPlot; q.uniforms.uNight = uNight;
      q.vertexShader = 'varying float vX;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvX = uv.x;'); q.fragmentShader = 'uniform float uPlot, uNight; varying float vX;\n' + q.fragmentShader.replace('#include <map_fragment>', 'if (vX > uPlot) discard;\n#include <map_fragment>').replace('#include <dithering_fragment>', end); }; m.customProgramCacheKey = () => end; return m; };
    const paper = new T.Mesh(flat(), plot(new T.MeshBasicMaterial({ map: tex }), ''));
    paper.position.set((wx(SH.x0) + wx(SH.x1)) / 2, 0, (wz(SH.y0) + wz(SH.y1)) / 2);
    let texN = null; const dress = night => { if (night && !texN) { texN = new T.CanvasTexture(sheet(opt.small ? 1400 : 2000, true)); texN.colorSpace = T.SRGBColorSpace; texN.anisotropy = tex.anisotropy; } const t = night ? texN : tex; if (paper.material.map !== t) paper.material.map = t; };
    const under = new T.Mesh(flat(), plot(new T.MeshBasicMaterial({ color: 0xc9d0ca, map: tex }), 'gl_FragColor = vec4(mix(vec3(.788, .816, .792), vec3(.05, .09, .115), uNight), 1.);')); under.position.copy(paper.position).add(new T.Vector3(.25, -.12, .3));
    const shade = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: 0x16232b, opacity: .2 })); shade.position.y = .02; shade.receiveShadow = true;
    const head = new T.Mesh(new T.BoxGeometry(2.6, 1.7, 4.6), new T.MeshBasicMaterial({ color: 0xffd84d })), rail = new T.Mesh(new T.BoxGeometry(.9, .8, sd + 5), new T.MeshBasicMaterial({ color: 0x16232b }));
    [head, rail].forEach(o => { o.visible = false; });
    /* the section: a line across the sheet and the outline of the plane it cuts */
    const slit = new T.Mesh(new T.BoxGeometry(sw + 2, .08, .32), new T.MeshBasicMaterial({ color: 0xffd84d })); slit.visible = false;
    /* light from the shopfronts on the ground at night */
    const gc = document.createElement('canvas'); gc.width = 256; gc.height = 64; { const g = gc.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,216,110,.85)'); q.addColorStop(.35, 'rgba(255,216,110,.3)'); q.addColorStop(1, 'rgba(255,216,110,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 64); g.globalCompositeOperation = 'destination-in'; const e = g.createLinearGradient(0, 0, 256, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(.09, '#000'); e.addColorStop(.91, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(0, 0, 256, 64); }
    const glow = new T.Mesh(new T.PlaneGeometry(W + 10, 15).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(gc), transparent: true, depthWrite: false, opacity: 0 })); glow.position.set(0, .05, hd + 7.4); glow.visible = false;
    /* the stamp that lands on the sheet once the drawings are in */
    const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 200; const stex = new T.CanvasTexture(sc); stex.colorSpace = T.SRGBColorSpace; stex.anisotropy = tex.anisotropy;
    const stamp = new T.Mesh(new T.PlaneGeometry(33, 6.45).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: stex, transparent: true })); stamp.visible = false;
    function mark(ref) { const g = sc.getContext('2d'); g.fillStyle = '#FFD84D'; g.fillRect(0, 0, 1024, 200); g.strokeStyle = '#16232B'; g.lineWidth = 9; g.strokeRect(16, 16, 992, 168); g.fillStyle = '#16232B'; g.textBaseline = 'middle'; g.font = '600 104px "IBM Plex Sans", Arial, sans-serif'; g.fillText('Received', 52, 104); g.font = '500 62px "IBM Plex Mono", monospace'; g.textAlign = 'right'; g.fillText(ref || '', 972, 106); g.textAlign = 'left'; stex.needsUpdate = true; }
    scene.add(under, paper, shade, head, rail, slit, glow, stamp);

    const FACE = 'if (vGone > .5) discard; diffuseColor.rgb *= vTint;', NIGHT = 'if (vGone > .5) discard; diffuseColor.a *= vLine * uLine;';
    const parts = ['box', 'win', 'rail', 'stair'].map(k => {
      const base = shape(k, opt.small), face = new T.Mesh(new T.BufferGeometry(), wire(new T.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: 1.2, polygonOffsetUnits: 1 }), FACE, END));
      face.castShadow = face.receiveShadow = true; face.frustumCulled = false; face.customDepthMaterial = wire(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), '', '', '#include <clipping_planes_fragment>\nif (vZ > uCut) discard;'); scene.add(face);
      let line = null; if (k !== 'stair') { line = new T.LineSegments(new T.BufferGeometry(), wire(new T.LineBasicMaterial({ color: 0x16232b, transparent: true, depthWrite: false }), NIGHT)); const m = line.material, was = m.onBeforeCompile; m.onBeforeCompile = q => { was(q); q.uniforms.uLine = uLine; q.fragmentShader = 'uniform float uLine;\n' + q.fragmentShader; }; line.frustumCulled = false; scene.add(line); }
      return { k, base, face, line, b: null };
    });
    let m = model(6), views = viewsOf(m);
    function load(n) {
      m = model(n); views = viewsOf(m);
      parts.forEach(p => { const was = p.b; p.b = build(m, p.k, p.base); p.face.geometry = p.b.solid; if (p.line) p.line.geometry = p.b.line; if (was) { was.solid.dispose(); if (was.line) was.line.dispose(); } });
      lastShade = '';
    }

    let w = 1, h = 1, fit = {}, fitWas = null, lastShade = '', beat = false, cap = 9; const tmp = new T.Vector3(), A = new T.Matrix4();
    function seat(v, spin) { const a = v.az + spin, c = v.c; cam.position.set(c[0] + Math.sin(a) * Math.cos(v.el) * v.dist, c[1] + Math.sin(v.el) * v.dist, c[2] + Math.cos(a) * Math.cos(v.el) * v.dist); cam.up.set(0, 1, 0); if (v.el > 1.5) cam.up.set(-Math.sin(a), 0, -Math.cos(a)); cam.lookAt(c[0], c[1], c[2]); cam.updateMatrixWorld(); }
    function solve(name) {
      const v = views[name], r = opt.region(name, w, h); cam.aspect = w / h; seat(v, 0); cam.updateProjectionMatrix();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; v.pts.forEach(p => { tmp.copy(p).project(cam); x0 = Math.min(x0, tmp.x); x1 = Math.max(x1, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y); });
      const a0 = r[0] / w * 2 - 1, a1 = r[2] / w * 2 - 1, b1 = 1 - r[1] / h * 2, b0 = 1 - r[3] / h * 2, s = Math.min((a1 - a0) / (x1 - x0), (b1 - b0) / (y1 - y0));
      return { c: v.c, az: v.az, el: v.el, dist: v.dist, s: Math.log(s), tx: ((a0 + a1) / 2 - s * (x0 + x1) / 2), ty: (b0 + b1) / 2 - s * (y0 + y1) / 2 };
    }
    const mix = (a, b, t) => a + (b - a) * t, sm = t => t * t * (3 - 2 * t);
    const mixV = (a, b, t) => ({ c: a.c.map((q, i) => mix(q, b.c[i], t)), az: mix(a.az, b.az, t), el: mix(a.el, b.el, t), dist: mix(a.dist, b.dist, t), s: mix(a.s, b.s, t), tx: mix(a.tx, b.tx, t), ty: mix(a.ty, b.ty, t) });
    /* the sun, by time of day: 0 sunrise, 1 mid-morning, 2 late afternoon */
    const HOURS = [[-150, 62, 40], [-90, 150, 95], [70, 95, 135]], at = new T.Vector3(), day = [C(0xffffff), C(0xe3e8e4), C(0xffffff), C(0x16232b)], dusk = [C(0x9db4c2), C(0x2a3b46), C(0xbcd0de), C(0xb4c5ce)];
    /* st: rise open flat ghost clear, go[9], hi[16], view [from, to, amount], pick, pickT, spin, busy
           plot (sheet printed), sun, cut (section line), fresh [storey, amount], night, lit (storeys lit), stamp */
    function draw(st) {
      const night = st.night || 0, cut = st.cut === undefined ? NONE : st.cut, plotT = st.plot === undefined ? 1 : st.plot, fresh = st.fresh;
      uni.uRise.value = st.rise; uni.uOpen.value = st.open; uni.uFlat.value = st.flat; uni.uGhost.value = st.ghost; uni.uClear.value = st.clear; uni.uCut.value = cut; uPlot.value = plotT; uNight.value = night;
      uni.uNew.value = fresh ? fresh[0] : 99; uni.uGrow.value = fresh ? fresh[1] : 1; uni.uFrom.value = fresh ? .16 + (fresh[0] - 1) * .63 / m.n : 0; uni.uLit.value = night > .01 ? st.lit : -1;
      for (let i = 0; i < 16; i++) { uni.uGo.value[i] = st.go[i] || 0; uni.uHi.value[i] = st.hi[i] || 0; }
      dress(night > .5);
      const cutting = cut < NONE, inside = cutting || fresh || st.open > .001 || st.rise < .999 || st.go.some(g => g > .001);
      parts.forEach(({ b, face, line }) => { b.solid.instanceCount = inside ? b.n : b.out; if (b.line) b.line.instanceCount = inside ? b.ln : b.lout; const side = cutting ? T.DoubleSide : T.FrontSide; if (face.material.side !== side) { face.material.side = side; face.material.needsUpdate = true; } if (line) line.material.color.lerpColors(day[3], dusk[3], night); });
      sky.color.lerpColors(day[0], dusk[0], night); sky.groundColor.lerpColors(day[1], dusk[1], night); sky.intensity = mix(1.95, .5, night); sun.color.lerpColors(day[2], dusk[2], night); sun.intensity = mix(1.6, .5, night); uLine.value = mix(opt.small ? .6 : .8, opt.small ? .16 : .32, night);
      head.visible = rail.visible = plotT > 0 && plotT < 1; if (head.visible) { const x = wx(SH.x0) + sw * plotT; rail.position.set(x + .3, .5, paper.position.z); head.position.set(x + .3, .95, paper.position.z + Math.sin(plotT * 21) * (sd / 2 - 3)); }
      slit.visible = cutting; if (cutting) slit.position.set(paper.position.x, .1, cut);
      const shop = Math.max(0, Math.min(1, st.lit || 0)) * night; glow.visible = shop > .01; glow.material.opacity = shop * .75;
      const sp = st.stamp || 0; stamp.visible = sp > 0; if (sp > 0) { const q = 1 - Math.pow(1 - sp, 3); stamp.position.set(-6, .12 + (1 - q) * 14, hd + 10.6); stamp.scale.setScalar(1 + (1 - q) * .5); stamp.material.opacity = Math.min(1, sp * 3); }
      const seen = n => fitWas && st.settle < 1 ? mixV(fitWas[n], fit[n], sm(st.settle)) : fit[n];
      let v = seen(st.view[0]); if (st.view[1] && st.view[2] > 0) v = mixV(v, seen(st.view[1]), st.view[2]); if (st.pick && st.pickT > 0) v = mixV(v, seen(st.pick), st.pickT);
      const spin = st.spin * (1 - Math.min(1, Math.max(0, (v.el - .7) / .8)));
      seat(v, spin); cam.aspect = w / h; cam.near = Math.max(10, v.dist - 125); cam.far = v.dist + 190; cam.updateProjectionMatrix(); const s = Math.exp(v.s); A.set(s, 0, 0, v.tx, 0, s, 0, v.ty, 0, 0, 1, 0, 0, 0, 0, 1); cam.projectionMatrix.premultiply(A); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      const hour = Math.round((st.sun === undefined ? 1 : st.sun) * 50) / 50, i = Math.min(1, Math.floor(hour)), f = hour - i, yd = st.pickT > .01, key = [m.n, st.rise, st.open, st.flat, st.go.join(), yd, cut, hour, fresh ? fresh[1] : ''].join('|');
      if (key !== lastShade && !(opt.small && st.busy && (beat = !beat))) {           // small screens: shadows every other frame while things move
        lastShade = key; const c = sun.shadow.camera, q = yd ? 100 : 62 + Math.max(0, m.n - 6) * 5 + st.open * 8 + Math.max(0, 1 - hour) * 22; c.left = c.bottom = -q; c.right = c.top = q; c.near = 1; c.far = 460; c.updateProjectionMatrix(); sun.target.position.set(0, yd ? 0 : 14, yd ? 34 : 0);
        at.set(...HOURS[i]).lerp(tmp.set(...HOURS[i + 1]), f).setLength(200); sun.position.copy(at).add(sun.target.position); R.shadowMap.needsUpdate = true; }
      shade.material.opacity = .2 * (1 - st.flat) * (1 - night * .4);
      R.render(scene, cam);
    }
    function size() {
      const b = canvas.parentElement.getBoundingClientRect(); w = Math.max(1, Math.round(b.width)); h = Math.max(1, Math.round(b.height));
      R.setPixelRatio(Math.min(opt.dpr || window.devicePixelRatio || 1, 2, cap)); R.setSize(w, h, false); refit();
    }
    /* which trade is under this point? The last frame is drawn again, one pixel big, with each piece painted in its trade's number */
    const dot = new T.WebGLRenderTarget(1, 1), px = new Uint8Array(4), zoom = new T.Matrix4(), keep = new T.Matrix4();
    function ask(x, y) {
      const nx = x / w * 2 - 1, ny = 1 - y / h * 2, hide = [paper, under, shade, slit, glow, stamp, head, rail].concat(parts.map(p => p.line).filter(Boolean)).filter(o => o.visible);
      keep.copy(cam.projectionMatrix); zoom.set(w, 0, 0, -nx * w, 0, h, 0, -ny * h, 0, 0, 1, 0, 0, 0, 0, 1); cam.projectionMatrix.premultiply(zoom);
      hide.forEach(o => { o.visible = false; }); uni.uAsk.value = 1; R.setRenderTarget(dot); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(dot, 0, 0, 1, 1, px);
      R.setRenderTarget(null); uni.uAsk.value = 0; hide.forEach(o => { o.visible = true; }); cam.projectionMatrix.copy(keep);
      const i = px[3] ? Math.round(px[0] / 255 * 32) - 1 : -1; return i < 0 ? null : i > 8 ? 'foundations' : TR[i];
    }
    /* the section view needs its own shader: have it ready before anyone drags the line */
    function warm() { parts.forEach(p => { p.face.material.side = T.DoubleSide; p.face.material.needsUpdate = true; }); R.compile(scene, cam); parts.forEach(p => { p.face.material.side = T.FrontSide; p.face.material.needsUpdate = true; }); }
    /* coarser drawing for a slower graphics card; false when there is nothing left to give up */
    const STEPS = [1.35, 1]; function ease() { const now = R.getPixelRatio(), to = STEPS.find(q => q < now - .05); if (!to) return false; cap = to; size(); return true; }
    function refit() { fit = {}; Object.keys(views).forEach(k => { fit[k] = solve(k); }); fitWas = null; }
    function storeys(n) { const was = fit; load(n); refit(); fitWas = was; }
    function spot(x, y, z) { tmp.set(x, y, z).project(cam); return [(tmp.x + 1) / 2 * w, (1 - tmp.y) / 2 * h]; }
    load(6); size();
    return { draw, size, refit, spot, ask, ease, warm, storeys, mark, edge: [wx(SH.x0), wx(SH.x1)], levelY: (i, open) => (i === 0 ? P1 + 1.6 : i === m.n + 1 ? m.ROOF + .8 : yOf(i) + 1.4) + i * GAP * open, hw, hd, lose: () => R.dispose(), info: R.info };
  }
})();
