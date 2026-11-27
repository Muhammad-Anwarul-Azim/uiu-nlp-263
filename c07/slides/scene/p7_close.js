/* The close: the whole structure in one picture, and the attention box opened one level, as a look ahead to the
   next class. In the last scene the parts of attention are named and not explained. */
(() => {
'use strict';
const { D, G3, EX, F, int, tint, ex, bareSegs, LANE, lane, BK, plus, picBlock } = C6;

/* ---- 1. The whole picture ---- */
Scene.add('whole', {
  build(S) {
    const r = { chips: [], ain: [], ln1: [], ln2: [], aout: [], strips: [], w: [] }, Y = [160, 204, 248];
    const FR = { x: 250, y: 126, w: 790, h: 156 }, stage = (html, x, w) => { const b = S.box(html, { x, y: 138, w, h: 132 }); r.w.push(b); return b; };
    r.frame = S.box('Transformer', { ...FR, size: 26, show: true });
    Y.forEach((y, i) => {
      r.chips.push(S.chip(EX.tokens[i], { x: 64, y: y - 18, w: 156, h: 36, cls: 'sm', show: true }));
      r.ain.push(S.arrow(226, y, FR.x - 6, y, '', { show: true }));
      r.ln1.push(lane(S, 436, y)); r.ln2.push(lane(S, 731, y));
      r.aout.push(S.arrow(FR.x + FR.w + 4, y, 1062, y, '', { show: true }));
      r.strips.push(S.strip({ x: 1068, y: y - 15, w: 148, h: 30, segs: bareSegs(EX.rows[i]), show: true }));
    });
    r.emb = stage('Embedding', 268, 150); r.blk = S.box(`${G3.L} blocks`, { x: 563, y: 138, w: 150, h: 132 }); r.une = stage('Unembedding', 858, 166);
    // one block, opened under the stage of the blocks
    const B = { x: 120, y: 330, w: 1040, h: 216 }, sy = 376, by = 478, bw = 136, bh = 52;
    r.call = [S.line(563, 270, B.x, B.y, 'q'), S.line(713, 270, B.x + B.w, B.y, 'q')];
    r.bframe = S.box('', { ...B, cls: 'open dash' });
    r.stream = S.arrow(B.x + 22, sy, B.x + B.w - 22, sy, 'b w4', { head: 16 });
    const half = (tap, name) => {
      const h = { tap: S.circle(tap, sy, 7, 'fb'), down: S.route([[tap, sy], [tap, by], [tap + 31, by]], 'k', { head: true }), mid: S.arrow(tap + 173, by, tap + 203, by, 'k'),
        up: S.route([[tap + 345, by], [tap + 376, by], [tap + 376, sy + 19]], 'k', { head: true }), plus: plus(S, tap + 376, sy, false) };
      h.ln = S.box('LayerNorm', { x: tap + 34, y: by - bh / 2, w: bw, h: bh, size: 22 }); h.part = S.box(name, { x: tap + 206, y: by - bh / 2, w: bw, h: bh, size: 22 });
      r.w.push(h.ln, h.part);
      h.all = [h.tap, h.down, h.ln, h.mid, h.part, h.up, h.plus];
      return h;
    };
    r.a = half(190, 'Attention'); r.m = half(670, 'MLP');
    return r;
  },
  steps: [
    (t, r) => { t.say('A transformer turns $n$ tokens into $n$ distributions for the next token.'); },
    (t, r) => { t.say(`Inside, the tokens become the rows of a matrix, ${G3.L} blocks update the matrix, and $W_U$ with a softmax turns every row into probabilities.`);
      t.cls(r.frame, 'open').show([r.emb, r.blk, r.une], { delay: 250, lag: 200 }).show(r.ln1, { delay: 600, lag: 80, y: 0 }).show(r.ln2, { delay: 900, lag: 80, y: 0 }); },
    (t, r) => { t.say('A block adds two updates to the residual stream: attention, where rows read the rows before them, and the MLP, which works on each row alone.');
      t.cls(r.blk, 'on').draw(r.call, { delay: 200, dur: 500 }).show(r.bframe, { delay: 500 }).draw(r.stream, { delay: 700, dur: 700 });
      t.show(r.a.all, { delay: 1200, lag: 60, y: 0 }).show(r.m.all, { delay: 1700, lag: 60, y: 0 }); },
    (t, r) => { t.say('Training changes the weights; what the model computes for a text is in the activations, and there we look for directions.');
      t.cls(r.w, 'upd', true, { lag: 0 }); },
  ] });

/* ---- 2. Inside attention: names only ---- */
Scene.add('heads', {
  build(S) {
    const P = S.group(), C = S.group(), p = picBlock(P, { eq: false }), r = { P, C, p };
    C.root.style.opacity = 0;
    const sy = 478, HY = [160, 252, 360], hx = 250, hw = 360, hh = 76, names = ['Head 1', 'Head 2', `Head ${G3.heads}`], IY = [226, 260, 294];
    r.stream = C.arrow(64, sy, 1216, sy, 'b w4', { head: 16, show: true });
    r.tap = C.circle(118, sy, 7, 'fb', { show: true });
    r.read = C.arrow(118, sy, 118, IY[2] + 18, 'k', { show: true });
    r.inp = IY.map(y => lane(C, 64, y, { show: true }));
    r.inLab = C.tex('n \\times d', { x: 64 + LANE / 2, ax: 0.5, y: 170, size: 26, show: true });
    r.heads = HY.map((y, i) => C.box('', { x: hx, y: y - hh / 2, w: hw, h: hh, show: true }));
    r.hn = HY.map((y, i) => C.txt(names[i], { x: hx + 18, y, ay: 0.5, cls: 't24', show: true }));
    r.dots = [0, 1, 2].map(k => C.circle(hx + hw / 2, 298 + k * 9, 2.5, 'fq', { show: true }));
    r.fan = HY.map(y => C.arrow(64 + LANE + 8, 260, hx - 6, y, '', { show: true }));
    const small = (x, yc, o) => [-1, 0, 1].map(k => C.cells({ x, y: yc + k * 22 - 9, n: 2, cw: 18, gap: 3, ...o }));
    r.outs = HY.map(y => small(hx + hw + 34, y));
    r.oar = HY.map(y => C.arrow(hx + hw + 4, y, hx + hw + 28, y, ''));
    r.oLab = C.tex(`n \\times ${G3.d_head}`, { x: hx + hw + 53.5, ax: 0.5, y: 404, size: 26 });
    r.inside = C.div('t22 sec', 'queries, keys, values,<br>attention pattern', { x: hx + 116, y: HY[0] - 28 });
    // side by side, the output matrix, the addition
    const cx = 760;
    r.cat = [0, 1, 2].map(j => small(cx + j * 45, 260));
    r.catDots = C.txt('…', { x: cx + 148, ax: 0.5, y: 256, ay: 0.5, cls: 't24 mut' });
    r.catLab = C.tex(`n \\times ${tint(G3.d)}`, { x: cx + 80, ax: 0.5, y: 306, size: 26 });
    r.wo = C.box('output matrix', { x: 960, y: 228, w: 120, h: 64, size: 22 });
    r.a1 = C.arrow(cx + 166, 260, 954, 260, '');
    r.down = C.arrow(1020, 295, 1020, sy - 19, 'k');
    r.plus = plus(C, 1020, sy, false);
    return r;
  },
  steps: [
    (t, r) => { t.zoom(r.P, { x: BK.at, y: BK.by - BK.bh / 2, w: BK.bw, h: BK.bh }, r.C, C6.VIEW, { delay: 900 }).cls(r.p.a.part, 'on', true, { delay: 250 });
      t.say(`Attention is made of ${G3.heads} heads, side by side; all of them read the same $n \\times d$ input.`, '', { delay: 1300 }); },
    (t, r) => { t.say(`Each head gives $n$ rows of ${G3.d_head} numbers.`);
      t.draw(r.oar, { lag: 150, dur: 250 }).show(r.outs, { delay: 200, lag: 50, y: 0 }).show(r.oLab, { delay: 800 }); },
    (t, r) => { t.say('Inside a head there are queries, keys and values, and an $n \\times n$ attention pattern; the next class explains these names.');
      t.show(r.inside); },
    (t, r) => { t.say(`The ${G3.heads} outputs are placed side by side, ${G3.heads} × ${G3.d_head} = ${int(G3.d)} columns, multiplied by an output matrix and added to the stream.`);
      [0, 1, 2].forEach(j => r.outs[j].forEach((c, k) => t.fly(c.el, r.cat[j][k].el, { delay: j * 250, dur: 800 })));
      t.show(r.catDots, { delay: 1300, y: 0 }).show(r.catLab, { delay: 1400 }).draw(r.a1, { delay: 1500, dur: 300 }).show(r.wo, { delay: 1700 }).draw(r.down, { delay: 2000, dur: 400 }).show(r.plus, { delay: 2350, y: 0, dur: 200 }); },
  ] });
})();
