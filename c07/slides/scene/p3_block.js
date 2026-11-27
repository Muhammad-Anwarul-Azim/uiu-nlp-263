/* Part 3, one block: the wiring, the residual stream, why the outputs are added, and one other wiring. */
(() => {
'use strict';
const { D, G3, F, int, ex, picStack, blockRect, BK, plus, picBlock, zoomIn } = C6;

/* ---- 1. Inside a block ---- */
Scene.add('block', {
  build(S) {
    const P = S.group(), C = S.group(), p = picStack(P, {}), b = picBlock(C, { show: false });
    C.root.style.opacity = 0;
    C.showAll(b.X, b.Y, b.stream);
    return { P, C, p, b };
  },
  steps: [
    (t, r) => { zoomIn(t, r.P, r.p.blocks[0], blockRect(0), r.C, 'A block receives the matrix $X$ and passes on a matrix $Y$ of the same shape.'); },
    (t, { b }) => { t.say('$X$ goes two ways: one copy continues unchanged, and the other passes through a LayerNorm and attention.');
      const a = b.a;
      t.show(a.tap, { y: 0, dur: 200 }).draw(a.down, { delay: 150, dur: 600 }).show(a.ln, { delay: 700 }).draw(a.mid, { delay: 1000, dur: 300 }).show(a.part, { delay: 1250 }); },
    (t, { b }) => { t.say('The output of attention is added to the unchanged copy, and the sum is called $H$.');
      t.draw(b.a.up, { dur: 700 }).show(b.a.plus, { delay: 650, y: 0, dur: 250 }).show(b.H, { delay: 900 }).show(b.eq1, { delay: 1100 }); },
    (t, { b }) => { t.say('The same is done with $H$: a LayerNorm, the MLP and an addition, which gives $Y$, the $X$ of the next block.');
      const m = b.m;
      t.show(m.tap, { y: 0, dur: 200 }).draw(m.down, { delay: 150, dur: 500 }).show(m.ln, { delay: 600 }).draw(m.mid, { delay: 850, dur: 300 }).show(m.part, { delay: 1050 });
      t.draw(m.up, { delay: 1350, dur: 600 }).show(m.plus, { delay: 1900, y: 0, dur: 250 }).show(b.eq2, { delay: 2100 }); },
  ] });

/* ---- 2. The residual stream ---- */
Scene.add('stream', {
  build(S) {
    const sy = 210, wy = 344, r = { parts: [], frames: [], labs: [] };
    r.line = [S.line(100, sy, 606, sy, 'b w4', { show: true }), S.arrow(654, sy, 1184, sy, 'b w4', { head: 16, show: true })];
    r.gap = S.txt('…', { x: 630, ax: 0.5, y: sy - 4, ay: 0.5, cls: 't34 cb', show: true });
    const part = (x, name) => {
      const o = { tap: S.circle(x, sy, 7, 'fb'), read: S.route([[x, sy], [x, wy], [x + 23, wy]], 'k', { head: true }),
        box: S.box(name, { x: x + 25, y: wy - 28, w: 120, h: 56, size: 22 }), write: S.route([[x + 147, wy], [x + 170, wy], [x + 170, sy + 19]], 'k', { head: true }) };
      o.plus = plus(S, x + 170, sy, false);
      o.all = [o.tap, o.read, o.box, o.write, o.plus];
      return o;
    };
    [[150, '1'], [702, String(G3.L)]].forEach(([x, name]) => {
      r.frames.push(S.box('', { x, y: 262, w: 408, h: 144, cls: 'open dash', show: true }));
      r.labs.push(S.txt(`Block ${name}`, { x, y: 414, cls: 't22 sec', show: true }));
      r.parts.push(part(x + 22, 'Attention'), part(x + 216, 'MLP'));
    });
    const vy = sy - 42;
    r.v0 = S.tex('X_0', { x: 124, ax: 0.5, y: vy, ay: 0.5, size: 28, show: true });
    r.v = [['H_1', 354], ['X_1', 574], [`X_{${G3.L - 1}}`, 684], [`H_{${G3.L}}`, 906], [`X_{${G3.L}}`, 1136]].map(([s, x]) => S.tex(s, { x, ax: 0.5, y: vy, ay: 0.5, size: 28 }));
    r.sum = S.txt(`$X_k \\;=\\; X_0 \\;+\\;$ the updates of blocks 1 to $k$`, { x: 640, ax: 0.5, y: 462, cls: 't28' });
    return r;
  },
  steps: [
    (t, r) => { t.say('The straight path that carries the matrix through all the blocks is called the residual stream.'); },
    (t, r) => { t.say('Every part reads from the stream and adds its output to the stream.');
      r.parts.forEach((p, i) => { const d0 = i * 500;
        t.show(p.tap, { delay: d0, y: 0, dur: 200 }).draw(p.read, { delay: d0 + 100, dur: 350 }).show(p.box, { delay: d0 + 350 }).draw(p.write, { delay: d0 + 550, dur: 400 }).show(p.plus, { delay: d0 + 900, y: 0, dur: 200 }); }); },
    (t, r) => { t.say(`The stream has a new version after every addition: 1 + 2 × ${G3.L} = ${G3.versions} versions in GPT-3.`);
      t.show(r.v, { lag: 220, y: 0 }); },
    (t, r) => { t.say('Every version is $X_0$ plus all the updates so far, so a later block can read what an earlier block wrote.');
      const w = r.parts[0], m = r.parts[3];
      t.cls(w.box, 'on').cls(w.write.nodes, 'b').cls(w.write.nodes, 'w4');
      t.cls(m.box, 'on', true, { delay: 700 }).cls(m.read.nodes, 'b', true, { delay: 700 }).cls(m.read.nodes, 'w4', true, { delay: 700 });
      t.show(r.sum, { delay: 1000 }); },
  ] });

/* ---- 3. Why add? ---- */
Scene.add('whyadd', {
  build(S) {
    const r = {}, ya = 232, yb = 472, cw = 60, ch = 52, cells = (x, y, vals, o) => S.cells({ x, y: y - ch / 2, vals, cw, ch, ...o });
    r.ha = S.tex('Y = X + f(X)', { x: 64, y: 132, size: 28 });
    r.xa = cells(64, ya, [3, 0]);
    r.sa = S.arrow(195, ya, 880, ya, 'b w4', { head: 16 });
    r.tap = S.circle(270, ya, 7, 'fb');
    r.down = S.route([[270, ya], [270, ya + 100], [377, ya + 100]], 'k', { head: true });
    r.fa = S.box('a part', { x: 380, y: ya + 72, w: 130, h: 56 });
    r.ua = S.arrow(513, ya + 100, 586, ya + 100, 'k');
    r.upd = cells(590, ya + 100, [0, 5]);
    r.up = S.route([[721, ya + 100], [810, ya + 100], [810, ya + 19]], 'k', { head: true });
    r.plus = plus(S, 810, ya, false);
    r.ya = cells(896, ya, [3, 5]);
    r.hb = S.tex('Y = f(X)', { x: 64, y: yb - 100, size: 28 });
    r.xb = cells(64, yb, [3, 0]);
    r.b1 = S.arrow(195, yb, 374, yb, 'k');
    r.fb = S.box('a part', { x: 380, y: yb - 28, w: 130, h: 56 });
    r.b2 = S.arrow(513, yb, 586, yb, 'k');
    r.yb = cells(590, yb, [0, 5]);
    return r;
  },
  steps: [
    (t, r) => { t.say('A part computes an update, and the update is added to the row: the 3 of the old row can still be read.');
      t.show(r.ha).show(r.xa, { delay: 200, y: 0 }).draw(r.sa, { delay: 400, dur: 700 }).show(r.tap, { delay: 600, y: 0, dur: 200 });
      t.draw(r.down, { delay: 800, dur: 400 }).show(r.fa, { delay: 1100 }).draw(r.ua, { delay: 1400, dur: 200 }).show(r.upd, { delay: 1550, y: 0 });
      t.draw(r.up, { delay: 1900, dur: 400 }).show(r.plus, { delay: 2250, y: 0, dur: 200 }).show(r.ya, { delay: 2450, y: 0 }).cls(r.ya.cells[0], 'pin', true, { delay: 2900 }).cls(r.xa.cells[0], 'pin', true, { delay: 2900 }); },
    (t, r) => { t.say('Problem: without the addition, the output of the part replaces the row, and the 3 is lost unless the part copies it.');
      t.show(r.hb).show(r.xb, { delay: 200, y: 0 }).draw(r.b1, { delay: 400, dur: 300 }).show(r.fb, { delay: 650 }).draw(r.b2, { delay: 950, dur: 200 }).show(r.yb, { delay: 1100, y: 0 }).cls(r.xb.cells[0], 'pin', true, { delay: 1400 }); },
  ] });

/* ---- 4. Another wiring ---- */
Scene.add('wiring', {
  build(S) {
    const b = picBlock(S, {}), { by, bw } = BK;
    b.alt = S.arrow(BK.at + bw + 3, by, BK.ln2 - 3, by, 'k');
    b.eqAlt = S.tex('Y = X + \\text{MLP}(\\text{LayerNorm}(\\text{Attention}(\\text{LayerNorm}(X))))', { x: 640, ax: 0.5, y: 452, size: 26 });
    return { b };
  },
  steps: [
    (t, { b }) => { t.say('The block has two additions, one after attention and one after the MLP.');
      t.pulse([b.a.plus, b.m.plus], { delay: 400, lag: 500 }); },
    (t, { b }) => { t.say('Suppose there were one addition only, around both parts.');
      t.hide([b.a.up, b.a.plus, b.H, b.m.tap, b.m.down, b.eq1, b.eq2]).draw(b.alt, { delay: 300, dur: 500 }).show(b.eqAlt, { delay: 700 }); },
    (t, { b }) => { t.say('Problem: the MLP then receives only what attention gathered, and never the token’s own row.');
      t.cls([b.alt.nodes, b.m.mid.nodes], 'bad').cls([b.alt.nodes, b.m.mid.nodes], 'w3'); },
    (t, { b }) => { t.say('Solved: with two additions the MLP reads $H$, which holds the token’s own row and what attention added to it.');
      t.cls([b.alt.nodes, b.m.mid.nodes], 'bad', false).cls([b.alt.nodes, b.m.mid.nodes], 'w3', false).hide([b.alt, b.eqAlt]);
      t.show([b.a.up, b.a.plus, b.H, b.m.tap, b.m.down, b.eq1, b.eq2], { delay: 250, y: 0 }).cls(b.m.down.nodes, 'b', true, { delay: 600 }).cls(b.m.down.nodes, 'w3', true, { delay: 600 }); },
  ] });
})();
