/* Part 2, inside the box: tokens become a matrix, the matrix passes through 96 blocks, and its rows become
   distributions. The first scene opens the box of Part 1 into three stages; each later scene enters one stage. */
(() => {
'use strict';
const { D, G3, EX, F, int, tint, ex, L0, Y3: Y, picBox, bareSegs, LANE, lane, L1, stageRect, picInside, picStack, zoomIn } = C6;
const E = D.emb;

/* ---- 1. Three stages: the box of Part 1 opens ---- */
Scene.add('inside', {
  build(S) {
    const a = picBox(S, {}), b = picInside(S, { show: false, frame: false, chips: false }), dy = L1.dimY;
    const cx = [L1.chipX + L1.chipW / 2, L1.ln1 + LANE / 2, L1.ln2 + LANE / 2];
    b.d = [S.txt('$n$ tokens', { x: cx[0], ax: 0.5, y: dy, cls: 't24' }), S.tex('n \\times d', { x: cx[1], ax: 0.5, y: dy, size: 26 }),
      S.tex('n \\times d', { x: cx[2], ax: 0.5, y: dy, size: 26 }), S.tex(`n \\times ${tint(G3.V)}`, { x: 1216, ax: 1, y: dy, size: 26 })];
    b.v = [S.txt('3 tokens', { x: cx[0], ax: 0.5, y: dy + 40, cls: 't24 sec' }), S.tex(`3 \\times ${tint(G3.d)}`, { x: cx[1], ax: 0.5, y: dy + 40, size: 26, cls: 'sec' }),
      S.tex(`3 \\times ${tint(G3.d)}`, { x: cx[2], ax: 0.5, y: dy + 40, size: 26, cls: 'sec' }), S.tex(`3 \\times ${tint(G3.V)}`, { x: 1216, ax: 1, y: dy + 40, size: 26, cls: 'sec' })];
    return { a, b };
  },
  steps: [
    (t, { a, b }) => { t.say('Inside the box there are three stages.', '', { delay: 600 });
      t.hide(a.idx).hide([a.ain, a.aout, a.strips], { delay: 200 });
      a.chips.forEach(c => t.geom(c, { x: L1.chipX, w: L1.chipW, size: 24 }, { delay: 300, dur: 800 }));
      t.cls(a.box, 'open', true, { delay: 300 }).geom(a.box, L1.frame, { delay: 300, dur: 900 }).show(b.name, { delay: 900 });
      t.show(b.ain, { delay: 1100, y: 0 }).show(b.stages, { delay: 1200, lag: 220 }); },
    (t, { b }) => { t.say('The first stage turns the $n$ tokens into a matrix $X$ of $n$ rows and $d$ columns: each token becomes a row of $d$ numbers.');
      t.show(b.ln1, { lag: 140, y: 0 }).show([b.d[0], b.d[1]], { delay: 500 }); },
    (t, { b }) => { t.say(`The ${G3.L} blocks of the second stage change the numbers in this matrix, but never its shape.`);
      t.show(b.ln2, { lag: 140, y: 0 }).show(b.d[2], { delay: 500 }); },
    (t, { b }) => { t.say(`The last stage turns each row into a distribution over the ${int(G3.V)} tokens of the vocabulary.`);
      t.draw(b.aout, { lag: 80, dur: 350 }).show(b.strips, { delay: 300, lag: 140 }).show(b.d[3], { delay: 700 }); },
    (t, { b }) => { t.say(`In GPT-3, $d$ = ${int(G3.d)}: every token becomes a row of ${int(G3.d)} numbers.`);
      t.show(b.v, { lag: 120 }); },
  ] });

/* ---- 2. From tokens to a matrix: the rows of W_E ---- */
Scene.add('lookup', {
  build(S) {
    const P = S.group(), C = S.group(), p = picInside(P, {}), r = { P, C, p };
    C.root.style.opacity = 0;
    const order = ['Bangladesh', 'India', 'beat'], TY = [214, 302, 390], lx = 560, cx = 576, xx = 960;
    r.chips = EX.tokens.map((w, i) => C.chip(w, { x: 64, y: Y[i] - 28, w: 176, h: 56, size: 24, show: true }));
    r.name = C.tex('W_E', { x: cx, y: 112, size: 34, show: true });
    r.rows = {};
    order.forEach((w, j) => {
      C.txt(w, { x: lx, ax: 1, y: TY[j], ay: 0.5, cls: 't22 mono sec', show: true });
      r.rows[w] = C.cells({ x: cx, y: TY[j] - 24, vals: E.WE[w], cw: 60, ch: 48, cls: 'w', dots: true, show: true });
    });
    [170, 258, 346, 434].forEach(y => [0, 1, 2].forEach(k => C.circle(cx + 61.5, y - 9 + k * 9, 2.5, 'fq', { show: true })));
    r.xname = C.tex('X', { x: xx, y: 126, size: 34 });
    r.x = EX.tokens.map((w, i) => C.cells({ x: xx, y: Y[i] - 24, vals: E.WE[w], cw: 60, ch: 48, dots: true }));
    r.pick = EX.tokens.map((w, i) => C.line(246, Y[i], 414, TY[order.indexOf(w)], 'q'));
    r.sizeE = C.tex(`${tint(G3.V)} \\times ${tint(G3.d)}`, { x: cx + 76, ax: 0.5, y: 462, size: 26 });
    r.sizeX = C.tex(`3 \\times ${tint(G3.d)}`, { x: xx + 76, ax: 0.5, y: 462, size: 26 });
    return r;
  },
  steps: [
    (t, r) => { zoomIn(t, r.P, r.p.emb, stageRect('emb'), r.C, 'Every token of the vocabulary has a row in a learned matrix $W_E$, as every word had a row in Bengio’s $C$.'); },
    (t, r) => { t.say('Each input token picks its row, and the picked rows, in the order of the text, are the matrix $X$.');
      t.show(r.xname, { delay: 600 });
      EX.tokens.forEach((w, i) => { const d0 = i * 700;
        t.cls(r.chips[i], 'lit', true, { delay: d0 }).draw(r.pick[i], { delay: d0, dur: 400 }).cls(r.rows[w].el, 'mark', true, { delay: d0 + 350 });
        t.fly(r.rows[w].el, r.x[i].el, { delay: d0 + 500, dur: 800 }); });
      t.cls(r.chips, 'lit', false, { delay: 3000 }).cls(Object.values(r.rows).map(x => x.el), 'mark', false, { delay: 3000 }); },
    (t, r) => { t.say(`In GPT-3 every row has ${int(G3.d)} numbers, of which the picture shows 2.`);
      t.show([r.sizeE, r.sizeX], { lag: 200 }); },
  ] });

/* ---- 3. How does the model know the order? ---- */
Scene.add('order', {
  build(S) {
    const YY = [226, 310, 394], r = {};
    const half = (x0, sent, X, show) => {
      const o = { chips: [], tok: [], plus: [], pos: [], eq: [], sum: [] };
      sent.forEach((w, i) => {
        o.chips.push(S.chip(w, { x: x0, y: YY[i] - 24, w: 160, cls: 'sm', h: 48, show }));
        o.tok.push(S.cells({ x: x0 + 172, y: YY[i] - 24, vals: E.WE[w], cw: 52, ch: 48, cls: 'w', show }));
        o.plus.push(S.txt('+', { x: x0 + 294, ax: 0.5, y: YY[i], ay: 0.5, cls: 't28' }));
        o.pos.push(S.cells({ x: x0 + 309, y: YY[i] - 24, vals: E.WP[i + 1], cw: 52, ch: 48, cls: 'w' }));
        o.eq.push(S.txt('=', { x: x0 + 431, ax: 0.5, y: YY[i], ay: 0.5, cls: 't28' }));
        o.sum.push(S.cells({ x: x0 + 446, y: YY[i] - 24, vals: X[i], cw: 52, ch: 48 }));
      });
      o.hE = S.tex('W_E', { x: x0 + 225.5, ax: 0.5, y: 146, size: 28, show });
      o.hP = S.tex('W_{\\mathrm{pos}}', { x: x0 + 362.5, ax: 0.5, y: 146, size: 28 });
      o.hX = S.tex('X', { x: x0 + 499.5, ax: 0.5, y: 146, size: 28 });
      // the side note: the token rows added up, the same in both sentences
      o.rule = S.line(x0 + 172, 440, x0 + 279, 440, 'hair');
      o.sl = S.txt('sum', { x: x0 + 80, ax: 0.5, y: 478, ay: 0.5, cls: 't24 sec' });
      o.total = S.cells({ x: x0 + 172, y: 454, vals: E.S, cw: 52, ch: 48 });
      return o;
    };
    r.A = half(64, E.A, E.XA, true); r.B = half(663, E.B, E.XB, false);
    r.rule = S.line(640, 140, 640, 430, 'hair', { show: true });
    return r;
  },
  steps: [
    (t, { A, B }) => { t.say(`${ex('India beat Bangladesh')} picks the same three rows of $W_E$, in another order.`);
      t.show(B.chips, { lag: 140, delay: 300 }).show(B.hE, { delay: 700 });
      E.B.forEach((w, j) => t.fly(A.tok[E.A.indexOf(w)].el, B.tok[j].el, { delay: 900 + j * 350, dur: 900 })); },
    (t, { A, B }) => { t.say('The rows are in the order of the text, but attention does not use that order: it adds up rows with weights, and a sum is the same in any order.');
      t.show([A.rule, B.rule]).show([A.sl, B.sl], { delay: 200 }).show([A.total, B.total], { delay: 400, lag: 120 }).cls([A.total.el, B.total.el], 'mark', true, { delay: 1000 }); },
    (t, { A, B }) => { t.say('Problem: a row says which token it is, but not where the token stands in the text.');
      t.hide([A.rule, B.rule, A.sl, B.sl, A.total, B.total]);
      t.cls([A.tok[0].el, B.tok[2].el], 'mark', true).cls([A.chips[0], B.chips[2]], 'lit', true); },
    (t, { A, B }) => { t.say(`GPT-3 has a second learned matrix, $W_{\\mathrm{pos}}$, with one row for each of the ${int(G3.ctx)} positions.`);
      t.show([A.hP, B.hP]).show([A.plus, A.pos, B.plus, B.pos], { delay: 200, lag: 60 }); },
    (t, { A, B }) => { t.say(`Solved: the row of the position is added to the row of the token, so ${ex('Bangladesh')} in place 1 and in place 3 are different rows.`);
      t.cls([A.tok[0].el, B.tok[2].el], 'mark', false);
      t.show([A.hX, B.hX]).show([A.eq, A.sum, B.eq, B.sum], { delay: 200, lag: 60 }).cls([A.sum[0].el, B.sum[2].el], 'mark', true, { delay: 1100 }); },
  ] });

/* ---- 4. Why not join the rows? ---- */
Scene.add('join', {
  build(S) {
    const r = {}, c = 34, w = 4 * c + 9, x0 = 330, row = (x, y) => S.cells({ x, y, n: 4, cw: c, gap: 3 });
    const jx = [x0, x0 + w + 8, x0 + 2 * (w + 8), x0 + 3 * (w + 8)], jw = 3 * w + 16, jy = 182;
    r.h1 = S.txt('Bengio’s model', { x: 64, y: jy + c / 2, ay: 0.5, cls: 't24' });
    r.j = [0, 1, 2].map(i => row(x0, jy + (i - 1) * 42));
    r.jx = jx; r.jy = jy;
    r.j4 = row(jx[3], jy);
    r.jar = S.arrow(x0 + jw / 2, jy + c + 8, x0 + jw / 2, jy + c + 34, '');
    r.jbox = S.box('weights for $3d$ numbers', { x: x0, y: jy + c + 38, w: jw, h: 56, size: 24 });
    r.bad = S.path(`M${jx[3] - 4} ${jy - 8}V${jy + c + 10}H${jx[3] + w + 4}V${jy - 8}`, 'bad');
    const BY = [392, 434, 476, 518], bx = x0 + w + 62, ox = bx + 200 + 62;
    r.h2 = S.txt('Transformer', { x: 64, y: BY[1] + c / 2, ay: 0.5, cls: 't24' });
    r.k = BY.map(y => row(x0, y));
    r.kin = BY.map(y => S.arrow(x0 + w + 8, y + c / 2, bx - 6, y + c / 2, ''));
    r.kbox = S.box('weights for $d$ numbers', { x: bx, y: BY[0] - 8, w: 200, h: 3 * 42 + 8, size: 24 });
    r.kout = BY.map(y => S.arrow(bx + 206, y + c / 2, ox - 8, y + c / 2, ''));
    r.ko = BY.map(y => row(ox, y));
    return r;
  },
  steps: [
    (t, r) => { t.say('Bengio’s model joined the rows of its words end to end; our 3 rows would give one vector of $3d$ numbers.');
      t.show(r.h1).show(r.j, { lag: 120, y: 0 });
      t.geom(r.j[0].el, { y: r.jy }, { delay: 900 }).geom(r.j[1].el, { x: r.jx[1] }, { delay: 900 }).geom(r.j[2].el, { x: r.jx[2], y: r.jy }, { delay: 900 });
      t.draw(r.jar, { delay: 1700, dur: 300 }).show(r.jbox, { delay: 1800 }); },
    (t, r) => { t.say('Problem: a text of 4 tokens gives $4d$ numbers, and the last $d$ have no weights, so the model reads texts of one length only.');
      t.show(r.j4, { y: 0 }).draw(r.bad, { delay: 300, dur: 500 }); },
    (t, r) => { t.say('A transformer keeps the rows apart and passes every row through the same weights.');
      t.show(r.h2).show(r.k.slice(0, 3), { lag: 100, y: 0 }).draw(r.kin.slice(0, 3), { delay: 400, lag: 80, dur: 300 }).show(r.kbox, { delay: 600 });
      t.draw(r.kout.slice(0, 3), { delay: 900, lag: 80, dur: 300 }).show(r.ko.slice(0, 3), { delay: 1100, lag: 100, y: 0 }); },
    (t, r) => { t.say(`Solved: the weights are made for $d$ numbers whatever $n$ is, so one model reads 3 tokens or ${int(G3.ctx)}.`);
      t.show(r.k[3], { y: 0 }).geom(r.kbox, { h: 4 * 42 + 8 }, { delay: 200, dur: 400 }).draw(r.kin[3], { delay: 500, dur: 300 }).draw(r.kout[3], { delay: 800, dur: 300 }).show(r.ko[3], { delay: 1000, y: 0 }); },
  ] });

/* ---- 5. The blocks ---- */
Scene.add('stack', {
  build(S) {
    const P = S.group(), C = S.group(), p = picInside(P, {}), r = { P, C, p };
    C.root.style.opacity = 0;
    r.s = picStack(C, { all: false });
    return r;
  },
  steps: [
    (t, r) => { t.say(`The second stage is a chain of ${G3.L} blocks.`); t.cls(r.p.blk, 'on', true, { delay: 250 }); },
    (t, r) => { zoomIn(t, r.P, r.p.blk, stageRect('blk'), r.C, 'Inside this stage, the blocks stand one after another.'); },
    (t, { s }) => { t.say('Every block takes a matrix of $n$ rows and $d$ columns and gives a matrix of the same shape, which the next block takes.');
      [1, 2, 3].forEach(j => t.show(s.lanes[j], { delay: (j - 1) * 450, lag: 80, y: 0 }).show(s.names[j], { delay: (j - 1) * 450 + 200 })); },
  ] });

/* ---- 6. From rows to probabilities ---- */
Scene.add('unembed', {
  build(S) {
    const P = S.group(), C = S.group(), p = picInside(P, {}), r = { P, C, p };
    C.root.style.opacity = 0;
    r.xname = C.tex(`X_{${G3.L}}`, { x: 64 + LANE / 2, ax: 0.5, y: 120, size: 30, show: true });
    r.x = Y.map(y => lane(C, 64, y, { show: true }));
    r.ln = C.box('LayerNorm', { x: 203, y: 166, w: 150, h: 272, show: true });
    r.wu = C.box('$W_U$', { x: 383, y: 166, w: 120, h: 272, size: 30, show: true });
    r.sc = Y.map(y => C.cells({ x: 533, y: y - 13, n: 8, cw: 26, gap: 3, dots: true, dotw: 22, cls: 'g', show: true }));
    r.sm = C.box('softmax', { x: 817, y: 166, w: 130, h: 272 });
    r.strips = Y.map((y, i) => C.strip({ x: 977, y: y - 22, w: 239, h: 44, segs: bareSegs(EX.rows[i]) }));
    const dy = 470;
    r.dim = [C.tex('n \\times d', { x: 64 + LANE / 2, ax: 0.5, y: dy, size: 26 }), C.tex(`d \\times ${tint(G3.V)}`, { x: 443, ax: 0.5, y: dy, size: 26 }),
      C.tex(`n \\times ${tint(G3.V)}`, { x: 660, ax: 0.5, y: dy, size: 26 }), C.tex(`n \\times ${tint(G3.V)}`, { x: 1096.5, ax: 0.5, y: dy, size: 26 })];
    return r;
  },
  steps: [
    (t, r) => { zoomIn(t, r.P, r.p.une, stageRect('une'), r.C, `After the last block, one more LayerNorm and a matrix $W_U$ turn each row into ${int(G3.V)} scores, one for every token.`); },
    (t, r) => { t.say('A softmax on each row turns its scores into probabilities, as in Bengio’s model.');
      t.show(r.sm).show(r.strips, { delay: 350, lag: 140 }); },
    (t, r) => { t.say(`$W_U$ has $d$ rows and ${int(G3.V)} columns, so $n$ rows of $d$ numbers become $n$ rows of ${int(G3.V)} numbers.`);
      t.show(r.dim, { lag: 250 }); },
  ] });
})();
