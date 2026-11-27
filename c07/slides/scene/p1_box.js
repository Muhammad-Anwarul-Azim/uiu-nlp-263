/* Part 1, the box: what goes into a transformer and what comes out, before the box is opened.
   One picture for the four scenes: n tokens on n rows, the box, n distributions. A distribution is drawn as in
   class 2: a strip of length 1 cut into segments, one for each token of the vocabulary. */
(() => {
'use strict';
const { G3, EX, F, int, ex, L0, picBox } = C6;
const Y = L0.rows, H2 = L0.stripH / 2;

/* ---- 1. What is a transformer? ---- */
Scene.add('box', {
  build(S) {
    const r = picBox(S, { show: false, labels: false });
    const cx = L0.chipX + L0.chipW / 2, y0 = Y[2] + L0.chipH / 2;
    r.more = [0, 1, 2].map(i => S.circle(cx, y0 + 16 + i * 11, 2.5, 'fq'));
    r.limit = S.txt(`at most ${int(G3.ctx)} tokens in GPT-3`, { x: L0.chipX, y: y0 + 50, cls: 't22 sec' });
    r.brk = S.bracket(L0.stripX, Y[2] + H2 + 18, L0.stripEnd, Y[2] + H2 + 18, 'q');
    r.vocab = S.txt(`${int(G3.V)} probabilities that add up to 1`, { x: L0.stripX + L0.stripW / 2, ax: 0.5, y: Y[2] + H2 + 26, cls: 't22 sec' });
    return r;
  },
  steps: [
    (t, r) => { t.say('Like the n-gram model and Bengio’s model, a transformer gives probabilities for the next token.');
      t.show(r.box, { dur: 600, delay: 150 }); },
    (t, r) => { t.say('Its input is a text of $n$ tokens; in this example each word is one token, so $n = 3$.');
      t.show(r.idx, { lag: 140 }).show(r.chips, { lag: 140 }).draw(r.ain, { delay: 450, lag: 80, dur: 400 }); },
    (t, r) => { t.say('$n$ may be small or large, but never above a limit, the context window.');
      t.show(r.more, { lag: 80, y: 0 }).show(r.limit, { delay: 250 }); },
    (t, r) => { t.say('Its output is $n$ probability distributions, one for each row.');
      t.draw(r.aout, { lag: 80, dur: 400 }).show(r.strips, { delay: 300, lag: 140 }); },
    (t, r) => { t.say('Each distribution gives a probability to every token of the vocabulary.');
      t.dim([r.strips[0], r.strips[1]], { to: 0.35 }).draw(r.brk, { dur: 500 }).show(r.vocab, { delay: 300 }); },
  ] });

/* ---- 2. What does each row predict? ---- */
Scene.add('rows', {
  build(S) {
    const r = picBox(S, { labels: false });
    r.cond = ['P(\\,\\cdot \\mid x_1)', 'P(\\,\\cdot \\mid x_1 x_2)', 'P(\\,\\cdot \\mid x_1 x_2 x_3)'].map((s, i) => S.tex(s, { x: L0.stripEnd + 20, y: Y[i], ay: 0.5, size: 25 }));
    r.q = S.chip('?', { x: L0.chipX, y: Y[3] - L0.chipH / 2, w: L0.chipW, cls: 'lg blank' });
    r.qi = S.txt('4', { x: L0.idx, y: Y[3], ay: 0.5, cls: 't24 sec num' });
    r.loop = S.route([[L0.stripEnd - 70, Y[2] + H2 + 3], [L0.stripEnd - 70, Y[3]], [L0.chipX + L0.chipW + 10, Y[3]]], 'b w3', { head: 13 });
    return r;
  },
  steps: [
    (t, r) => { t.say(`Row 2 has read ${ex('Bangladesh beat')}, and it gives a probability to every possible third token.`);
      t.cls([r.chips[0], r.chips[1]], 'lit').cls(r.chips[2], 'quiet');
      t.dim([r.strips[0], r.strips[2], r.aout[0], r.aout[2], r.ain[2]], { to: 0.3 }).fade(r.strips[1].labs, 1, { delay: 300, lag: 90 }); },
    (t, r) => { t.say(`Row 2 predicts the third token, ${ex('India')}, and row 1 the second, ${ex('beat')}: row $i$ predicts token $i + 1$.`);
      t.cls([r.chips[0], r.chips[1]], 'lit', false).cls(r.chips[2], 'quiet', false);
      t.fade([r.strips[0], r.strips[2], r.aout[0], r.aout[2], r.ain[2]], 1).fade(r.strips[0].labs, 1, { delay: 200, lag: 90 });
      const a = r.strips[1].seg('India'), b = r.strips[0].seg('beat');
      t.fly(r.chips[2], a.el, { delay: 500, cross: false, dur: 900 }).cls(a.el, 'on', true, { delay: 1300 });
      t.fly(r.chips[1], b.el, { delay: 1500, cross: false, dur: 900 }).cls(b.el, 'on', true, { delay: 2300 }); },
    (t, r) => { t.say('Row $i$ sees only the tokens $x_1$ to $x_i$, so it cannot copy its answer from the tokens after it.');
      t.show(r.cond, { lag: 500, y: 0 });
      [0, 1, 2].forEach(i => { t.cls(r.chips.slice(0, i + 1), 'lit', true, { delay: i * 500 }); if (i < 2) t.cls(r.chips.slice(0, i + 1), 'lit', false, { delay: i * 500 + 480 }); }); },
    (t, r) => { t.say('Only the last row predicts a token that is not in the input.');
      t.cls(r.chips.slice(0, 3), 'lit', false);
      t.dim([r.strips[0], r.strips[1], r.cond[0], r.cond[1], r.aout[0], r.aout[1]], { to: 0.3 }).fade(r.strips[2].labs, 1, { lag: 90 });
      t.draw(r.loop, { delay: 400, dur: 800 }).show([r.q, r.qi], { delay: 1000 }); },
  ] });

/* ---- 3. How is it trained? ---- */
Scene.add('train', {
  build(S) {
    const r = picBox(S, { show: false });
    const toks = EX.tokens.concat([EX.next]), tw = [190, 104, 122, 84], ty = Y[3] - L0.chipH / 2;
    let x = L0.chipX;
    r.ty = ty;                                                    // the text stands in the middle first, then makes room
    r.text = toks.map((w, i) => { const c = S.chip(w, { x, y: Y[1] - L0.chipH / 2, w: tw[i], cls: 'lg' }); x += tw[i] + 10; return c; });
    r.tseg = EX.targets.map((w, i) => r.strips[i].seg(w));
    r.p = r.tseg.map((s, i) => S.txt(F.g(EX.p[i]), { x: s.mid, ax: 0.5, y: Y[i] + H2 + 2, cls: 't22 num' }));
    const lx = 1160;
    r.lhead = S.tex('-\\log p', { x: lx, ax: 1, y: 134, ay: 0.5, size: 26 });
    r.l = EX.losses.map((v, i) => S.num(v, F.f2, { x: lx, ax: 1, y: Y[i], ay: 0.5, cls: 't26' }));
    r.rule = S.line(lx - 76, Y[2] + 44, lx + 4, Y[2] + 44, 'rule');
    r.mean = S.num(EX.loss, F.f2, { x: lx, ax: 1, y: Y[2] + 72, ay: 0.5, cls: 't26' });
    r.meanLab = S.txt('mean', { x: lx - 84, ax: 1, y: Y[2] + 72, ay: 0.5, cls: 't22 sec' });
    r.formula = S.tex('L = -\\frac{1}{n}\\sum_{i=1}^{n} \\log P(x_{i+1} \\mid x_1 \\dots x_i)', { x: L0.chipX, y: Y[3] - 44, size: 28, display: true });
    return r;
  },
  steps: [
    (t, r) => { t.say('For training, a piece of $n + 1$ tokens is cut from a text; here $n + 1 = 4$.');
      t.show(r.text, { lag: 120 }); },
    (t, r) => { t.say('The first $n$ tokens are the input, and one forward pass gives $n$ distributions.');
      r.text.forEach(c => t.geom(c, { y: r.ty }, { dur: 600 }));
      [0, 1, 2].forEach(i => t.fly(r.text[i], r.chips[i], { delay: 700 + i * 180, dur: 800 }));
      t.cls(r.text.slice(0, 3), 'quiet', true, { delay: 1000 });
      t.show(r.idx, { delay: 1400, lag: 60 }).show(r.box, { delay: 1600 }).draw(r.ain, { delay: 1700, lag: 60, dur: 350 });
      t.draw(r.aout, { delay: 2100, lag: 60, dur: 350 }).show(r.strips, { delay: 2300, lag: 120 }); },
    (t, r) => { t.say('The last $n$ tokens are the targets; suppose the rows give them these probabilities.');
      t.cls(r.text.slice(1, 3), 'quiet', false);
      [0, 1, 2].forEach(i => { t.fly(r.text[i + 1], r.tseg[i].el, { delay: i * 450, cross: false, dur: 800 }); t.cls(r.tseg[i].el, 'on', true, { delay: i * 450 + 700 }); t.show(r.p[i], { delay: i * 450 + 800, y: 0 }); }); },
    (t, r) => { t.say('The loss is the mean of the $n$ cross-entropy terms.');
      t.hide(r.text);
      t.show(r.lhead, { delay: 200 }).show(r.l, { delay: 350, lag: 200 }).draw(r.rule, { delay: 1100, dur: 300 }).show([r.meanLab, r.mean], { delay: 1300 });
      t.show(r.formula, { delay: 1500 }); },
    (t, r) => { t.say('One forward pass gives $n$ predictions to learn from, where Bengio’s model gave one.');
      t.cls(r.l, 'hl', true).pulse(r.l, { lag: 120 }); },
  ] });

/* ---- 4. How does it write? ---- */
Scene.add('write', {
  build(S) {
    const r = picBox(S, { n: 4, shown: 3 });
    const mark = (i, u) => { const y = Y[i] + H2 + 1, x0 = L0.stripX, x = x0 + u * L0.stripW;
      const g = S.svgEl('g', {}); g.style.opacity = 0;
      S.svgEl('path', { d: 'M0 2L8 16H-8Z', class: 'fk' }, g);
      g._tf = { x: x0, y, s: 1 }; g.style.transform = `translate(${x0}px, ${y}px)`;
      const lab = S.txt(F.f2(u), { x, ax: 0.5, y: y + 17, cls: 't22 num' });
      return { g, lab, x, y }; };
    r.m1 = mark(2, EX.u); r.m2 = mark(3, EX.u2);
    r.by = r.strips[2].seg(EX.next); r.five = r.strips[3].seg(EX.next2);
    return r;
  },
  steps: [
    (t, r) => { t.say('To write, only the last row is used: it alone predicts a token that is not yet known.');
      t.dim([r.strips[0], r.strips[1], r.aout[0], r.aout[1]], { to: 0.3 }); },
    (t, r) => { t.say('A token is sampled from the last distribution: a random number between 0 and 1 falls in one of its segments.');
      t.fade(r.m1.g, 1, { dur: 200 }).tf(r.m1.g, { x: r.m1.x }, { dur: 900, ease: 'inout' }).show(r.m1.lab, { delay: 900, y: 0 }).cls(r.by.el, 'on', true, { delay: 1000 }); },
    (t, r) => { t.say('The sampled token is added to the input, and the model runs again with $n = 4$.');
      t.fly(r.by.el, r.chips[3], { dur: 1000 }).show(r.idx[3], { delay: 800 });
      t.hide([r.m1.g, r.m1.lab], { delay: 200 }).dim([r.strips[2], r.aout[2]], { to: 0.3, delay: 900 });
      t.geom(r.box, { h: 4 * L0.pitch }, { delay: 900, dur: 600 }).draw(r.ain[3], { delay: 1300, dur: 350 }).draw(r.aout[3], { delay: 1600, dur: 350 }).show(r.strips[3], { delay: 1800 }); },
    (t, r) => { t.say('Each forward pass writes one token.');
      t.fade(r.m2.g, 1, { dur: 200 }).tf(r.m2.g, { x: r.m2.x }, { dur: 700, ease: 'inout' }).show(r.m2.lab, { delay: 700, y: 0 }).cls(r.five.el, 'on', true, { delay: 800 }); },
  ] });
})();
