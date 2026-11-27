/* Part 4, the parts of a block: what attention, the MLP and LayerNorm do, what is left without attention, where the
   weights are, what a training step changes, and how the trained model writes (inference). Attention stays a closed box: its input, its output, its purpose. */
(() => {
'use strict';
const { D, G3, EX, F, int, ex, Y3: Y, PT, picPart, lane, BK, plus, picBlock, zoomIn, segsOf } = C6;
const LN = D.ln, E = D.emb;
const partRect = k => ({ x: k === 'a' ? BK.at : BK.ml, y: BK.by - BK.bh / 2, w: BK.bw, h: BK.bh });

/* ---- 1. What does attention do? ---- */
Scene.add('attention', {
  build(S) {
    const P = S.group(), C = S.group(), p = picBlock(P, { eq: false }), r = picPart(C, 'Attention');
    C.root.style.opacity = 0;
    r.self = [0, 1, 2].map(i => r.wire(i, i, 'q'));
    r.cross = [[0, 1], [0, 2], [1, 2]].map(([j, i]) => r.wire(j, i, 'q'));
    return { P, C, p, r };
  },
  steps: [
    (t, { P, C, p }) => { zoomIn(t, P, p.a.part, partRect('a'), C, 'Attention receives the $n$ rows of the stream and gives $n$ rows, which are added to the stream.'); },
    (t, { r }) => { t.say('Each row gathers information from itself and from the rows before it.');
      t.draw(r.self[0], { dur: 400 }).draw([r.cross[0], r.self[1]], { delay: 600, dur: 400 }).draw([r.cross[1], r.cross[2], r.self[2]], { delay: 1200, dur: 400 }); },
    (t, { r }) => { t.say('This is the only part of the model where the rows interact.');
      t.cls(r.cross, 'q', false).cls(r.cross, 'b').cls(r.cross, 'w3'); },
  ] });

/* ---- 2. What does the MLP do? ---- */
Scene.add('mlp', {
  build(S) {
    const P = S.group(), C = S.group(), p = picBlock(P, { eq: false }), r = picPart(C, 'MLP');
    C.root.style.opacity = 0;
    const x0 = PT.x, x1 = PT.x + PT.w;
    r.div = [(Y[0] + Y[1]) / 2, (Y[1] + Y[2]) / 2].map(y => C.line(x0, y, x1, y, 'rule', { show: true }));
    r.self = [0, 1, 2].map(i => { const l = r.wire(i, i, 'q'); l.style.opacity = 1; return l; });
    r.net = Y.map(y => C.shape(`M${x0 + 100} ${y - 7}L${x0 + 220} ${y - 30}L${x0 + 340} ${y - 7}V${y + 7}L${x0 + 220} ${y + 30}L${x0 + 100} ${y + 7}Z`, 'net'));
    r.toks.forEach(e => e.remove());                       // the rows, not the words, come in
    r.xin = C.tex('X:\\; n \\times d', { x: 216, y: 104, size: 26, show: true });
    r.size = [C.tex('W_{\\text{in}}:\\; d \\times 4d', { x: x0 + 110, ax: 0.5, y: 470, size: 26 }),
      C.tex('W_{\\text{out}}:\\; 4d \\times d', { x: x0 + 330, ax: 0.5, y: 470, size: 26 })];
    r.gelu = C.txt('GELU', { x: x0 + 220, ax: 0.5, y: 520, cls: 't22 sec' });
    return { P, C, p, r };
  },
  steps: [
    (t, { P, C, p }) => { zoomIn(t, P, p.m.part, partRect('m'), C, 'The MLP works on each row separately: in the MLP a row cannot see any other row.'); },
    (t, { r }) => { t.say('Every row passes through the same weights.');
      t.show(r.net, { lag: 250, y: 0 }); },
    (t, { r }) => { t.say(`Three matrices: the input $X$, then $W_{\\text{in}}$ widens each row to $4d$ = ${int(G3.hidden)} numbers, GELU bends them, and $W_{\\text{out}}$ brings them back to $d$ = ${int(G3.d)}.`);
      t.show(r.size, { lag: 250 }).show(r.gelu, { delay: 500 }); },
  ] });

/* ---- 3. What does LayerNorm do? ---- */
Scene.add('layernorm', {
  build(S) {
    const r = {}, cw = 92, ch = 56, W = 3 * cw + 6, xa = 64, xb = 464, xc = 864, y1 = 204, y2 = 484;
    const fz = v => (v === 0 ? '0' : Number.isInteger(v) ? F.f0(v) : F.f2(v));
    const row = (x, y, vals) => S.cells({ x, y: y - ch / 2, vals: vals.map(fz), cw, ch, cls: 'lg' });
    const step = (x, y, tex) => ({ a: S.arrow(x + W + 12, y, x + 400 - 12, y, 'k'), l: S.tex(tex, { x: x + W + 59, ax: 0.5, y: y - 42, size: 26 }) });
    r.a = row(xa, y1, LN.x); r.b = row(xb, y1, LN.c); r.c = row(xc, y1, LN.z);
    r.mu = S.txt(`mean $\\mu = ${F.f0(LN.mu)}$`, { x: xa, y: y1 + 40, cls: 't24' });
    r.sd = S.txt(`standard deviation $\\sigma = ${F.f3(LN.sd)}$`, { x: xb, y: y1 + 40, cls: 't24' });
    r.s1 = step(xa, y1, `-\\,${F.f0(LN.mu)}`); r.s2 = step(xb, y1, `\\div\\,${F.f3(LN.sd)}`);
    r.formula = S.tex('\\text{LN}(x)_j \\;=\\; \\gamma_j\\,\\frac{x_j - \\mu}{\\sigma} + \\beta_j', { x: xa, y: 306, size: 30, display: true });
    r.a2 = row(xa, y2, LN.x100); r.c2 = row(xc, y2, LN.z);
    r.s3 = { a: S.arrow(xa + W + 12, y2, xc - 12, y2, 'k'), l: S.txt(`$\\mu = ${F.f0(LN.mu100)}$, $\\sigma = ${F.f1(LN.sd100)}$`, { x: (xa + W + xc) / 2, ax: 0.5, y: y2 - 46, cls: 't24' }) };
    return r;
  },
  steps: [
    (t, r) => { t.say('LayerNorm works on one row at a time; here the row is (2, 4, 6).');
      t.show(r.a, { y: 0, delay: 200 }).show(r.mu, { delay: 700 }); },
    (t, r) => { t.say('It subtracts the mean and divides by the standard deviation, so the row gets mean 0 and variance 1.');
      t.draw(r.s1.a, { dur: 350 }).show(r.s1.l, { delay: 100 }).show(r.b, { delay: 400, y: 0 }).show(r.sd, { delay: 900 });
      t.draw(r.s2.a, { delay: 1300, dur: 350 }).show(r.s2.l, { delay: 1400 }).show(r.c, { delay: 1700, y: 0 }); },
    (t, r) => { t.say('Then every column $j$ is multiplied by a learned $\\gamma_j$ and shifted by a learned $\\beta_j$.');
      t.show(r.formula); },
    (t, r) => { t.say('A row 100 times larger gives the same result: every part receives its input in a steady range, and without this a deep stack trains unstably.');
      t.show(r.a2, { y: 0 }).draw(r.s3.a, { delay: 400, dur: 600 }).show(r.s3.l, { delay: 500 }).show(r.c2, { delay: 1000, y: 0 }); },
  ] });

/* ---- 4. Without attention ---- */
Scene.add('noattn', {
  build(S) {
    const r = {};
    const band = (YY, sent, winner) => {
      const o = { chips: [], inl: [], lines: [], out: [] }, x0 = 380, x1 = 620;
      sent.forEach((w, i) => {
        o.chips.push(S.chip(w, { x: 64, y: YY[i] - 22, w: 160, h: 44, cls: 'sm', show: true }));
        o.inl.push(lane(S, 244, YY[i], { show: true }));
        o.out.push(lane(S, 646, YY[i]));
        o.lines.push(S.line(x0 + 4, YY[i], x1 - 4, YY[i], 'q'));
      });
      o.box = S.box('', { x: x0, y: YY[0] - 30, w: x1 - x0, h: 164, cls: 'open' });
      o.lab = S.txt(`${G3.L} blocks`, { x: x0, y: YY[0] - 64, cls: 't22 sec' });
      o.read = S.line(x0 + 4, YY[0], x1 - 4, YY[1], 'b w3');
      o.cross = [S.line(x0 + 4, YY[0], x1 - 4, YY[2], 'q'), S.line(x0 + 4, YY[1], x1 - 4, YY[2], 'q')];
      o.arr = S.arrow(763, YY[1], 784, YY[1], '');
      o.same = S.strip({ x: 790, y: YY[1] - 22, w: 426, h: 44, segs: [{ p: 0.5, t: 'India' }, { p: 0.5, t: 'Bangladesh' }] });
      o.diff = S.strip({ x: 790, y: YY[1] - 22, w: 426, h: 44, segs: [{ p: 0.75, t: winner, cls: 'on' }, { p: 0.25, t: '…', cls: 'rest' }] });
      return o;
    };
    r.A = band([182, 234, 286], E.A, 'India'); r.B = band([398, 450, 502], E.B, 'Bangladesh');
    r.bigram = S.tex('P(x_{i+1} \\mid x_i)', { x: 1003, ax: 0.5, y: 324, size: 28 });
    return r;
  },
  steps: [
    (t, { A, B }) => { t.say(`In both sentences ${ex('beat')} is the second token, so its row enters the first block as the same numbers.`);
      t.cls([A.inl[1].el, B.inl[1].el], 'mark', true, { delay: 300 }).cls([A.chips[1], B.chips[1]], 'lit', true, { delay: 300 }); },
    (t, { A, B }) => { t.say('Without attention, every part that is left works on one row at a time.');
      t.show([A.box, A.lab, B.box, B.lab]).draw([A.lines, B.lines], { delay: 300, dur: 500 }).show([A.out, B.out], { delay: 800, lag: 60, y: 0 }).cls([A.out[1].el, B.out[1].el], 'mark', true, { delay: 1300 }); },
    (t, { A, B }) => { t.say(`Problem: the row of ${ex('beat')} ends the same in both sentences, so the model predicts the same third token for both.`);
      t.draw([A.arr, B.arr], { dur: 250 }).show([A.same, B.same], { delay: 250, y: 0 }); },
    (t, r) => { t.say('Each row then depends only on its own token and its position: the model has become a bigram model.');
      t.show(r.bigram); },
    (t, { A, B, bigram }) => { t.say(`Solved: with attention the row of ${ex('beat')} reads the row before it, so the two sentences get different predictions.`);
      t.hide(bigram).draw([A.read, B.read], { dur: 600 }).draw([A.cross, B.cross], { delay: 300, dur: 500 });
      t.cls([A.out[1].el, B.out[1].el], 'mark', false, { delay: 700 }).hide([A.same, B.same], { delay: 700 }).show([A.diff, B.diff], { delay: 900, y: 0 }); },
  ] });

/* ---- 5. Where are the weights? ---- */
Scene.add('params', {
  build(S) {
    const r = { rows: [] }, x0 = 356, K = 600 / G3.mlp, Yr = [190, 270, 350];
    const rows = [['Attention', '4d^2', G3.attn, `${Math.round(G3.attn / 1e6)} million`, `${G3.share.attn}%`, ''],
      ['MLP', '8d^2', G3.mlp, `${(G3.mlp / 1e9).toFixed(2)} billion`, `${G3.share.mlp}%`, 'acc'],
      ['Two LayerNorms', '4d', G3.ln, int(G3.ln), `${G3.share.ln}%`, '']];
    r.head = S.txt('share of one block', { x: 1216, ax: 1, y: 122, cls: 't22 sec' });
    rows.forEach(([name, f, v, val, share, cls], i) => {
      const y = Yr[i], w = Math.max(3, v * K), o = { w };
      o.name = S.txt(name, { x: 64, y, ay: 0.5, cls: 't26' });
      o.f = S.tex(f, { x: 334, ax: 1, y, ay: 0.5, size: 28 });
      o.bar = S.div('bar ' + cls, '', { x: x0, y: y - 22, w: 0, h: 44, show: true });
      o.val = S.txt(val, { x: x0 + w + 14, y, ay: 0.5, cls: 't26 num' });
      o.share = S.txt(share, { x: 1216, ax: 1, y, ay: 0.5, cls: 't26 num' });
      r.rows.push(o);
    });
    r.rule = S.line(64, 420, 1216, 420, 'hair');
    const stat = (x, big, lab) => [S.txt(big, { x, y: 440, cls: 't40 lt num' }), S.txt(lab, { x, y: 494, cls: 't22 sec' })];
    r.stats = [stat(64, `${(G3.block / 1e9).toFixed(2)} billion`, 'one block'), stat(356, `${Math.round(G3.blocks / 1e9)} billion`, `${G3.L} blocks`),
      stat(646, `${(G3.emb / 1e9).toFixed(2)} billion`, 'the embedding matrix'), stat(936, `${Math.round(G3.total / 1e9)} billion`, 'GPT-3 in all')];
    return r;
  },
  steps: [
    (t, r) => { t.say('In one block of GPT-3, the MLP has twice as many weights as attention.');
      [0, 1].forEach(i => { const o = r.rows[i], d0 = 200 + i * 500;
        t.show([o.name, o.f], { delay: d0 }).geom(o.bar, { w: o.w }, { delay: d0 + 200, dur: 800 }).show(o.val, { delay: d0 + 900, y: 0 }); });
      t.show(r.head, { delay: 1900 }).show([r.rows[0].share, r.rows[1].share], { delay: 2000, lag: 150, y: 0 }); },
    (t, r) => { const o = r.rows[2];
      t.say('The two LayerNorms together hold a very small share of the weights of a block.');
      t.show([o.name, o.f]).geom(o.bar, { w: o.w }, { delay: 200, dur: 300 }).show(o.val, { delay: 500, y: 0 }).show(o.share, { delay: 700, y: 0 }); },
    (t, r) => { t.say(`The ${G3.L} blocks hold nearly all the weights of GPT-3, and two thirds of them are in the MLPs.`);
      t.draw(r.rule, { dur: 500 }).show(r.stats, { delay: 300, lag: 150 }); },
  ] });

/* ---- 6. What does training change? ---- */
Scene.add('training', {
  build(S) {
    const r = { w: [] }, sy = 220, wy = 334, bh = 50;
    const W = (html, st) => { const b = S.box(html, { size: 22, show: true, ...st }); r.w.push(b); return b; };
    r.we = W('$W_E$', { x: 64, y: 156, w: 100, h: 54, size: 26 }); r.wp = W('$W_{\\mathrm{pos}}$', { x: 64, y: 230, w: 100, h: 54, size: 26 });
    [8, 16].forEach(k => S.path(`M786 ${262 + k}H${786 + k}V${406 + k}H${214 + k}V406`, 'q dash', { show: true }));   // more blocks behind this one
    r.frame = S.box('', { x: 214, y: 262, w: 572, h: 144, cls: 'open dash', show: true });
    r.flab = S.txt(`${G3.L} blocks`, { x: 214, y: 430, cls: 't22 sec', show: true });
    r.s = [S.path(`M164 183L190 ${sy}M164 257L190 ${sy}`, 'b w3'), S.line(190, sy, 826, sy, 'b w4'), S.line(886, sy, 910, sy, 'b w4'), S.arrow(990, sy, 1046, sy, 'b w4', { head: 16 })];
    const part = (x, name) => {
      S.circle(x, sy, 7, 'fb', { show: true });
      S.route([[x, sy], [x, wy], [x + 19, wy]], 'k', { head: 9, show: true });
      const ln = W('LN', { x: x + 22, y: wy - bh / 2, w: 56, h: bh });
      S.arrow(x + 80, wy, x + 90, wy, 'k', { head: 8, show: true });
      const b = W(name, { x: x + 92, y: wy - bh / 2, w: 120, h: bh });
      S.route([[x + 214, wy], [x + 236, wy], [x + 236, sy + 19]], 'k', { head: 9, show: true });
      plus(S, x + 236, sy, true);
      return [ln, b];
    };
    r.pa = part(240, 'Attention'); r.pm = part(506, 'MLP');
    r.lnf = W('LN', { x: 830, y: sy - bh / 2, w: 56, h: bh }); r.wu = W('$W_U$', { x: 910, y: sy - 27, w: 80, h: 54, size: 26 });
    r.loss = S.txt(`loss $L = ${F.f2(EX.loss)}$`, { x: 1058, y: sy, ay: 0.5, cls: 't26' });
    r.back = S.arrow(1150, 462, 64, 462, 'k w3', { head: 14 });
    r.backLab = S.txt('backpropagation', { x: 607, ax: 0.5, y: 468, cls: 't24' });
    r.leg = [S.div('sw-w', '', { x: 64, y: 516, w: 40, h: 26 }), S.txt('weights', { x: 116, y: 529, ay: 0.5, cls: 't24' }),
      S.div('sw-a', '', { x: 300, y: 527, w: 40, h: 4 }), S.txt('activations', { x: 352, y: 529, ay: 0.5, cls: 't24' })];
    return r;
  },
  steps: [
    (t, r) => { t.say('A training step starts with a forward pass: the input flows through the model and gives $n$ distributions.');
      t.draw(r.s[0], { delay: 300, dur: 300 }).draw(r.s[1], { delay: 600, dur: 1200, ease: 'linear' }).draw(r.s[2], { delay: 1800, dur: 100 }).draw(r.s[3], { delay: 1900, dur: 300 }); },
    (t, r) => { t.say('The distributions and the targets give one number, the loss.');
      t.show(r.loss); },
    (t, r) => { t.say('Backpropagation gives every weight a gradient, and all of them change at once: $W_U$, every LayerNorm, every MLP, every attention, $W_E$ and $W_{\\mathrm{pos}}$.');
      t.draw(r.back, { dur: 1400, ease: 'linear' }).show(r.backLab, { delay: 300 });
      [r.wu, r.lnf, r.pm[1], r.pm[0], r.pa[1], r.pa[0], r.we, r.wp].forEach((b, i) => t.cls(b, 'upd', true, { delay: 200 + i * 160 })); },
    (t, r) => { t.say('Weights are learned in training and then fixed; activations are computed anew from every input, and the stream holds activations.');
      t.show(r.leg, { lag: 120 }); },
  ] });

/* ---- 7. Inference ---- */
/* the prompt stands as one sequence on two lines; the model below writes one token per run, which joins the end of
   the sequence; a sketch of 16 small tokens stands for the window of 2,048 */
Scene.add('infer', {
  build(S) {
    const I = D.inf, r = { seq: [], ans: [], strips: [] }, gap = 8, ch = 44, ly = [132, 188];
    let x = 64;
    const chip = (w, y, show) => { const c = S.chip(w.replace(/</g, '&lt;').replace(/>/g, '&gt;'), { x, y, h: ch, cls: 'sm' + (/^<.+>$/.test(w) ? ' sp' : ''), show });
      c.style.left = x + 'px'; x += c.offsetWidth + gap; return c; };
    I.prompt.forEach((line, k) => { x = 64; line.forEach(w => r.seq.push(chip(w, ly[k]))); });
    r.ans = I.answer.map(w => chip(w, ly[1]));
    const bx = 340, by = 296, bw = 280, bh = 72, cy = by + bh / 2, sx = 684, sw = 1216 - sx;
    r.box = S.box('Transformer', { x: bx, y: by, w: bw, h: bh, size: 26, show: true });
    r.fixed = S.txt('weights fixed', { x: bx + bw / 2, ax: 0.5, y: by + bh + 8, cls: 't22 sec', show: true });
    r.ain = S.arrow(bx + bw / 2, 244, bx + bw / 2, by - 6, '');
    r.aout = S.arrow(bx + bw + 6, cy, sx - 8, cy, '');
    r.strips = I.runs.map(run => S.strip({ x: sx, y: cy - 22, w: sw, h: 44, cls: 'lg', segs: segsOf(run) }));
    r.vocab = S.txt('a probability for every token of the vocabulary', { x: sx, y: cy + 30, cls: 't22 sec' });
    const a0 = r.ans[0], a2 = r.ans[2], l = parseFloat(a0.style.left), rr = parseFloat(a2.style.left) + a2.offsetWidth;
    r.brk = S.bracket(l, ly[1] + ch + 10, rr, ly[1] + ch + 10, 'q');
    r.answer = S.txt('the answer', { x: (l + rr) / 2, ax: 0.5, y: ly[1] + ch + 14, cls: 't22 sec' });
    // the window: small tokens without text, and a frame that holds I.win of them
    const tw = 28, tp = 34, wy = 470;
    r.wt = Array.from({ length: I.total }, (_, i) => S.chip('', { x: 72 + i * tp, y: wy, w: tw, h: 40, cls: 'sm' }));
    r.frame = S.box('', { x: 64, y: wy - 8, w: I.win * tp + 10, h: 56, cls: 'open' });
    r.wlab = S.txt(`at most ${int(G3.ctx)} tokens`, { x: 64, y: wy - 46, cls: 't22 sec' });
    r.tp = tp;
    return r;
  },
  steps: [
    (t, r) => { t.say('Training is over; the weights no longer change. Using the model to write text is called inference: it runs only forward, with no loss and no backpropagation.'); },
    (t, r) => { t.say('The system prompt and the user’s prompt are joined, special tokens mark each part, and the model receives one sequence of tokens.');
      t.show(r.seq, { lag: 70 }).draw(r.ain, { delay: 70 * r.seq.length + 300, dur: 400 }); },
    (t, r) => { t.say('One token is chosen from the probabilities, as on slide 6, and added to the end of the sequence; the model runs again, and each run adds one token.');
      [0, 1, 2].forEach(k => { const d0 = k * 1700, s = r.strips[k], seg = s.segs[0].el;
        if (k) t.hide(r.strips[k - 1], { delay: d0 - 100 });
        t.show(s, { delay: d0, y: 0 }).cls(seg, 'on', true, { delay: d0 + 350 });
        if (!k) t.draw(r.aout, { dur: 300 }).show(r.vocab, { delay: 300 });
        t.fly(seg, r.ans[k], { delay: d0 + 600, dur: 900 }); }); },
    (t, r) => { const W = D.inf.win;
      t.say(`The model reads at most ${int(G3.ctx)} tokens at a time. Until then the sequence grows; after that, the oldest token is dropped each time a new one is added.`);
      t.show([r.frame, r.wlab]).show(r.wt.slice(0, W), { delay: 300, lag: 70, y: 0 });
      const d1 = 300 + W * 70 + 500;
      r.wt.slice(W).forEach((c, j) => { const d = d1 + j * 1100;
        t.show(c, { delay: d, y: 0 }).geom(r.frame, { x: 64 + (j + 1) * r.tp }, { delay: d + 150, dur: 600 }).dim(r.wt[j], { to: 0.2, delay: d + 400 }); });
      t.geom(r.wlab, { x: 64 + (r.wt.length - W) * r.tp }, { delay: d1 + 150, dur: 600 + (r.wt.length - W - 1) * 1100 }); },
    (t, r) => { const s = r.strips[3], seg = s.segs[0].el;
      t.say('The loop stops when the model writes the end token, or when the answer reaches a length limit. The tokens written after the prompt are the answer.');
      t.hide(r.strips[2]).show(s, { delay: 100, y: 0 }).cls(seg, 'on', true, { delay: 450 }).fly(seg, r.ans[3], { delay: 700, dur: 900 });
      t.cls(r.ans.slice(0, 3), 'lit', true, { delay: 1800 }).draw(r.brk, { delay: 1900, dur: 500 }).show(r.answer, { delay: 2200 }); },
  ] });
})();
