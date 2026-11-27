/* Part 6, other designs: the questions left open in Parts 2 to 4, each answered on the picture of the stream with
   the paper that tried it, and the mixture of experts. This part can be left out when time is short.
   Every paper is given with its authors, year, venue and the first author's affiliation (checked 2026-11-23). */
(() => {
'use strict';
const { D, G3, EX, F, int, ex, lane, plus } = C6;
const M = D.moe, RT = D.router;

/* ---- 1. The questions we left open ---- */
Scene.add('open', {
  build(S) {
    const sy = 222, wy = 356, r = { parts: [], frames: [], labs: [], by: [] };
    const seg = (x1, x2, o) => S.line(x1, sy, x2, sy, 'b w4', { show: true, ...o });
    r.main = [seg(100, 172), seg(342, 366), seg(536, 606), seg(654, 724), seg(894, 918)];
    r.end = S.arrow(1088, sy, 1184, sy, 'b w4', { head: 16, show: true });
    r.gap = S.txt('…', { x: 630, ax: 0.5, y: sy - 4, ay: 0.5, cls: 't34 cb', show: true });
    const part = (x, name) => {
      const o = { by: seg(x, x + 170), tap: S.circle(x, sy, 7, 'fb', { show: true }), read: S.route([[x, sy], [x, wy], [x + 23, wy]], 'k', { head: true, show: true }),
        box: S.box(name, { x: x + 25, y: wy - 28, w: 120, h: 56, size: 22, show: true }), write: S.route([[x + 147, wy], [x + 170, wy], [x + 170, sy + 19]], 'k', { head: true, show: true }) };
      o.plus = plus(S, x + 170, sy, true);
      o.all = [o.tap, o.read, o.box, o.write, o.plus];
      return o;
    };
    [[150, '1'], [702, String(G3.L)]].forEach(([x, name]) => {
      r.frames.push(S.box('', { x, y: 274, w: 408, h: 144, cls: 'open dash', show: true }));
      r.labs.push(S.txt(`Block ${name}`, { x, y: 426, cls: 't22 sec', show: true }));
      r.parts.push(part(x + 22, 'Attention'), part(x + 216, 'MLP'));
    });
    r.again = S.txt('Block 1, used again', { x: 702, y: 426, cls: 't22' });
    // DenseFormer: earlier versions of the stream reach the later blocks directly
    r.arcs = [S.route([[124, sy - 8], [124, 168], [574, 168], [574, sy - 12]], 'b', { head: 10 }),
      S.route([[112, sy - 8], [112, 140], [1136, 140], [1136, sy - 12]], 'b', { head: 10 }),
      S.route([[588, sy - 8], [588, 168], [1122, 168], [1122, sy - 12]], 'b', { head: 10 })];
    const cite = (...lines) => S.div('cite', lines.join('<br>'), { x: 64, y: 472 });
    r.c = [cite('Pagliardini, Mohtashami, Fleuret and Jaggi, 2024, NeurIPS (EPFL)'),
      cite('Dehghani, Gouws, Vinyals, Uszkoreit and Kaiser, 2019, ICLR (University of Amsterdam, at Google Brain)'),
      cite('Dong, Cordonnier and Loukas, 2021, ICML (Google)'),
      cite('Gu and Dao, 2024, COLM (Carnegie Mellon University)', 'Jelassi, Brandfonbrener, Kakade and Malach, 2024, ICML (Harvard University)'),
      cite('Narang et al., 2021, EMNLP (Google Research)')];
    r.wires = r.parts.map(p => [p.read.nodes, p.write.nodes]);
    r.attn = [r.parts[0], r.parts[2]]; r.mlp = [r.parts[1], r.parts[3]];
    return r;
  },
  steps: [
    (t, r) => { t.say('On the way we left open what happens with other connections between the blocks, with one block used again and again, with no additions, and with a part replaced.'); },
    (t, r) => { t.say('DenseFormer gives every block a learned weighted average of all the earlier versions of the stream, and reaches the perplexity of a much deeper model.');
      t.draw(r.arcs, { dur: 700, lag: 250 }).show(r.c[0], { delay: 500 }); },
    (t, r) => { t.say('The Universal Transformer applies one block again and again, so that all its layers share one set of weights.');
      t.hide([r.arcs, r.c[0]]).hide(r.labs[1], { delay: 200 }).show(r.again, { delay: 400 }).cls(r.frames, 'on', true, { delay: 400 }).show(r.c[1], { delay: 500 }); },
    (t, r) => { t.say('Without the additions and the MLPs, a deep stack of attention layers makes the rows more and more alike: the matrix converges to rank 1.');
      t.hide([r.again, r.c[1]]).cls(r.frames, 'on', false).show(r.labs[1], { delay: 250 });
      t.hide([r.attn.map(p => p.by), r.parts.map(p => p.plus), r.mlp.map(p => [p.tap, p.read, p.box, p.write])], { delay: 300 });
      t.cls(r.attn.map(p => [p.read.nodes, p.write.nodes]), 'b', true, { delay: 600 }).cls(r.attn.map(p => [p.read.nodes, p.write.nodes]), 'w4', true, { delay: 600 });
      t.show(r.c[2], { delay: 700 }); },
    (t, r) => { t.say('Mamba puts a state space model in place of attention and the MLP; it matches transformers twice its size, but copies from the context less well.');
      t.hide(r.c[2]).cls(r.attn.map(p => [p.read.nodes, p.write.nodes]), 'b', false).cls(r.attn.map(p => [p.read.nodes, p.write.nodes]), 'w4', false);
      t.show(r.attn.map(p => [p.by, p.plus]), { delay: 250, y: 0 });
      r.attn.forEach(p => t.html(p.box.firstChild, 'Mamba', { delay: 500 }).cls(p.box, 'on', true, { delay: 500 }));
      t.show(r.c[3], { delay: 700 }); },
    (t, r) => { t.say('Most proposed changes do not carry over: tried in one shared setting, most of them did not improve the results.');
      t.hide(r.c[3]);
      r.attn.forEach(p => t.html(p.box.firstChild, 'Attention', { delay: 250 }).cls(p.box, 'on', false, { delay: 250 }));
      t.show(r.mlp.map(p => p.all), { delay: 250, y: 0 }).show(r.c[4], { delay: 600 }); },
  ] });

/* ---- 2. Mixture of experts ---- */
Scene.add('moe', {
  build(S) {
    const r = { ex: [], sc: [], fan: [] }, cy = 302, EY = i => 163 + i * 40, ex0 = 470, ew = 140, a = RT.top[0], b = RT.top[1];
    r.row = lane(S, 64, cy, { show: true });
    r.one = S.box('MLP', { x: ex0, y: cy - 32, w: ew, h: 64, show: true });
    r.direct = [S.arrow(181, cy, ex0 - 6, cy, '', { show: true }), S.arrow(ex0 + ew + 6, cy, 824, cy, '', { show: true })];
    r.out = lane(S, 830, cy, { show: true });
    for (let i = 0; i < M.mixtral.E; i++) {
      r.ex.push(S.box(`MLP ${i + 1}`, { x: ex0, y: EY(i) - 17, w: ew, h: 34, size: 22 }));
      r.sc.push(S.txt(F.f1(RT.scores[i]), { x: 452, ax: 1, y: EY(i), ay: 0.5, cls: 't22 num' }));
      r.fan.push(S.line(346, cy, 396, EY(i), 'q'));
    }
    r.router = S.box('router', { x: 236, y: cy - 32, w: 110, h: 64 });
    r.toRouter = S.arrow(181, cy, 230, cy, '');
    r.sum = plus(S, 770, cy, false);
    r.lines = [S.arrow(ex0 + ew + 4, EY(a), 756, cy - 8, 'k'), S.arrow(ex0 + ew + 4, EY(b), 756, cy + 8, 'k')];
    r.wl = [S.txt(F.f2(RT.w[0]), { x: 672, y: EY(a) - 12, cls: 't22 num' }), S.txt(F.f2(RT.w[1]), { x: 672, y: EY(b) - 14, cls: 't22 num' })];
    r.toOut = S.arrow(790, cy, 824, cy, '');
    const X = 972, lines = (y, head, rows) => [S.txt(head, { x: X, y, cls: 't24 semi' })].concat(rows.map((s, i) => S.txt(s, { x: X, y: y + 34 + i * 28, cls: 't22' })));
    r.mix = lines(140, 'Mixtral 8x7B', [`${M.mixtral.E} experts, ${M.mixtral.k} per token`, `${M.mixtral.total} billion weights`, `${M.mixtral.used} billion per token`]);
    r.dsk = lines(290, 'DeepSeek-V3', [`${M.deepseek.E} experts, ${M.deepseek.k} per token`, `and ${M.deepseek.shared} shared expert`, `${M.deepseek.total} billion weights`, `${M.deepseek.used} billion per token`]);
    r.cite = S.div('cite', ['Switch Transformer: Fedus, Zoph and Shazeer, 2022, JMLR (Google)', 'Mixtral: Jiang et al., 2024, arXiv preprint (Mistral AI)',
      'DeepSeek-V3: DeepSeek-AI, 2024, technical report on arXiv'].join('<br>'), { x: 64, y: 474 });
    return r;
  },
  steps: [
    (t, r) => { t.say('In the block we have seen, every row passes through one MLP.'); },
    (t, r) => { t.say(`A mixture of experts has several MLPs in its place, the experts; Mixtral has ${M.mixtral.E}.`);
      t.hide([r.one, r.direct, r.out]).show(r.ex, { delay: 250, lag: 70, y: 0 }); },
    (t, r) => { t.say('A router, one small linear layer, gives every expert a score for this row.');
      t.draw(r.toRouter, { dur: 250 }).show(r.router, { delay: 200 }).draw(r.fan, { delay: 500, lag: 50, dur: 300 }).show(r.sc, { delay: 700, lag: 50, y: 0 }); },
    (t, r) => { t.say(`Only the ${M.mixtral.k} experts with the highest scores run; their outputs are added with weights from a softmax of the two scores, ${F.f2(RT.w[0])} and ${F.f2(RT.w[1])}.`);
      const on = RT.top, off = r.ex.filter((_, i) => !on.includes(i));
      t.cls(on.map(i => r.ex[i]), 'on').cls(on.map(i => r.sc[i]), 'semi').cls(off, 'quiet', true, { delay: 200 }).dim([r.fan.filter((_, i) => !on.includes(i)), r.sc.filter((_, i) => !on.includes(i))], { to: 0.35, delay: 200 });
      t.draw(r.lines, { delay: 600, dur: 400, lag: 150 }).show(r.wl, { delay: 900, lag: 150, y: 0 }).show(r.sum, { delay: 1100, y: 0, dur: 200 }).draw(r.toOut, { delay: 1300, dur: 200 }).show(r.out, { delay: 1450, y: 0 }); },
    (t, r) => { t.say('Each token therefore uses only a small part of the weights, while attention, LayerNorm and the stream are unchanged.');
      t.show(r.mix, { lag: 100 }).show(r.dsk, { delay: 500, lag: 100 }).show(r.cite, { delay: 1000 }); },
  ] });
})();
