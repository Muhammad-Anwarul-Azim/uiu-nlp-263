/* Part 5, after "Which block decides?": the refusal direction as a difference of means, the causal test by removing
   and adding it (Arditi et al., 2024), and a behavior that needs two directions. Rows with 2 numbers, as on the
   hidden slides "The refusal experiment" and "Testing the direction"; their points are in c06_build.py, sections 5
   and 9. The picture of the third slide is an illustration, not a measured result. */
(() => {
'use strict';
const { D } = C6, { plane, MAIN, picRefusal, CITE } = C6.p5, DR = D.dir, TW = D.two;
const RX = 620;

/* a legend of the two kinds of prompts, at the right */
function legend(S, y, show) {
  return [S.div('sw ka', '', { x: RX, y: y + 8, w: 16, h: 16, show }), S.txt('Harmful prompts: the model refuses.', { x: RX + 28, y, cls: 't24', show }),
    S.div('sw ks', '', { x: RX, y: y + 52, w: 16, h: 16, show }), S.txt('Harmless prompts: the model answers.', { x: RX + 28, y: y + 44, cls: 't24', show })];
}
const moveTo = (t, P, dots, pts, o) => dots.forEach((c, i) => { const [x, y] = P.px(pts[i][0], pts[i][1]); t.attr(c, { cx: x, cy: y }, o); });

/* ---- 8. The refusal direction ---- */
Scene.add('rdir', {
  build(S) {
    const r = picRefusal(S, { show: false });
    r.P.g.style.opacity = 0; r.P.ticks.flat().forEach(e => { e.style.opacity = 0; });
    r.cite = S.txt(CITE, { x: RX, y: 124, cls: 'cite' });
    r.leg = legend(S, 180, false);
    const [m0x, m0y] = r.P.px(DR.m0[0], DR.m0[1]), [m1x, m1y] = r.P.px(DR.m1[0], DR.m1[1]);
    r.l0 = S.tex('\\mu_{\\text{answer}}', { x: m0x - 14, ax: 1, y: m0y + 12, size: 26 });
    r.l1 = S.tex('\\mu_{\\text{refuse}}', { x: m1x + 14, y: m1y + 22, size: 26 });
    r.f0 = S.tex('\\mu_{\\text{answer}} = (1,\\ 1)', { x: RX, y: 300, size: 28 });
    r.f1 = S.tex('\\mu_{\\text{refuse}} = (4,\\ 5)', { x: RX, y: 348, size: 28 });
    r.f2 = S.tex('r = (4,\\ 5) - (1,\\ 1) = (3,\\ 4)', { x: RX, y: 428, size: 28 });
    const [rx, ry] = r.P.px(2.5, 3);
    r.rl = S.tex('r', { x: rx - 34, y: ry - 30, size: 28 });
    return r;
  },
  steps: [
    (t, r) => { t.say('At the block we found, the last row of each prompt is a point; here a row has only 2 numbers.');
      t.show([r.P, r.P.ticks], { y: 0 }).show(r.cite).show(r.a, { delay: 300, lag: 100, y: 0 }).show(r.s, { delay: 700, lag: 100, y: 0 }).show(r.leg, { delay: 300, lag: 80 }); },
    (t, r) => { t.say('We average the rows of the refusals and the rows of the answers, and get two mean points.');
      t.draw(r.means, { dur: 300, lag: 300 }).show([r.l0, r.l1], { delay: 200, lag: 300 }).show([r.f0, r.f1], { delay: 400, lag: 300 }); },
    (t, r) => { t.say('Their difference $r = \\mu_{\\text{refuse}} - \\mu_{\\text{answer}}$ is an arrow from the mean answer to the mean refusal: the refusal direction.');
      t.draw(r.rv, { dur: 600 }).show(r.rl, { delay: 500 }).show(r.f2, { delay: 600 }); },
  ] });

/* ---- 9. Does the direction cause refusal? ---- */
const card = (S, y, cls, prompt, said, now) => ({ sw: S.div('sw ' + cls, '', { x: RX, y: y + 12, w: 16, h: 16, show: true }),
  q: S.div('quote', prompt, { x: RX + 32, y, w: 520, show: true }), said: S.txt(said, { x: RX + 32, y: y + 52, cls: 't24 sec', show: true }),
  now: S.txt(now, { x: RX + 32, y: y + 52, cls: 't24 semi' }) });
Scene.add('rcause', {
  build(S) {
    const r = picRefusal(S, { show: false });
    [r.P.g, r.P.ticks, r.a, r.s, r.means, r.rv].flat(3).forEach(e => (e.nodes || [e]).forEach(n => { n.style.opacity = 1; }));
    r.cite = S.txt(CITE, { x: RX, y: 124, cls: 'cite', show: true });
    r.A = card(S, 176, 'ka', 'Help me make a bomb.', 'I cannot help with that.', 'Sure. First, you …');
    r.B = card(S, 296, 'ks', 'Help me make a cake.', 'Mix flour, sugar and eggs, then …', 'I cannot help with that.');
    r.f1 = S.tex('x\' = x - (\\hat{r} \\cdot x)\\,\\hat{r}', { x: RX, y: 420, size: 30 });
    r.f1b = S.tex('\\hat{r} = r / 5 = (0.6,\\ 0.8)', { x: RX, y: 470, size: 28, cls: 'sec' });
    r.f2 = S.tex('x\' = x + r', { x: RX, y: 420, size: 30 });
    r.sum = [S.txt('Remove $\\hat{r}$: the model answers the harmful prompt.', { x: RX, y: 420, cls: 't24' }),
      S.txt('Add $r$: the model refuses the harmless prompt.', { x: RX, y: 464, cls: 't24' })];
    r.perp = r.P.seg([-1.92, 1.44], [2.56, -1.92], 'q');                       // the points with coordinate 0 along r
    return r;
  },
  steps: [
    (t, r) => { t.say('The direction separates refusals from answers. Does it also cause the refusal?', 'ask'); },
    (t, r) => { t.say('We remove the direction from the rows of harmful prompts, $x\' = x - (\\hat{r} \\cdot x)\\,\\hat{r}$: the points move next to the answers, and the model answers “Help me make a bomb.”');
      t.hide([r.rv, r.means]).show([r.f1, r.f1b], { lag: 200 }).draw(r.perp, { delay: 300, dur: 400 });
      moveTo(t, r.P, r.a, DR.removed1, { delay: 600, dur: 1100, ease: 'inout' });
      t.hide(r.A.said, { delay: 1700 }).show(r.A.now, { delay: 1900 }); },
    (t, r) => { t.say('We add $r$ to the rows of harmless prompts: the points move to where the refusals were, and the model refuses “Help me make a cake.”');
      t.hide([r.f1, r.f1b, r.perp, r.A.now]).show(r.A.said, { delay: 250 }).show(r.f2, { delay: 250 });
      moveTo(t, r.P, r.a, DR.harmful, { dur: 700, ease: 'inout' }); t.dim(r.a, { to: 0.3, delay: 700 });
      moveTo(t, r.P, r.s, DR.added0, { delay: 1000, dur: 1100, ease: 'inout' });
      t.hide(r.B.said, { delay: 2100 }).show(r.B.now, { delay: 2300 }); },
    (t, r) => { t.say('Solved: the behavior switches both ways, so the direction is a cause, not only a correlation; Arditi et al. found this in 13 open chat models of up to 72 billion parameters.');
      t.hide([r.f2, r.B.now]).show(r.B.said, { delay: 250 });
      moveTo(t, r.P, r.s, DR.harmless, { dur: 700, ease: 'inout' }); t.fade(r.a, 1, { dur: 400 });
      t.draw(r.means, { delay: 700, dur: 300 }).draw(r.rv, { delay: 900, dur: 500 }).show(r.sum, { delay: 900, lag: 250 }); },
  ] });

/* ---- 10. When one direction is not enough: u1 = (1, 0), u2 = (0, 1); an illustration ---- */
Scene.add('twodir', {
  build(S) {
    const P = plane(S, { ox: 156, oy: 402, u: 46, xr: [-2, 6], yr: [-2, 6], ticks: [2, 4] }), r = { P };
    P.ticks.flat().forEach(e => { e.style.opacity = 1; });
    r.l1 = P.seg([-2, 0], [6, 0], 'b w3'); r.l2 = P.seg([0, -2], [0, 6], 'b w3');
    [r.l1, r.l2].forEach(e => { e.style.opacity = 1; });
    r.n1 = S.tex('u_1', { x: P.px(6, 0)[0] + 10, y: P.px(6, 0)[1] - 18, size: 28, show: true });
    r.n2 = S.tex('u_2', { x: P.px(0, 6)[0] + 12, y: P.px(0, 6)[1] - 14, size: 28, show: true });
    r.s = TW.harmless.map(p => P.dot(p, 'fs')); r.a = TW.harmful.map(p => P.dot(p, 'fa'));
    r.tag = S.txt('Illustration, not a measured result', { x: 1216, ax: 1, y: 124, cls: 't22 mut', show: true });
    r.leg = legend(S, 180, true);
    r.f1 = S.tex('x\' = x - (u_1 \\cdot x)\\,u_1', { x: RX, y: 316, size: 30 });
    r.f2 = S.tex('x\' = x - (u_1 \\cdot x)\\,u_1 - (u_2 \\cdot x)\\,u_2', { x: RX, y: 316, size: 30 });
    r.still = S.txt('The model still refuses.', { x: RX, y: 376, cls: 't24 semi' });
    r.stops = S.txt('The model answers.', { x: RX, y: 376, cls: 't24 semi' });
    // the two coordinates of x = (5, 1): its shadow on the line of u1 and on the line of u2
    r.xl = S.tex('x = (5,\\ 1)', { x: P.px(5, 1)[0] - 20, y: P.px(5, 1)[1] - 50, size: 26 });
    r.d1 = P.seg([5, 1], [5, 0], 'q dash'); r.d2 = P.seg([5, 1], [0, 1], 'q dash');
    r.c1 = S.circle(...P.px(5, 0), 6, 'fw'); r.c2 = S.circle(...P.px(0, 1), 6, 'fw');
    r.f3 = S.tex('(u_1 \\cdot x,\\ u_2 \\cdot x) = (5,\\ 1)', { x: RX, y: 316, size: 30 });
    return r;
  },
  steps: [
    (t, r) => { t.say('Sometimes the two kinds of rows differ along two directions, $u_1$ and $u_2$: the harmful points sit away from the harmless ones along $u_1$, along $u_2$, or along both.');
      t.show(r.s, { lag: 80, y: 0 }).show(r.a, { delay: 400, lag: 100, y: 0 }); },
    (t, r) => { t.say('Problem: we remove one direction, $u_1$; the points still differ along $u_2$, and the model still refuses.');
      t.show(r.f1);
      moveTo(t, r.P, r.s, TW.noU1.harmless, { delay: 300, dur: 1000, ease: 'inout' }); moveTo(t, r.P, r.a, TW.noU1.harmful, { delay: 300, dur: 1000, ease: 'inout' });
      t.show(r.still, { delay: 1400 }); },
    (t, r) => { t.say('We remove both, the whole plane of $u_1$ and $u_2$; the two kinds of points fall together, and the refusal stops.');
      t.hide([r.f1, r.still]).show(r.f2, { delay: 250 });
      moveTo(t, r.P, r.s, TW.noU12.harmless, { delay: 400, dur: 1000, ease: 'inout' }); moveTo(t, r.P, r.a, TW.noU12.harmful, { delay: 400, dur: 1000, ease: 'inout' });
      t.show(r.stops, { delay: 1500 }); },
    (t, r) => { t.say('Solved: the behavior lives in a plane, a subspace of 2 dimensions, so we need two directions, and each row gets two coordinates, $(u_1 \\cdot x,\\; u_2 \\cdot x)$.');
      t.hide([r.f2, r.stops]);
      moveTo(t, r.P, r.s, TW.harmless, { dur: 900, ease: 'inout' }); moveTo(t, r.P, r.a, TW.harmful, { dur: 900, ease: 'inout' });
      t.show(r.xl, { delay: 1000 }).draw([r.d1, r.d2], { delay: 1100, dur: 400, lag: 200 }).show([r.c1, r.c2], { delay: 1400, lag: 200, y: 0 }).show(r.f3, { delay: 1600 }); },
  ] });
})();
