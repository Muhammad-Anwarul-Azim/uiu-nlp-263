/* What the scenes of the class 6 deck share: the numbers (window.C06, written by c06_build.py) and the pictures
   that come back on several slides. Lengths are slide pixels on the 1280 x 720 canvas; a picture stands between
   y = 112 and y = 560, above the sentence of the build.

   The pictures follow one rule: a token keeps its row. The three tokens of "Bangladesh beat India" stand on three
   rows, and the same three rows carry their numbers through every stage, to the three distributions.
   Blue is the stream (activations); a box with a dark border holds weights. */
window.C6 = (() => {
'use strict';
const D = window.C06, G3 = D.gpt3, EX = D.ex, F = Scene.F;
const int = F.int;
const ex = w => `<span class="ex">${w}</span>`;            // a token quoted in a sentence
const tint = n => int(n).replace(/,/g, '{,}');             // 50,257 inside a formula

/* ---------- level 0: n tokens, the box, n distributions ---------- */
const L0 = { idx: 64, chipX: 92, chipW: 190, chipH: 56, boxX: 324, boxW: 180, boxY: 158, stripX: 546, stripW: 500, stripH: 48, rows: [206, 302, 398, 494], pitch: 96 };
L0.stripEnd = L0.stripX + L0.stripW;
const Y3 = L0.rows.slice(0, 3);
const segsOf = row => row.map(s => ({ p: s.p, t: s.t || '…', cls: s.t ? '' : 'rest' }));
const bareSegs = row => row.map(s => ({ p: s.p, t: '', cls: s.t ? '' : 'rest' }));
function picBox(S, o = {}) {
  const n = o.n || 3, show = o.show !== false, Y = L0.rows, toks = o.tokens || EX.tokens.concat([EX.next]);
  const rows = o.rows || EX.rows.concat([EX.row4]);
  const r = { idx: [], chips: [], ain: [], aout: [], strips: [], Y };
  for (let i = 0; i < n; i++) {
    const on = show && i < (o.shown || n);
    r.idx.push(S.txt(String(i + 1), { x: L0.idx, y: Y[i], ay: 0.5, cls: 't24 sec num', show: on }));
    r.chips.push(S.chip(toks[i], { x: L0.chipX, y: Y[i] - L0.chipH / 2, w: L0.chipW, h: L0.chipH, size: 26, show: on }));
    r.ain.push(S.arrow(L0.chipX + L0.chipW + 8, Y[i], L0.boxX - 6, Y[i], '', { show: on }));
    r.aout.push(S.arrow(L0.boxX + L0.boxW + 6, Y[i], L0.stripX - 8, Y[i], '', { show: on }));
    r.strips.push(S.strip({ x: L0.stripX, y: Y[i] - L0.stripH / 2, w: L0.stripW, h: L0.stripH, cls: 'lg', segs: segsOf(rows[i]), labels: o.labels !== false, show: on }));
  }
  r.box = S.box('Transformer', { x: L0.boxX, y: L0.boxY, w: L0.boxW, h: L0.pitch * (o.shown || n), size: 26, show });
  r.row = i => [r.idx[i], r.chips[i], r.ain[i], r.aout[i], r.strips[i]];
  return r;
}

/* ---------- a row of the stream: cells without numbers stand for its d numbers ---------- */
const LANE = 109;                                           // 3 cells of 26, gaps of 3, and the dots
const lane = (S, x, y, o = {}) => S.cells({ x, y: y - 13, n: o.n || 3, cw: 26, gap: 3, dots: o.dots !== false, dotw: 22, cls: o.cls, show: o.show });

/* ---------- level 1: the box opened into its three stages ---------- */
const L1 = { chipX: 64, chipW: 176, frame: { x: 276, y: 150, w: 804, h: 304 }, sy: 166, sh: 272,
  emb: { x: 296, w: 150 }, ln1: 464, blk: { x: 591, w: 150 }, ln2: 759, une: { x: 886, w: 176 }, stripX: 1110, stripW: 106, dimY: 470 };
const stageRect = k => ({ x: L1[k].x, y: L1.sy, w: L1[k].w, h: L1.sh });
function picInside(S, o = {}) {
  const show = o.show !== false, Y = Y3, r = { chips: [], ain: [], aout: [], strips: [], ln1: [], ln2: [] };
  if (o.frame !== false) r.frame = S.box('', { ...L1.frame, cls: 'open', show });
  r.name = S.txt('Transformer', { x: L1.frame.x, y: L1.frame.y - 36, cls: 't24', show });
  // each outer stage is one matrix, shown under the stage's name with its shape; the blocks are purple (the instructor's choice)
  const wt = (name, shape) => `<span class="wt">$${name}$<br>$${shape}$</span>`;
  r.emb = S.box('Embedding' + wt('W_E', `${tint(G3.V)} \\times d`), { x: L1.emb.x, y: L1.sy, w: L1.emb.w, h: L1.sh, show });
  r.blk = S.box(`${G3.L} transformer blocks`, { x: L1.blk.x, y: L1.sy, w: L1.blk.w, h: L1.sh, cls: 'pu', show });
  r.une = S.box('Unembedding' + wt('W_U', `d \\times ${tint(G3.V)}`), { x: L1.une.x, y: L1.sy, w: L1.une.w, h: L1.sh, show });
  for (let i = 0; i < 3; i++) {
    if (o.chips !== false) r.chips.push(S.chip(EX.tokens[i], { x: L1.chipX, y: Y[i] - L0.chipH / 2, w: L1.chipW, h: L0.chipH, size: 24, show }));
    r.ain.push(S.arrow(L1.chipX + L1.chipW + 6, Y[i], L1.frame.x - 6, Y[i], '', { show }));
    r.ln1.push(lane(S, L1.ln1, Y[i], { show: show && o.lanes !== false }));
    r.ln2.push(lane(S, L1.ln2, Y[i], { show: show && o.lanes !== false }));
    r.aout.push(S.arrow(L1.frame.x + L1.frame.w + 4, Y[i], L1.stripX - 6, Y[i], '', { show: show && o.lanes !== false }));
    r.strips.push(S.strip({ x: L1.stripX, y: Y[i] - 20, w: L1.stripW, h: 40, segs: bareSegs(EX.rows[i]), show: show && o.lanes !== false }));
  }
  r.stages = [r.emb, r.blk, r.une];
  return r;
}

/* ---------- the second stage: the chain of blocks, with the matrix between them ---------- */
const ST = { X: [64, 388, 706, 1088], BX: [203, 527, 905], bw: 150 };
function picStack(S, o = {}) {
  const show = o.show !== false, all = o.all !== false, names = ['1', '2', String(G3.L)], r = {};
  r.lanes = ST.X.map((x, j) => Y3.map(y => lane(S, x, y, { show: show && (all || j === 0) })));
  r.blocks = ST.BX.map((x, j) => S.box(`Block ${names[j]}`, { x, y: 166, w: ST.bw, h: 272, show }));
  r.dots = S.txt('…', { x: 858, ax: 0.5, y: 302, ay: 0.5, cls: 't34 mut', show });
  r.names = ['X_0', 'X_1', 'X_2', `X_{${G3.L}}`].map((s, j) => S.tex(s, { x: ST.X[j] + LANE / 2, ax: 0.5, y: 120, size: 30, show: show && (all || j === 0) }));
  return r;
}
const blockRect = j => ({ x: ST.BX[j], y: 166, w: ST.bw, h: 272 });

/* ---------- one block: the stream runs straight through; each part reads from it and adds to it ---------- */
const BK = { sy: 200, by: 360, x0: 106, x1: 1176, t1: 164, ln1: 212, at: 408, p1: 606, t2: 668, ln2: 716, ml: 912, p2: 1110, bw: 160, bh: 64 };
// the addition: a ring on the stream with a plus in it
function plus(S, x, y, show) {
  const g = S.svgEl('g', {}); g.style.opacity = show ? 1 : 0;
  S.svgEl('circle', { cx: x, cy: y, r: 17, class: 'ring b' }, g);
  S.svgEl('path', { d: `M${x - 9} ${y}H${x + 9}M${x} ${y - 9}V${y + 9}`, class: 'ln b w3' }, g);
  return g;
}
function picBlock(S, o = {}) {
  const show = o.show !== false, r = {}, { sy, by, bw, bh } = BK, top = by - bh / 2;
  r.X = S.tex(o.X || 'X', { x: 64, y: sy, ay: 0.5, size: 34, show });
  r.Y = S.tex(o.Y || 'Y', { x: 1190, y: sy, ay: 0.5, size: 34, show });
  r.stream = S.arrow(BK.x0, sy, BK.x1, sy, 'b w4', { head: 16, show });
  const half = (tap, ln, part, pl, name) => {
    const h = {};
    h.tap = S.circle(tap, sy, 7, 'fb', { show });
    h.down = S.route([[tap, sy], [tap, by], [ln - 3, by]], 'k', { head: true, show });
    h.ln = S.box('LayerNorm', { x: ln, y: top, w: bw, h: bh, show });
    h.mid = S.arrow(ln + bw + 3, by, part - 3, by, 'k', { show });
    h.part = S.box(name, { x: part, y: top, w: bw, h: bh, show });
    h.up = S.route([[part + bw + 2, by], [pl, by], [pl, sy + 19]], 'k', { head: true, show });
    h.plus = plus(S, pl, sy, show);
    h.all = [h.tap, h.down, h.ln, h.mid, h.part, h.up, h.plus];
    return h;
  };
  r.a = half(BK.t1, BK.ln1, BK.at, BK.p1, 'Attention');
  r.m = half(BK.t2, BK.ln2, BK.ml, BK.p2, 'MLP');
  r.H = S.tex('H', { x: (BK.p1 + BK.t2) / 2, ax: 0.5, y: sy - 34, ay: 0.5, size: 34, show });
  r.eq1 = S.tex('H = X + \\text{Attention}(\\text{LayerNorm}(X))', { x: (BK.t1 + BK.p1) / 2, ax: 0.5, y: 452, size: 26, show: show && o.eq !== false });
  r.eq2 = S.tex('Y = H + \\text{MLP}(\\text{LayerNorm}(H))', { x: (BK.t2 + BK.p2) / 2, ax: 0.5, y: 452, size: 26, show: show && o.eq !== false });
  return r;
}

/* the picture of group A is left through the rectangle ra: that box is lit, then the view moves into it,
   and the picture of group B, drawn to fill the slide, takes its place */
const VIEW = { x: 64, y: 112, w: 1152, h: 448 };
function zoomIn(t, A, box, ra, B, say) {
  t.cls(box, 'on', true, { delay: 250 });
  t.zoom(A, ra, B, VIEW, { delay: 900 });
  if (say) t.say(say, '', { delay: 1300 });
  return t.then(0);
}

/* ---------- one part of a block seen from outside: n rows in, the part, n rows out ---------- */
const PT = { x: 400, y: 150, w: 440, h: 304 };
function picPart(S, name) {
  const r = {}, x1 = PT.x + PT.w;
  r.toks = EX.tokens.map((w, i) => S.txt(w, { x: 64, y: Y3[i], ay: 0.5, cls: 't22 mono sec', show: true }));
  r.inl = Y3.map(y => lane(S, 216, y, { show: true }));
  r.ain = Y3.map(y => S.arrow(333, y, PT.x - 6, y, '', { show: true }));
  r.frame = S.box('', { ...PT, cls: 'open', show: true });
  r.name = S.txt(name, { x: PT.x, y: PT.y - 40, cls: 't26', show: true });
  r.aout = Y3.map(y => S.arrow(x1 + 6, y, x1 + 67, y, '', { show: true }));
  r.out = Y3.map(y => lane(S, x1 + 75, y, { show: true }));
  r.wire = (j, i, cls) => S.line(PT.x + 4, Y3[j], x1 - 4, Y3[i], cls);      // from row j at the left to row i at the right
  return r;
}

return { D, G3, EX, F, int, tint, ex, L0, Y3, PT, picPart, picBox, segsOf, bareSegs, LANE, lane, L1, stageRect, picInside, ST, picStack, blockRect, BK, plus, picBlock, VIEW, zoomIn };
})();
