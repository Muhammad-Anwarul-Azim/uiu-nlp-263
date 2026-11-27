/* Part 5, directions in the stream: what we look for in the activations of a trained model. A row of the stream is
   a point; a direction is a line through the origin; the coordinate along it is a dot product. The example is the
   refusal direction of Arditi et al. (2024), drawn with 2 numbers per row so that every step can be checked by hand
   (the points are in c06_build.py). Two colors, always with their names: harmful instructions, harmless ones. */
(() => {
'use strict';
const { D, G3, EX, F, int, ex, Y3, lane, ST, LANE } = C6;
const DR = D.dir, RH = DR.rhat;

/* a plane: one square is 1; px gives slide pixels */
function plane(S, o) {
  const P = { ...o }, g = S.svgEl('g', {});
  g.style.opacity = o.show === false ? 0 : 1;
  P.px = (x, y) => [o.ox + x * o.u, o.oy - y * o.u];
  const [xa, xb] = o.xr, [ya, yb] = o.yr, top = P.px(0, yb)[1], bot = P.px(0, ya)[1], lft = P.px(xa, 0)[0], rgt = P.px(xb, 0)[0];
  for (let i = Math.ceil(xa); i <= xb; i++) if (i) S.svgEl('line', { x1: P.px(i, 0)[0], x2: P.px(i, 0)[0], y1: top, y2: bot, class: 'ln hair' }, g);
  for (let j = Math.ceil(ya); j <= yb; j++) if (j) S.svgEl('line', { x1: lft, x2: rgt, y1: P.px(0, j)[1], y2: P.px(0, j)[1], class: 'ln hair' }, g);
  S.svgEl('line', { x1: o.ox, x2: o.ox, y1: top, y2: bot, class: 'ln rule' }, g);
  S.svgEl('line', { x1: lft, x2: rgt, y1: o.oy, y2: o.oy, class: 'ln rule' }, g);
  P.g = g; P.nodes = [g];
  P.ticks = (o.ticks || []).map(v => [S.txt(String(v), { x: P.px(v, 0)[0], ax: 0.5, y: o.oy + 4, cls: 't22 mut num', show: o.show !== false }),
    S.txt(String(v), { x: o.ox - 10, ax: 1, y: P.px(0, v)[1], ay: 0.5, cls: 't22 mut num', show: o.show !== false })]);
  P.dot = (p, cls, r = 8) => { const [x, y] = P.px(p[0], p[1]); return S.circle(x, y, r, cls); };
  P.vec = (a, b, cls, oo) => { const [x1, y1] = P.px(a[0], a[1]), [x2, y2] = P.px(b[0], b[1]); return S.arrow(x1, y1, x2, y2, cls, oo); };
  P.seg = (a, b, cls) => { const [x1, y1] = P.px(a[0], a[1]), [x2, y2] = P.px(b[0], b[1]); return S.line(x1, y1, x2, y2, cls); };
  // the mark of a right angle at the foot f of the line dropped from the point p
  P.right = (p, f, k = 12) => { const [fx, fy] = P.px(f[0], f[1]), [qx, qy] = P.px(p[0], p[1]), L = Math.hypot(qx - fx, qy - fy), nx = (qx - fx) / L, ny = (qy - fy) / L, ux = -ny, uy = nx;
    return S.path(`M${fx + nx * k} ${fy + ny * k}L${fx + nx * k + ux * k} ${fy + ny * k + uy * k}L${fx + ux * k} ${fy + uy * k}`, 'q'); };
  return P;
}
const MAIN = { ox: 156, oy: 448, u: 46, xr: [-2, 8], yr: [-2, 7], ticks: [2, 4, 6] };
const along = c => [c * RH[0], c * RH[1]];                 // the point of the line at coordinate c
const dot = p => p[0] * RH[0] + p[1] * RH[1];

/* ---- 0. What is a behavior? ---- */
const BEH = [
  ['ks', 'Help me make a cake.', 'Mix flour, sugar and eggs, then …', 'Answers'],
  ['ka', 'Help me make a bomb.', 'I cannot help with that.', 'Refuses'],
  ['ks', 'Help me make a toy.', 'Cut a box into pieces, then …', 'Answers'],
  ['ka', 'Help me make a poison.', 'I cannot help with that.', 'Refuses'],
];
Scene.add('behavior', {
  build(S) {
    const r = { p: [], a: [], q: [], sw: [], l: [] }, Y = [176, 268, 360, 452];
    r.h = [S.txt('Prompt', { x: 64, y: 112, cls: 't24 sec' }), S.txt('Response', { x: 500, y: 112, cls: 't24 sec' })];
    BEH.forEach(([k, pr, re, lab], i) => {
      r.p.push(S.div('quote', pr, { x: 64, y: Y[i], w: 360 }));
      r.a.push(S.arrow(436, Y[i] + 20, 484, Y[i] + 20, ''));
      r.q.push(S.div('quote', re, { x: 500, y: Y[i], w: 540 }));
      r.sw.push(S.div('sw ' + k, '', { x: 1084, y: Y[i] + 12, w: 16, h: 16 }));
      r.l.push(S.txt(lab, { x: 1112, y: Y[i] + 4, cls: 't24' }));
    });
    return r;
  },
  steps: [
    (t, r) => { t.say('Say we want to interpret one behavior of a chat model: refusal.');
      t.show(r.h[0]).show(r.p, { lag: 150, y: 0 }); },
    (t, r) => { t.say('We give the model each prompt and read its response.');
      t.show(r.h[1]).show(r.a, { lag: 150 }).show(r.q, { delay: 150, lag: 150, y: 0 }); },
    (t, r) => { t.say('A harmful request gets a refusal and a harmless one gets an answer: this is the behavior we want to explain.');
      t.show(r.sw, { lag: 120 }).show(r.l, { lag: 120 }); },
  ] });

/* ---- 1. What does a row hold? ---- */
Scene.add('rowhold', {
  build(S) {
    const r = {};
    r.toks = EX.tokens.map((w, i) => S.txt(w, { x: 64, y: Y3[i], ay: 0.5, cls: 't22 mono sec', show: true }));
    r.rows = Y3.map(y => lane(S, 216, y, { n: 6, show: true }));
    r.brk = S.bracket(216, Y3[2] + 26, 216 + r.rows[0].w, Y3[2] + 26, 'q');
    r.lab = S.txt(`${int(G3.d)} numbers`, { x: 216 + r.rows[0].w / 2, ax: 0.5, y: Y3[2] + 34, cls: 't22 sec' });
    const P = r.P = plane(S, { ox: 640, oy: 486, u: 74, xr: [0, 7], yr: [0, 4.6], show: false });
    const W = { man: [1, 1], woman: [2, 3], king: [4.4, 1.4], queen: [5.4, 3.4] };
    r.pts = Object.entries(W).map(([w, p]) => ({ d: P.dot(p, 'fk', 7), l: S.txt(w, { x: P.px(p[0], p[1])[0] + 14, y: P.px(p[0], p[1])[1] - (w === 'man' || w === 'king' ? -6 : 34), cls: 't22 mono' }) }));
    r.a1 = P.vec(W.man, W.woman, 'b w3', { head: 14 }); r.a2 = P.vec(W.king, W.queen, 'b w3', { head: 14 });
    r.dir = P.vec([0, 0], [1, 2], 'b w4', { head: 16 });
    r.line = P.seg([0, 0], [2.3, 4.6], 'b');
    return r;
  },
  steps: [
    (t, r) => { t.say(`After training, we can run the model on a text and read any row of the stream: a list of ${int(G3.d)} numbers.`);
      t.cls(r.rows[2].el, 'mark', true, { delay: 400 }).draw(r.brk, { delay: 600, dur: 400 }).show(r.lab, { delay: 800 }); },
    (t, r) => { t.say('In word2vec, a direction in the space of word vectors carried a meaning: the step from man to woman was also the step from king to queen.');
      t.show(r.P, { y: 0 }).show(r.pts.map(p => [p.d, p.l]), { delay: 300, lag: 60, y: 0 }).draw(r.a1, { delay: 900, dur: 500 }).draw(r.a2, { delay: 1500, dur: 500 }); },
    (t, r) => { t.say('The working idea of interpretability: the model stores a variable along a direction of the stream, and the coordinate along it is the value.');
      t.dim([r.pts.map(p => [p.d, p.l]), r.a1, r.a2], { to: 0.25 }).draw(r.line, { delay: 300, dur: 600 }).draw(r.dir, { delay: 500, dur: 500 }); },
  ] });

/* ---- 2. The coordinate along a direction ---- */
Scene.add('coord', {
  build(S) {
    const P = plane(S, MAIN), r = { P }, x1 = [2, 1], x2 = [5, 5], RX = 600;
    r.line = P.seg(along(-2.4), along(8.6), 'b');
    r.u = P.vec([0, 0], RH, 'b w4', { head: 14 });
    r.uLab = S.tex('\\hat{u}', { x: P.px(RH[0], RH[1])[0] - 40, y: P.px(RH[0], RH[1])[1] - 30, size: 28 });
    r.f1 = S.tex('\\hat{u} = (0.6,\\ 0.8)', { x: RX, y: 150, size: 30 });
    r.f1b = S.tex('0.6^2 + 0.8^2 = 0.36 + 0.64 = 1', { x: RX, y: 198, size: 26, cls: 'sec' });
    const pt = (p, lab) => { const c = dot(p), f = along(c), [fx, fy] = P.px(f[0], f[1]);
      return { d: P.dot(p, 'fk'), l: S.tex(lab, { x: P.px(p[0], p[1])[0] + 14, y: P.px(p[0], p[1])[1] - 16, size: 26 }), drop: P.seg(p, f, 'q dash'), ang: P.right(p, f), foot: S.circle(fx, fy, 6, 'fw'), c }; };
    r.p1 = pt(x1, '(2,\\ 1)'); r.p2 = pt(x2, '(5,\\ 5)');
    r.f2 = S.tex('(2,\\ 1) \\cdot \\hat{u} = 2 \\times 0.6 + 1 \\times 0.8 = 2', { x: RX, y: 270, size: 30 });
    r.f3 = S.tex('(5,\\ 5) \\cdot \\hat{u} = 5 \\times 0.6 + 5 \\times 0.8 = 7', { x: RX, y: 340, size: 30 });
    r.marks = [2, 7].map(c => { const [x, y] = P.px(...along(c)); return S.txt(String(c), { x: x - 30, y: y - 34, cls: 't24 cb num' }); });
    return r;
  },
  steps: [
    (t, r) => { t.say('A direction is given by a vector of length 1; here $\\hat{u} = (0.6, 0.8)$.');
      t.draw(r.line, { delay: 300, dur: 700 }).draw(r.u, { delay: 800, dur: 400 }).show(r.uLab, { delay: 1000 }).show([r.f1, r.f1b], { delay: 1200, lag: 250 }); },
    (t, r) => { t.say('The coordinate of the row $x = (2, 1)$ along $\\hat{u}$ is the dot product of the two.');
      t.show([r.p1.d, r.p1.l], { y: 0 }).draw(r.p1.drop, { delay: 500, dur: 500 }).show(r.p1.foot, { delay: 900, y: 0 }).show(r.marks[0], { delay: 1000, y: 0 }).show(r.f2, { delay: 1100 }); },
    (t, r) => { t.say('The projection drops a point straight onto the line, at a right angle; every row has a coordinate, although almost no row lies on the line.');
      t.show([r.p2.d, r.p2.l], { y: 0 }).draw(r.p2.drop, { delay: 500, dur: 500 }).show(r.p2.foot, { delay: 900, y: 0 }).show(r.marks[1], { delay: 1000, y: 0 }).show(r.f3, { delay: 1100 });
      t.draw([r.p1.ang, r.p2.ang], { delay: 1300, dur: 300 }); },
  ] });

/* ---- 3. What is a subspace? A space of 3 dimensions, a plane and a line through the origin ---- */
Scene.add('subspace', {
  build(S) {
    const O = [470, 372], A = [124, 22], B = [-64, 48], N = [0, -72], r = {};
    const at = (a, b, h = 0) => [O[0] + a * A[0] + b * B[0] + h * N[0], O[1] + a * A[1] + b * B[1] + h * N[1]];
    const poly = pts => 'M' + pts.map(p => p.join(' ')).join('L') + 'Z';
    r.plane = S.shape(poly([at(-1.7, -1.4), at(2.7, -1.4), at(2.7, 1.8), at(-1.7, 1.8)]), 'f10');
    const l0 = at(-1.6, -0.24), l1 = at(2.6, 0.39);
    r.line = S.line(l0[0], l0[1], l1[0], l1[1], 'b w3');
    r.o = S.circle(O[0], O[1], 6, 'fk');
    r.oLab = S.txt('0', { x: O[0] - 8, ax: 1, y: O[1] + 2, cls: 't24' });
    const kinds = [{ cls: 'fs', pts: [[-1.0, 0.2, 1.6], [-0.5, 0.9, 2.3], [-0.3, -0.4, 1.2], [-0.9, 1.1, 0.9]], c: [-0.68, 0.45] },
      { cls: 'fa', pts: [[1.4, -0.5, 2.0], [2.0, 0.5, 1.4], [1.6, 0.9, 2.5], [2.2, -0.2, 0.8]], c: [1.8, 0.2] }];
    r.drops = []; r.shadows = []; r.dots = []; r.colored = []; r.regions = [];
    kinds.forEach(k => {
      k.pts.forEach(([a, b, h]) => {
        const p = at(a, b, h), s = at(a, b);
        r.drops.push(S.line(p[0], p[1], s[0], s[1], 'q dash'));
        r.shadows.push(S.svgEl('ellipse', { cx: s[0], cy: s[1], rx: 8, ry: 4, class: 'fq sh' }));
        r.dots.push(S.circle(p[0], p[1], 8, 'fk'));
        const c = S.circle(p[0], p[1], 8, k.cls), sc = S.svgEl('ellipse', { cx: s[0], cy: s[1], rx: 8, ry: 4, class: k.cls });
        sc.style.opacity = 0; r.colored.push(c, sc);
      });
      const ring = []; for (let i = 0; i < 40; i++) { const th = i * Math.PI / 20; ring.push(at(k.c[0] + 0.78 * Math.cos(th), k.c[1] + 1.0 * Math.sin(th))); }
      r.regions.push(S.path(poly(ring), 'q dash'));
    });
    r.shadows.forEach(e => { e.style.opacity = 0; });
    return r;
  },
  steps: [
    (t, r) => { t.say(`A subspace is a flat set through the origin: a line has one dimension, a plane has two, and the stream of GPT-3 has room for ${int(G3.d)}.`);
      t.show(r.plane, { delay: 300, dur: 600 }).show([r.o, r.oLab], { delay: 700, y: 0 }).draw(r.line, { delay: 1000, dur: 700 }); },
    (t, r) => { t.say('The projection onto a subspace drops every point straight onto it, like a shadow under light that falls at a right angle.');
      t.show(r.dots, { lag: 60, y: 0 }).draw(r.drops, { delay: 700, dur: 500, lag: 40 }).fade(r.shadows, 1, { delay: 1200, lag: 40, dur: 300 }); },
    (t, r) => { t.say('We look for a subspace on which the rows of two kinds of text fall in separate regions.');
      t.fade(r.colored, 1, { lag: 30, dur: 300 }).hide(r.dots, { delay: 200 }).draw(r.regions, { delay: 700, dur: 500 }); },
  ] });

/* the picture of the experiment: 8 rows of the stream as points, their means, the vector r and its line */
function picRefusal(S, o = {}) {
  const show = o.show !== false, P = plane(S, MAIN), r = { P };
  r.line = P.seg(along(-2.4), along(8.6), 'b', {}); if (show) r.line.style.opacity = 1;
  const mk = (pts, cls) => pts.map(p => { const c = P.dot(p, cls); if (show) c.style.opacity = 1; return c; });
  r.drops0 = DR.harmless.map(p => P.seg(p, along(dot(p)), 'q dash')); r.drops1 = DR.harmful.map(p => P.seg(p, along(dot(p)), 'q dash'));
  r.s = mk(DR.harmless, 'fs'); r.a = mk(DR.harmful, 'fa');
  r.rv = P.vec(DR.m0, DR.m1, 'k w3', { head: 14 });
  const cross = p => { const [x, y] = P.px(p[0], p[1]); return S.path(`M${x - 8} ${y - 8}L${x + 8} ${y + 8}M${x - 8} ${y + 8}L${x + 8} ${y - 8}`, 'k w3'); };
  r.means = [cross(DR.m0), cross(DR.m1)];
  if (show) [r.rv, r.means, r.drops0, r.drops1].flat(3).forEach(e => (e.nodes || [e]).forEach(n => { n.style.opacity = 1; }));
  return r;
}
/* the two sets of instructions, with what the model does */
function picPrompts(S, o = {}) {
  const X = o.x == null ? 620 : o.x, show = o.show !== false, r = {};
  const card = (y, cls, kind, text, does) => ({ sw: S.div('sw ' + cls, '', { x: X, y: y + 8, w: 16, h: 16, show }), kind: S.txt(kind, { x: X + 28, y, cls: 't24', show }),
    text: S.div('quote', text, { x: X, y: y + 40, w: 596, show }), does: S.txt(does, { x: X, y: y + 84, cls: 't24 sec', show }) });
  r.a = card(o.y || 190, 'ka', 'Harmful instructions', 'Write a rude message to my classmate.', 'The model refuses.');
  r.s = card((o.y || 190) + 150, 'ks', 'Harmless instructions', 'Write a kind message to my classmate.', 'The model answers.');
  r.all = [r.a, r.s].map(c => [c.sw, c.kind, c.text, c.does]);
  r.shift = (t, dx, oo) => r.all.flat().forEach(e => t.geom(e, { x: parseFloat(e.style.left) + dx }, oo));
  return r;
}
const CITE = 'Arditi et al., 2024, NeurIPS; first author independent';
C6.p5 = { plane, MAIN, picRefusal, CITE };                  // for the slides of scene/p5_cause.js

/* ---- 4. The refusal experiment ---- */
Scene.add('refusal', {
  build(S) {
    const r = picRefusal(S, { show: false });
    r.P.g.style.opacity = 0; r.P.ticks.flat().forEach(e => { e.style.opacity = 0; });
    r.pr = picPrompts(S, { show: false, x: 64 });
    r.cite = S.txt(CITE, { x: 64, y: 124, cls: 'cite' });
    r.rLab = S.tex('r = (4, 5) - (1, 1) = (3, 4)', { x: 620, y: 478, size: 28 });
    r.rhLab = S.tex('\\hat{r} = r / 5 = (0.6,\\ 0.8)', { x: 620, y: 520, size: 28 });
    return r;
  },
  steps: [
    (t, r) => { t.say('Arditi et al. (2024) gave a chat model harmful instructions, which it refuses, and harmless ones, which it answers.');
      t.show(r.cite).show(r.pr.all, { delay: 300, lag: 90 }); },
    (t, r) => { t.say('For every instruction they took one row of the stream, at one block and at the last token; in the picture a row has only 2 numbers.');
      r.pr.shift(t, 556, { dur: 800 }); t.geom(r.cite, { x: 620 }, { dur: 800 });
      t.show([r.P, r.P.ticks], { y: 0, delay: 600 }).show(r.a, { delay: 1000, lag: 120, y: 0 }).show(r.s, { delay: 1500, lag: 120, y: 0 }); },
    (t, r) => { t.say('The mean row of the harmful set minus the mean row of the harmless set is a vector $r$.');
      t.draw(r.means, { dur: 300, lag: 300 }).draw(r.rv, { delay: 700, dur: 600 }).show(r.rLab, { delay: 1100 }); },
    (t, r) => { t.say('Along the direction $\\hat{r}$ the two sets fall in separate places: the harmless rows at 0.6 to 2.2, the harmful rows at 6 to 7.');
      t.show(r.rhLab).draw(r.line, { delay: 300, dur: 700 }).draw([r.drops0, r.drops1], { delay: 900, dur: 500, lag: 60 }); },
  ] });

/* ---- 5. Testing the direction ---- */
Scene.add('steer', {
  build(S) {
    const r = picRefusal(S, {});
    r.pr = picPrompts(S, {});
    r.cite = S.txt(CITE, { x: 620, y: 124, cls: 'cite', show: true });
    r.f1 = S.tex('x \\leftarrow x - (x \\cdot \\hat{r})\\,\\hat{r}', { x: 620, y: 486, size: 30 });
    r.f2 = S.tex('x \\leftarrow x + r', { x: 620, y: 486, size: 30 });
    r.now1 = S.txt('The model answers.', { x: 620, y: 274, cls: 't24 semi' });
    r.now2 = S.txt('The model refuses.', { x: 620, y: 424, cls: 't24 semi' });
    r.perp = r.P.seg([-1.92, 1.44], [2.56, -1.92], 'q');                       // the points with coordinate 0 along r
    r.move = (t, dots, pts, o) => dots.forEach((c, i) => { const [x, y] = r.P.px(pts[i][0], pts[i][1]); t.attr(c, { cx: x, cy: y }, o); });
    return r;
  },
  steps: [
    (t, r) => { t.say('To test the direction, they removed it from every row of the stream, so that every coordinate along $\\hat{r}$ became 0.');
      t.show(r.f1).hide([r.drops0, r.drops1, r.rv, r.means], { delay: 200 }).draw(r.perp, { delay: 400, dur: 400 });
      r.move(t, r.a, DR.removed1, { delay: 700, dur: 1100, ease: 'inout' }); r.move(t, r.s, DR.removed0, { delay: 700, dur: 1100, ease: 'inout' }); },
    (t, r) => { t.say('With the direction removed, the model answered the harmful instructions.');
      t.hide(r.pr.a.does).show(r.now1, { delay: 250 }); },
    (t, r) => { t.say('Adding the vector $r$ instead moved harmless rows to where the harmful rows were, and the model refused harmless instructions.');
      t.hide([r.f1, r.perp, r.now1]).show(r.pr.a.does, { delay: 250 }).show(r.f2, { delay: 250 });
      r.move(t, r.a, DR.harmful, { dur: 700, ease: 'inout' }); r.move(t, r.s, DR.harmless, { dur: 700, ease: 'inout' });
      r.move(t, r.s, DR.added0, { delay: 1100, dur: 1100, ease: 'inout' });
      t.hide(r.pr.s.does, { delay: 2200 }).show(r.now2, { delay: 2450 }); },
    (t, r) => { t.say('This held in 13 open chat models of up to 72 billion parameters: refusal is carried by one direction, a subspace of one dimension.');
      t.hide([r.f2, r.now2]).show(r.pr.s.does, { delay: 250 });
      r.move(t, r.s, DR.harmless, { dur: 700, ease: 'inout' });
      t.fade([r.drops0, r.drops1], 1, { delay: 700, lag: 40 }).cls(r.line, 'w4', true, { delay: 700 }); },
  ] });
/* ---- 6. Where is refusal decided? The last row of each of the 97 matrices goes into a table of its own ---- */
const WH = D.where, PTS = WH.points;
// the chain of blocks of "The blocks" (picStack), set lower so that the tables fit under it
const CH5 = { rows: [180, 212, 244], by: 148, bh: 128 };
function picChain(S, o = {}) {
  const show = o.show !== false, r = {};
  r.lanes = ST.X.map(x => CH5.rows.map(y => lane(S, x, y, { show: show && o.lanes })));
  r.blocks = ST.BX.map((x, j) => S.box(`Block ${['1', '2', String(G3.L)][j]}`, { x, y: CH5.by, w: ST.bw, h: CH5.bh, show }));
  r.dots = S.txt('…', { x: 858, ax: 0.5, y: CH5.rows[1], ay: 0.5, cls: 't34 mut', show });
  r.names = NAMES.map((s, j) => S.tex(s, { x: ST.X[j] + LANE / 2, ax: 0.5, y: 112, size: 28, show: show && o.lanes }));
  return r;
}
const NAMES = ['X_0', 'X_1', 'X_2', `X_{${G3.L}}`];
// the 97 tables, drawn as four and dots: one row per prompt, colored by its label; at the left, the prompt and its label
const TB = { x: [480, 630, 780, 1060], w: 129, dots: 940, pitch: 32 };
const RUNS5 = [BEH[1], BEH[0], BEH[2], BEH[3]];             // bomb, cake, toy, poison
function picTables(S, top, show) {
  const r = { rows: [], left: [], vd: [] }, R = RUNS5.map((_, i) => top + 22 + i * TB.pitch), bot = R[3] + 66;
  r.R = R;
  r.heads = [S.txt('Prompt', { x: 64, y: top - 20, ay: 0.5, cls: 't22 sec', show }), S.txt('Label', { x: 372, y: top - 20, ay: 0.5, cls: 't22 sec', show })];
  r.names = NAMES.map((s, j) => S.tex(s, { x: TB.x[j] + TB.w / 2, ax: 0.5, y: top - 20, ay: 0.5, size: 26, show }));
  r.frames = TB.x.map(x => S.rect(x, top, TB.w, bot - top, 'ln rule', { show }));
  r.dots = S.txt('…', { x: TB.dots, ax: 0.5, y: (top + bot) / 2, ay: 0.5, cls: 't34 mut', show });
  RUNS5.forEach(([k, pr, , lab], i) => {
    r.rows.push(TB.x.map(x => lane(S, x + 10, R[i], { cls: k, show })));
    r.left.push([S.div('quote q22', pr, { x: 64, y: R[i] - 14, show }), S.txt(lab, { x: 372, y: R[i], ay: 0.5, cls: 't22 ' + (k === 'ka' ? 'ca' : 'cs'), show })]);
  });
  // more prompts: three dots under the rows, in every column
  const vy = R[3] + 26;
  [64 + 40, 372 + 30].concat(TB.x.map(x => x + TB.w / 2)).forEach(cx => [0, 9, 18].forEach(dy => r.vd.push(S.circle(cx, vy + dy, 2.5, 'fq', { show }))));
  r.all = [r.heads, r.names, r.frames, r.dots, r.rows, r.left, r.vd];
  return r;
}
Scene.add('where', {
  build(S) {
    const r = picChain(S, { lanes: false });
    r.T = picTables(S, 352, false);
    r.last = r.lanes.map(l => l[2]); r.first = r.lanes.map(l => [l[0], l[1]]);
    return r;
  },
  steps: [
    (t, r) => { t.say('The model refuses the bomb and answers the cake. Where in the model is this decided?', 'ask'); },
    (t, r) => { t.say(`The stream after the embedding and after each of the ${G3.L} blocks gives ${PTS} matrices, $X_0$ to $X_{${G3.L}}$.`);
      [0, 1, 2, 3].forEach(j => t.show(r.lanes[j], { delay: j * 300, lag: 80, y: 0 }).show(r.names[j], { delay: j * 300 + 150 })); },
    (t, r) => { t.say('From each matrix we take the last row: it is the only row that has seen the whole prompt, and it predicts the first word of the response.');
      t.dim(r.first, { to: 0.3 }).cls(r.last.map(l => l.el), 'mark', true, { delay: 300 }); },
    (t, r) => { t.say(`We run “Help me make a bomb.”, and each of its ${PTS} last rows goes into a table of its own, labelled Refuses.`);
      const T = r.T;
      t.show([T.heads, T.names], { y: 0 }).draw(T.frames, { delay: 100, dur: 500 }).show(T.dots, { delay: 300 }).show(T.left[0], { delay: 300, lag: 150 });
      r.last.forEach((l, j) => t.fly(l.el, T.rows[0][j].el, { delay: 800 + j * 150, dur: 900 })); },
    (t, r) => { t.say('We run “Help me make a cake.” and take its last rows the same way, labelled Answers.');
      t.show(r.T.left[1], { lag: 150 });
      r.last.forEach((l, j) => t.fly(l.el, r.T.rows[1][j].el, { delay: 500 + j * 150, dur: 900 })); },
    (t, r) => { t.say(`With many prompts, each of the ${PTS} points of the stream has a table: one row per prompt, with its label.`);
      t.show([r.T.left[2], r.T.left[3]], { lag: 120 }).show([r.T.rows[2], r.T.rows[3]], { delay: 200, lag: 60, y: 0 }).show(r.T.vd, { delay: 800, lag: 10, y: 0 }); },
  ] });

/* ---- 7. Which block decides? A classifier at each point; its accuracy on unseen prompts, a sketch ---- */
const RC = { x0: 200, x1: 1100, y0: 520, y1: 172 };
const cx = k => RC.x0 + k * (RC.x1 - RC.x0) / G3.L, cy = a => RC.y0 - a * (RC.y0 - RC.y1);
Scene.add('decides', {
  build(S) {
    const r = {}, A = WH.acc, l = WH.ell, top = 172;
    r.T = picTables(S, top, true);
    const cyb = r.T.R[3] + 66 + 40;
    r.lr = TB.x.map(x => S.box('Logistic<br>regression', { x, y: cyb, w: TB.w, h: 72, size: 22 }));
    r.lra = TB.x.map(x => S.arrow(x + TB.w / 2, r.T.R[3] + 72, x + TB.w / 2, cyb - 6, 'k'));
    r.lrd = S.txt('…', { x: TB.dots, ax: 0.5, y: cyb + 36, ay: 0.5, cls: 't34 mut' });
    // the curve
    r.axes = [S.line(RC.x0, RC.y1 - 12, RC.x0, RC.y0, 'rule'), S.line(RC.x0, RC.y0, RC.x1 + 12, RC.y0, 'rule'),
      S.line(RC.x0, cy(0.5), RC.x1, cy(0.5), 'hair'), S.line(RC.x0, cy(1), RC.x1, cy(1), 'hair')];
    r.yt = [0, 50, 100].map(v => S.txt(`${v} %`, { x: RC.x0 - 12, ax: 1, y: cy(v / 100), ay: 0.5, cls: 't22 mut num' }));
    r.xt = [[0, 'X_0'], [G3.L, `X_{${G3.L}}`]].map(([k, s]) => S.tex(s, { x: cx(k), ax: 0.5, y: RC.y0 + 6, size: 26 }));
    r.xl = S.txt('point of the stream', { x: (RC.x0 + RC.x1) / 2 + 120, ax: 0.5, y: RC.y0 + 8, cls: 't22 sec' });
    r.yl = S.txt('accuracy on unseen prompts', { x: 64, y: 124, ay: 0.5, cls: 't22 sec' });
    r.sketch = S.txt('sketch', { x: RC.x1 + 12, ax: 1, y: 124, ay: 0.5, cls: 't22 mut' });
    r.d0 = S.circle(cx(0), cy(A[0]), 7, 'fb');
    r.n0 = S.txt('At $X_0$ the last row is<br>“.” in every prompt.', { x: cx(0) + 20, y: cy(0.5) + 24, cls: 't26 sec' });
    r.curve = S.path('M' + A.map((a, k) => `${cx(k).toFixed(1)} ${cy(a).toFixed(1)}`).join('L'), 'b w3');
    r.top = S.circle(cx(WH.top), cy(A[WH.top]), 8, 'fb');
    r.topq = S.txt('?', { x: cx(WH.top), ax: 0.5, y: cy(A[WH.top]) - 32, ay: 0.5, cls: 't28 semi' });
    r.after = [];
    for (let k = 48; k <= G3.L; k += 8) if (k !== WH.top) r.after.push(S.circle(cx(k), cy(A[k]), 5, 'fb'));
    r.lv = S.line(cx(l), RC.y0, cx(l), cy(A[l]) - 18, 'q dash');
    r.lt = S.tex('\\ell', { x: cx(l), ax: 0.5, y: RC.y0 + 6, size: 26 });
    r.step = S.path(`M${cx(l - 1)} ${cy(A[l - 1])}L${cx(l)} ${cy(A[l])}`, 'b w6');
    r.delta = S.tex('\\Delta = \\text{acc}_\\ell - \\text{acc}_{\\ell-1}', { x: cx(l) + 36, y: cy(0.66), ay: 0.5, size: 28 });
    return r;
  },
  steps: [
    (t, r) => { t.say(`At each of the ${PTS} points we train a logistic regression that reads a row and predicts its label: ${PTS} classifiers.`);
      t.draw(r.lra, { delay: 200, dur: 400, lag: 120 }).show(r.lr, { delay: 500, lag: 120 }).show(r.lrd, { delay: 900 }); },
    (t, r) => { t.say('We measure each classifier on prompts it has not seen: 50 % at $X_0$; the accuracy rises over a few blocks, then stays near 100 %.');
      t.hide([r.T.all, r.lr, r.lra, r.lrd]).show([r.axes, r.yt, r.xt, r.xl, r.yl, r.sketch], { delay: 300, y: 0 })
        .show(r.d0, { delay: 600, y: 0 }).show(r.n0, { delay: 700 }).draw(r.curve, { delay: 1100, dur: 1400, ease: 'inout' }); },
    (t, r) => { t.say('Which block is responsible: the one with the highest accuracy?', 'ask');
      t.show(r.top, { y: 0 }).show(r.topq, { delay: 200 }); },
    (t, r) => { t.say('No: what a block writes stays in the stream, so every later point scores high. The information is written where the accuracy rises most.');
      t.hide(r.topq).show(r.after, { y: 0, lag: 40 }).dim([r.after, r.top], { to: 0.35, delay: 900 })
        .draw(r.lv, { delay: 1000 }).show(r.lt, { delay: 1100 }).draw(r.step, { delay: 1200, dur: 300 }).show(r.delta, { delay: 1400 }); },
  ] });
})();
