/* ------------------------------------------------------------------
   Board engine of the deck "Mechanistic interpretability" (c-interp, T-121). Copied on 2026-12-15 from
   c11-generating-text/slides/board/kit/20-engine.js and changed in one place: a caption is written in the marks of
   the storyboard, so **word** becomes an example word (<span class="ex">) and [term]{.key} a key term
   (<span class="key">), and the maths of a caption keeps its TeX in data-tex, so that interp_check.py can read the
   caption back letter for letter. The scenes take their captions from MI.caps (scenes/04-captions.js, written by
   ../captions.py from parts/pN-storyboard.md); see SB() in scenes/05-shared.js.
   History of the class 11 engine: c11-generate (2026-12-09): a scene's context knows its slide and its caption
   (c.sec, c.cap); 2026-12-10: a caption that the next build repeats stays in place (boardCaption).
   The engine began as c05/slides/board/kit/20-engine.js and differs from it in four places:
     1. the board is drawn 1:1 in slide pixels (1280 x 656: the slide without its footer band);
     2. still mode: with ?still in the address, or in headless Chrome (as under theme/cdp.py),
        every build is shown at its end at once, so that screenshots and the layout check see
        finished builds; ?motion turns it off;
     3. print: with ?print-pdf every board is drawn at its last build (kit/90-boot.js);
     4. Deck.cells() reads back what the boards show.

   A slide with data-scene="id" holds one board (an SVG), one caption line and one reveal.js
   fragment per build after the first. A scene is a list of steps. A step may be cut into phases
   (step.cut: times in seconds from the start of the step's motion); each phase is one build with
   its own caption (step.cap is then an array). A step { ask: 'Question?' } is a question build:
   the question stands alone, large, in the middle of the slide; the title, the board and the
   caption come back with the next build. Forward plays one build. Back rebuilds the scene and
   shows the end of the earlier build at once. Keys: P pauses or resumes the motion, R replays the
   current build.
------------------------------------------------------------------ */
const SW = 1280, SH = 656;
const PRINT = /print-pdf/.test(location.search);
const STILL = !/[?&]motion\b/.test(location.search) && (/[?&]still\b/.test(location.search) || navigator.webdriver === true || /HeadlessChrome/.test(navigator.userAgent));
let stage = null;   // d3 selection of the board being drawn
const Deck = { scenes: [], byId: {}, boards: [], cur: null, errors: [] };
const scene = (def) => { Deck.byId[def.id] = def; Deck.scenes.push(def); };
/* d3 selection, wrapper object, DOM node or array -> array of DOM nodes */
const N = (s) => (!s ? [] : Array.isArray(s) ? s.flatMap(N) : typeof s.nodes === 'function' ? s.nodes() : s.g ? N(s.g) : [s]);

class Ctx {
  constructor(def, svg) {
    this.def = def; this.instant = false; this.s = {};
    this.root = svg.append('g').attr('class', 'scene');
    this.sec = svg.node().parentNode; this.cap = this.sec ? this.sec.querySelector('.b7-cap') : null;   // the slide and its caption
    this._exit = []; this._step = [];
  }
  onExit(fn) { this._exit.push(fn); return fn; }
  onStep(fn) { this._step.push(fn); return fn; }
  tl(vars) { return gsap.timeline(vars); }
  /* drive fn(t) with t going 0 -> 1 */
  tween(dur, fn, vars = {}) {
    const o = { t: 0 };
    return gsap.to(o, Object.assign({ t: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => fn(o.t) }, vars));
  }
}

/* the builds of a scene: one for each phase of each step */
function boardBuilds(def) {
  if (!def._builds) {
    def._builds = [];
    def.steps.forEach((st, j) => {
      const cut = st.cut || [];
      for (let k = 0; k <= cut.length; k++) {
        def._builds.push({ j, k, t0: k ? cut[k - 1] : 0, t1: k < cut.length ? cut[k] : Infinity,
          cap: Array.isArray(st.cap) ? st.cap[k] : st.cap, ask: st.ask || null });
      }
    });
  }
  return def._builds;
}

/* finish every animation that runs on gsap's root timeline */
function boardFlushRoot() {
  for (let i = 0; i < 60; i++) {
    const root = gsap.exportRoot({}, true), n = root.getChildren(false, true, true).length;
    if (n) root.progress(1);
    root.kill();
    if (!n) break;
  }
}
/* stop the motion of a board at the end of its current build */
function boardSettle(B) {
  boardPause(false);
  if (B && B.drv) { const d = B.drv; B.drv = null; d.progress(1); d.kill(); }
  boardFlushRoot();
}
/* run step j and collect everything it animates into one paused timeline G, detached from the root */
function boardRunStep(B, j) {
  boardFlushRoot();
  const c = B.c, st = B.def.steps[j];
  c._step.splice(0).forEach((f) => f());
  try { if (st.run) st.run(c); } catch (e) { console.error('[board] ' + B.def.id + ' step ' + j, e); Deck.errors.push(B.def.id + '#' + j + ': ' + e.message); }
  const G = gsap.exportRoot({ paused: true }, true);
  if (G.parent) G.parent.remove(G);
  G.base = G.time();   // exportRoot keeps gsap's clock: the step starts at G.base, not at 0
  return G;
}
/* move G at once to t seconds into the step (Infinity: its end); callbacks on the way run */
function boardSeek(G, t) {
  G.time(Math.min(G.base + t, G.duration()), false);
  boardFlushRoot();
}
function boardFresh(B) {
  boardSettle(B);
  if (B.G) { B.G.kill(); B.G = null; }
  if (B.c) { B.c._step.splice(0).forEach((f) => f()); B.c._exit.splice(0).forEach((f) => f()); }
  B.svg.selectAll('g.scene').remove();
  stage = B.svg;
  B.c = new Ctx(B.def, B.svg);
  if (B.def.init) {
    B.c.instant = true;
    try { B.def.init(B.c); } catch (e) { console.error('[board] init ' + B.def.id, e); Deck.errors.push(B.def.id + ' init: ' + e.message); }
    boardFlushRoot();
    B.c.instant = false;
  }
  B.b = -1;
}
/* the board as it stands at the end of build b, with no motion */
function boardShow(B, b) {
  const L = boardBuilds(B.def), t = L[b];
  boardFresh(B);
  B.c.instant = true;
  for (let j = 0; j < t.j; j++) { const G = boardRunStep(B, j); boardSeek(G, Infinity); G.kill(); }
  const G = boardRunStep(B, t.j);
  boardSeek(G, t.t1);
  B.c.instant = false;
  if (t.t1 === Infinity) G.kill(); else B.G = G;   // a step cut into phases waits at its cut for the next build
  B.b = b;
  boardAsk(B, t.ask, true);
  boardCaption(B, t.ask ? '' : t.cap, true);
}
/* play build b; the board stands at the end of build b - 1. entering: the slide has just appeared */
function boardPlay(B, b, entering) {
  const L = boardBuilds(B.def), t = L[b], after = B.asking && !t.ask;   // the answer to a question card
  boardSettle(B);
  if (t.k === 0) {
    if (B.G) { boardSeek(B.G, Infinity); B.G.kill(); B.G = null; }
    B.G = boardRunStep(B, t.j);
  }
  if (!B.G) { boardShow(B, b); return; }
  const G = B.G, end = Math.min(G.base + t.t1, G.duration());
  if (G.time() < G.base + t.t0) boardSeek(G, t.t0);
  /* after a question card the board first fades back in, then moves */
  B.drv = gsap.to(G, { time: end, duration: Math.max(0, end - G.time()), ease: 'none', delay: after ? 0.4 : 0 });
  B.b = b;
  boardAsk(B, t.ask, !!entering);
  boardCaption(B, t.ask ? '' : t.cap, !!entering || after);
}
/* the question card: on, with its text, or off */
function boardAsk(B, q, instant) {
  const on = !!q;
  if (on) B.ask.innerHTML = '<div class="b7-q">' + boardCapHTML(q) + '</div>';   // one block, so that a word in bold stays in its line
  if (instant) {
    B.sec.classList.add('b7-instant');
    B.sec.classList.toggle('b7-asking', on);
    void B.sec.offsetWidth;   // apply without the fade, then allow fades again
    B.sec.classList.remove('b7-instant');
  } else B.sec.classList.toggle('b7-asking', on);
  B.asking = on;
}
/* R: the current build again, from its start */
function boardReplay(B) {
  const b = B.b;
  if (b == null || b < 0) return;
  if (b === 0) boardFresh(B); else boardShow(B, b - 1);
  boardPlay(B, b);
}

/* ---------- captions: inline $math$ rendered once and cached; "Problem:" red, "Solved:" green ---------- */
const boardCapCache = new Map();
function boardCapHTML(src) {
  if (!boardCapCache.has(src)) {
    /* a word with a hyphen (UTF-8, GPT-2, byte-pair) is never broken at the end of a line; the maths is left alone */
    const nb = (t) => t.split(/(\$[^$]+\$)/).map((p) => (p.startsWith('$') ? p : p.replace(/([A-Za-z0-9]+(?:-[A-Za-z0-9]+)+)/g, '<span class="nb">$1</span>'))).join('');
    let h = nb(src).replace(/\*\*([^*]+)\*\*/g, '<span class="ex">$1</span>').replace(/\[([^\]]+)\]\{\.key\}/g, '<span class="key">$1</span>');
    h = h.replace(/\$([^$]+)\$/g, (_, t) => {
      try { const m = MathJax.tex2svg(t, { display: false }); m.setAttribute('data-tex', t); return m.outerHTML; } catch (e) { return t; }
    });
    h = h.replace(/^Problem:/, '<b class="b7-problem">Problem:</b>').replace(/^Solved:/, '<b class="b7-solved">Solved:</b>');
    boardCapCache.set(src, h);
  }
  return boardCapCache.get(src);
}
function boardCaption(B, src, instant) {
  const el = B.cap, s = src || '', html = boardCapHTML(s);
  const put = () => {
    el.innerHTML = html; el.classList.remove('swap');
    el.classList.toggle('b7-bad', s.startsWith('Problem:')); el.classList.toggle('b7-good', s.startsWith('Solved:'));
  };
  clearTimeout(B.capTimer);
  /* two builds that follow each other may share one caption (a click that was split): it then stays, without a blink */
  if (instant || B.capSrc === s) { B.capSrc = s; put(); return; }
  B.capSrc = s;
  el.classList.add('swap');
  B.capTimer = setTimeout(put, 160);
}

/* ---------- P: pause and resume ---------- */
function boardPause(on) {
  const p = on === undefined ? !gsap.globalTimeline.paused() : on;
  gsap.globalTimeline.paused(p);
  document.documentElement.classList.toggle('b7-paused', p);
}

/* ---------- reveal.js ---------- */
/* before Reveal.initialize: give every board slide its svg, its caption and one fragment per later build */
function boardMount() {
  document.querySelectorAll('.reveal .slides section[data-scene]').forEach((sec) => {
    const def = Deck.byId[sec.dataset.scene];
    if (!def) { console.error('[board] no scene ' + sec.dataset.scene); Deck.errors.push('no scene ' + sec.dataset.scene); return; }
    const svg = d3.select(sec).append('svg').attr('class', 'b7-stage').attr('viewBox', `0 0 ${SW} ${SH}`)
      .attr('preserveAspectRatio', 'xMidYMid meet').attr('role', 'img').attr('aria-label', 'Animated board; the line under it describes each step.');
    const cap = document.createElement('p'); cap.className = 'b7-cap'; sec.appendChild(cap);
    const pz = document.createElement('span'); pz.className = 'b7-pz'; pz.textContent = 'paused'; sec.appendChild(pz);
    const ask = document.createElement('div'); ask.className = 'b7-ask'; sec.appendChild(ask);
    const n = boardBuilds(def).length;
    for (let i = 0; i < n - 1; i++) {
      const f = document.createElement('span'); f.className = 'fragment b7-f'; f.dataset.fragmentIndex = i; sec.appendChild(f);
    }
    const B = { sec, def, svg, cap, ask, b: -1, c: null, G: null, drv: null, asking: false };
    sec._board = B; Deck.boards.push(B);
  });
}
/* bring the board of the current slide to the build that reveal.js shows */
function boardSync() {
  const sec = Reveal.getCurrentSlide(), B = sec && sec._board;
  if (Deck.cur && Deck.cur !== B) { boardSettle(Deck.cur); Deck.cur = null; }
  if (!B) return;
  const f = Reveal.getIndices().f, b = f == null || f < 0 ? 0 : f + 1;
  if (STILL) {
    if (Deck.cur !== B || b !== B.b) { Deck.cur = B; stage = B.svg; boardShow(B, b); }
    return;
  }
  if (Deck.cur !== B) {
    Deck.cur = B; stage = B.svg;
    if (b === 0) { boardFresh(B); boardPlay(B, 0, true); } else boardShow(B, b);
    return;
  }
  if (b === B.b) return;
  if (b === B.b + 1) boardPlay(B, b); else boardShow(B, b);
}
let boardQueued = false;
function boardQueue() {
  if (boardQueued) return;
  boardQueued = true;
  Promise.resolve().then(() => { boardQueued = false; boardSync(); });
}
/* run every build of every board at once and report errors (for testing) */
Deck.selfTest = function () {
  Deck.errors = [];
  Deck.boards.forEach((B) => { stage = B.svg; boardBuilds(B.def).forEach((_, b) => boardShow(B, b)); });
  Deck.cur = null; boardSync();
  return Deck.errors.slice();
};
/* what the board of the current slide shows: every number cell of every grid ([data-grid]) and every claim
   ([data-claim]) that is visible, for c07_check.py */
Deck.cells = function () {
  const sec = Reveal.getCurrentSlide(), out = { scene: sec && sec.dataset.scene || null, grids: {}, claims: {} };
  if (!sec) return out;
  const seen = (el) => { for (let e = el; e && e !== sec; e = e.parentNode) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false; } return true; };
  sec.querySelectorAll('[data-grid]').forEach((g) => {
    if (!seen(g)) return;
    const rows = [];
    g.querySelectorAll('[data-cell]').forEach((c) => {
      if (!seen(c)) return;
      const [i, j] = c.getAttribute('data-cell').split(',').map(Number);
      (rows[i] = rows[i] || [])[j] = c.textContent;
    });
    out.grids[g.getAttribute('data-grid')] = rows;
  });
  sec.querySelectorAll('[data-claim]').forEach((g) => { if (seen(g)) out.claims[g.getAttribute('data-claim')] = g.getAttribute('data-says'); });
  return out;
};
/* ------------------------------------------------------------------
   Drawing primitives of the deck "Mechanistic interpretability" (c-interp), copied on 2026-12-15 from
   c11-generating-text/slides/board/kit/30-prims.js. Changed in one place: claim() and T() read MI.says and MI.tex
   (any data file may add to them) in place of HD, the data of class 11. Equations, text, grids of cells, arrows and
   bars. Everything is SVG built with D3 and animated with GSAP timelines, in slide pixels.
   Started from c05/slides/board/kit/30-prims.js; the look is IBM Carbon (kit/board.css): IBM Plex
   Sans for words, IBM Plex Mono for tokens and numbers, MathJax for the maths, square corners and
   thin lines. No primitive measures the page, so a board can be drawn while its slide is hidden
   (print). Nothing a student reads is under 22 px: tex() and stext() refuse smaller sizes.
------------------------------------------------------------------ */
gsap.config({ nullTargetWarn: false });
const MINUS = '−';
const MINPX = 22;
/* a number as the slides print it: whole numbers without decimals, everything else with two */
const fmtv = (v) => (typeof v !== 'number' ? String(v) : (Number.isInteger(v) ? String(v) : v.toFixed(2)).replace('-', MINUS));
const show = (s, dur = 0.5, vars = {}) => gsap.to(N(s), Object.assign({ opacity: 1, duration: dur, ease: 'power2.out' }, vars));
const hide = (s, dur = 0.35, vars = {}) => gsap.to(N(s), Object.assign({ opacity: 0, duration: dur, ease: 'power2.in' }, vars));
const fade = (s, o, dur = 0.4, vars = {}) => gsap.to(N(s), Object.assign({ opacity: o, duration: dur, ease: 'power2.inOut' }, vars));
const place = (s, x, y) => gsap.set(N(s), { x, y });
const move = (s, x, y, dur = 0.8, vars = {}) => gsap.to(N(s), Object.assign({ x, y, duration: dur, ease: 'power2.inOut' }, vars));
/* enter from 8 px below, as the theme's "up" build */
function rise(s, dur = 0.45, vars = {}) {
  const each = vars.stagger || 0, rest = Object.assign({}, vars); delete rest.stagger;
  const tl = gsap.timeline(rest);
  N(s).forEach((n, i) => {
    const y0 = +gsap.getProperty(n, 'y') || 0;
    tl.fromTo(n, { opacity: 0, y: y0 + 8 }, { opacity: 1, y: y0, duration: dur, ease: 'power2.out', immediateRender: false }, i * each);
  });
  return tl;
}
const setK = (s, k) => N(s).forEach((n) => {
  [...n.classList].forEach((cl) => { if (cl.startsWith('k-')) n.classList.remove(cl); });
  n.classList.add('k-' + k);
});
const indicate = (s, vars = {}) => gsap.fromTo(N(s), { scale: 1 }, Object.assign({ scale: 1.16, duration: 0.22, yoyo: true, repeat: 1, transformOrigin: '50% 50%', ease: 'power1.inOut' }, vars));
const grp = (parent, cls = '', o) => { const g = parent.append('g').attr('class', cls); if (o != null) g.style('opacity', o); return g; };
const tooSmall = (size, what) => { if (size < MINPX) { console.error('[board] type under ' + MINPX + ' px: ' + what); Deck.errors.push('small type: ' + what); } };

/* ---------- equations (MathJax -> SVG paths, placed in slide pixels; size is the em in px) ---------- */
function tex(parent, src, o = {}) {
  const size = o.size || 32, anchor = o.anchor || 'middle', va = o.va || 'base';
  tooSmall(size, src);
  if (/[_^]/.test(src)) tooSmall(size * 0.707, 'the subscripts of ' + src);   // a subscript is 0.707 of the size
  const svg = MathJax.tex2svg(src, { display: true }).querySelector('svg');
  const vb = svg.getAttribute('viewBox').split(/[\s,]+/).map(Number);
  const sc = size / 1000, w = vb[2] * sc, h = vb[3] * sc, asc = -vb[1] * sc;
  const g = parent.append('g').attr('class', 'tex' + (o.k ? ' k-' + o.k : ''))
    .attr('data-min', (/[_^]/.test(src) ? size * 0.707 : size).toFixed(1)).attr('data-src', src.slice(0, 48));
  const ax = anchor === 'middle' ? -w / 2 : anchor === 'end' ? -w : 0;
  const ay = va === 'middle' ? asc - h / 2 : va === 'top' ? asc : 0;
  const inner = g.append('g').attr('transform', `translate(${ax - vb[0] * sc},${ay}) scale(${sc})`);
  const body = svg.querySelector('g');
  if (body) inner.node().appendChild(body);
  gsap.set(g.node(), { x: o.x || 0, y: o.y || 0 });
  if (o.o != null) g.style('opacity', o.o);
  g.w = w; g.h = h; g.asc = asc; g.px = o.x || 0; g.py = o.y || 0;
  return g;
}
/* pieces of one line of maths on one baseline, left to right; every piece is its own group.
   parts: TeX strings or { t, k, gap }. o: x, y, size, gap, k, o, anchor ('start' | 'middle' | 'end') */
function texRow(parent, parts, o = {}) {
  const size = o.size || 32, gap = o.gap == null ? size * 0.28 : o.gap, out = [];
  let x = 0;
  parts.forEach((p) => {
    const src = typeof p === 'string' ? p : p.t, k = (typeof p === 'object' && p.k) || o.k;
    const g = tex(parent, src, { size, anchor: 'start', k, o: o.o });
    g.lx = x; x += g.w + (typeof p === 'object' && p.gap != null ? p.gap : gap); out.push(g);
  });
  const w = out.length ? out[out.length - 1].lx + out[out.length - 1].w : 0;
  const x0 = (o.x || 0) - (o.anchor === 'middle' ? w / 2 : o.anchor === 'end' ? w : 0);
  out.forEach((g) => { g.px = x0 + g.lx; g.py = o.y || 0; g.cx = g.px + g.w / 2; place(g, g.px, g.py); });
  out.w = w; out.x0 = x0;
  return out;
}
/* chalk-style reveal: trace each glyph outline, then fill it */
function write(s, dur = 0.8, vars = {}) {
  const tl = gsap.timeline(vars);
  N(s).forEach((g) => {
    const glyphs = [...g.querySelectorAll('path, rect')];
    tl.set(g, { opacity: 1 }, 0);
    const n = glyphs.length || 1, each = Math.min(0.5, dur * 0.65), lag = Math.max(0, dur - each) / n;
    glyphs.forEach((p, i) => {
      let len = 0;
      try { len = p.getTotalLength ? p.getTotalLength() : 0; } catch (e) { len = 0; }
      if (!len || !isFinite(len)) { tl.fromTo(p, { opacity: 0 }, { opacity: 1, duration: each }, i * lag); return; }
      tl.fromTo(p, { strokeDasharray: len, strokeDashoffset: len, strokeWidth: 22, fillOpacity: 0 },
        { strokeDashoffset: 0, duration: each * 0.7, ease: 'power1.inOut' }, i * lag);
      tl.to(p, { fillOpacity: 1, strokeWidth: TEXW, duration: each * 0.45, ease: 'power1.out' }, i * lag + each * 0.55);
    });
  });
  return tl;
}
const TEXW = 5;   // outline kept on equation glyphs (thousandths of an em) so they stay legible on a projector
/* stroke reveal for outlines (paths, rects, lines) */
function draw(s, dur = 0.7, vars = {}) {
  const tl = gsap.timeline(vars);
  N(s).forEach((p) => {
    let len = 0;
    try { len = p.getTotalLength(); } catch (e) { len = 0; }
    tl.set(p, { opacity: 1 }, 0);
    if (len) tl.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: dur, ease: 'power2.inOut' }, 0);
  });
  return tl;
}

/* ---------- words and loose numbers: SVG text in IBM Plex Sans; o.mono for tokens and numbers ---------- */
function stext(parent, str, x, y, o = {}) {
  const size = o.size || 24;
  tooSmall(size, str);
  const t = parent.append('text').attr('xml:space', 'preserve').attr('x', x).attr('y', y).attr('text-anchor', o.anchor || 'middle')
    .style('font-size', size + 'px').text(str);
  if (o.mono) t.classed('mono', true);
  if (o.bn) t.classed('bn', true);
  if (o.k) t.classed('k-' + o.k, true);
  if (o.weight) t.style('font-weight', o.weight);
  if (o.mid !== false) t.attr('dy', '0.35em');
  if (o.o != null) t.style('opacity', o.o);
  return t;
}
/* a loose number or word centred on (x, y) in its own group, so that move() and scale work on it */
function num(parent, v, x, y, o = {}) {
  const g = grp(parent, o.k ? 'k-' + o.k : '', o.o);
  g.txt = stext(g, fmtv(v), 0, 0, Object.assign({ size: 26, mono: true }, o, { k: null, o: null }));
  gsap.set(g.node(), { x, y });
  g.px = x; g.py = y; g.v = v;
  return g;
}

/* ---------- a grid of cells: a matrix whose rows can be tokens ----------
   gridM(parent, values, o) -> m
     values     rows x cols array of numbers or strings ('' leaves a cell blank)
     o.x, o.y   top-left corner of the first cell;  o.cw, o.ch cell size (64, 46);  o.gap space between rows (0)
     o.size     type size of the numbers (26);  o.k colour role ('fg');  o.fmt number format (fmtv)
     o.rowLabels  words on the left of the rows (tokens, in mono);  o.labelSize (26), o.labelPad (18), o.labelK ('fg')
     o.name     TeX source of the name, written over the top-left corner;  o.nameSize (34), o.nameK
     o.key      name under which Deck.cells() reports the grid (data-grid)
     o.o        opacity of the whole grid;  o.hidden: true starts every cell at opacity 0
   m.g, m.x, m.y, m.w, m.h, m.cw, m.ch, m.R, m.C
   m.rows[i] = { g, cells: [{ g, rect, text, v }], label }     m.cell(i, j)
   m.rowY(i), m.colX(j): local top and left;   m.cx(j), m.cy(i): centre of a cell in board coordinates
   m.set(i, j, v), m.setAll(vals);   m.to(i, j, v, dur, vars): the number runs to v
   m.hi(i, j, k), m.hiRow(i, k), m.hiCol(j, k): tint cells in the colour role k (false: back to plain) */
function gridM(parent, values, o = {}) {
  const R = values.length, C = R ? values[0].length : 0;
  const cw = o.cw || 64, ch = o.ch || 46, gap = o.gap || 0, size = o.size || 26, f = o.fmt || fmtv, k = o.k || 'fg';
  tooSmall(size, 'grid ' + (o.key || ''));
  const g = parent.append('g').attr('class', 'mat k-' + k);
  if (o.key) g.attr('data-grid', o.key);
  const m = { g, x: o.x || 0, y: o.y || 0, cw, ch, R, C, w: C * cw, h: R * ch + (R - 1) * gap, rows: [], k };
  m.rowY = (i) => i * (ch + gap); m.colX = (j) => j * cw;
  m.cx = (j) => (+gsap.getProperty(g.node(), 'x') || 0) + m.colX(j) + cw / 2;
  m.cy = (i) => (+gsap.getProperty(g.node(), 'y') || 0) + m.rowY(i) + ch / 2;
  for (let i = 0; i < R; i++) {
    const rg = g.append('g').attr('class', 'row').attr('transform', `translate(0,${m.rowY(i)})`), row = { g: rg, cells: [], label: null };
    for (let j = 0; j < C; j++) {
      const cg = rg.append('g').attr('class', 'cellg').attr('transform', `translate(${m.colX(j)},0)`);
      const rect = cg.append('rect').attr('class', 'cell').attr('width', cw).attr('height', ch);
      const text = cg.append('text').attr('class', 'mono').attr('data-cell', i + ',' + j).attr('x', cw / 2).attr('y', ch / 2).attr('dy', '0.35em')
        .attr('text-anchor', 'middle').style('font-size', size + 'px').text(f(values[i][j]));
      if (o.hidden) cg.style('opacity', 0);
      row.cells.push({ g: cg, rect, text, v: values[i][j] });
    }
    m.rows.push(row);
  }
  if (o.rowLabels) {
    const ls = o.labelSize || 26;
    o.rowLabels.forEach((s, i) => {
      if (s == null || i >= R) return;
      m.rows[i].label = stext(g, s, -(o.labelPad == null ? 18 : o.labelPad), m.rowY(i) + ch / 2, { anchor: 'end', size: ls, mono: true, k: o.labelK || 'fg' });
      if (o.hidden) m.rows[i].label.style('opacity', 0);
    });
  }
  if (o.name) {
    m.name = tex(g, o.name, { x: o.nameAt ? o.nameAt[0] : 0, y: o.nameAt ? o.nameAt[1] : -16, size: o.nameSize || 34, anchor: o.nameAnchor || 'start', k: o.nameK });
    if (o.hidden) m.name.style('opacity', 0);
  }
  gsap.set(g.node(), { x: m.x, y: m.y });
  if (o.o != null) g.style('opacity', o.o);
  m.cell = (i, j) => m.rows[i].cells[j];
  m.cellsOf = (list) => list.map(([i, j]) => m.cell(i, j).g);
  m.all = () => m.rows.flatMap((r) => r.cells.map((c) => c.g));
  m.rowCells = (i) => m.rows[i].cells.map((c) => c.g);
  m.colCells = (j) => m.rows.map((r) => r.cells[j].g);
  m.set = (i, j, v) => { const c = m.cell(i, j); c.v = v; c.text.text(f(v)); return m; };
  m.setAll = (vals) => { vals.forEach((r, i) => r.forEach((v, j) => m.set(i, j, v))); return m; };
  m.to = (i, j, v, dur = 0.6, vars = {}) => {
    const c = m.cell(i, j), st = { t: 0 }, a = typeof c.v === 'number' ? c.v : 0;
    return gsap.to(st, Object.assign({ t: 1, duration: dur, ease: 'power2.inOut', onUpdate: () => {
      if (st.t >= 1 || typeof v !== 'number') { if (st.t >= 0.5) m.set(i, j, v); return; }
      c.text.text((a + (v - a) * st.t).toFixed(2).replace('-', MINUS));
    }, onComplete: () => m.set(i, j, v) }, vars));
  };
  m.key = (key) => { g.attr('data-grid', key); return m; };
  const tint = (c, kk) => { c.g.classed('hot', !!kk); setK(c.g, kk || m.k); };
  m.hi = (i, j, kk) => { tint(m.cell(i, j), kk); return m; };
  m.hiRow = (i, kk) => { m.rows[i].cells.forEach((c) => tint(c, kk)); return m; };
  m.hiCol = (j, kk) => { m.rows.forEach((r) => tint(r.cells[j], kk)); return m; };
  return m;
}
/* a frame around cells (i0..i1, j0..j1) of a grid, in the grid's own group */
function frame(m, i0, j0, i1, j1, o = {}) {
  const p = o.pad == null ? 3 : o.pad;
  const r = m.g.append('rect').attr('class', 'ol k-' + (o.k || 'blue')).attr('x', m.colX(j0) - p).attr('y', m.rowY(i0) - p)
    .attr('width', m.colX(j1) + m.cw - m.colX(j0) + 2 * p).attr('height', m.rowY(i1) + m.ch - m.rowY(i0) + 2 * p);
  if (o.dash) r.style('stroke-dasharray', o.dash);
  if (o.o != null) r.style('opacity', o.o);
  return r;
}

/* ---------- arrows ---------- */
class Arrow {
  constructor(parent, o = {}) {
    this.g = parent.append('g').attr('class', 'arrow k-' + (o.k || 'dim'));
    this.ln = this.g.append('path').attr('class', 'ln').style('stroke-width', o.width || 2.5);
    if (o.dash) this.ln.style('stroke-dasharray', o.dash);
    this.hd = this.g.append('path').attr('class', 'hd');
    this.head = o.head || 13; this.p = [0, 0, 0, 0]; this.bend = o.bend || 0;
    if (o.o != null) this.g.style('opacity', o.o);
    if (o.p) this.set(...o.p);
  }
  set(x1, y1, x2, y2) {
    this.p = [x1, y1, x2, y2];
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    if (L < 0.5) { this.ln.attr('d', ''); this.hd.attr('d', ''); return this; }
    const h = Math.min(this.head, L * 0.55), wv = h * 0.42;
    if (this.bend) {   // a curved arrow: the control point sits bend px to the left of the direction of travel
      const mx = (x1 + x2) / 2 + (dy / L) * this.bend, my = (y1 + y2) / 2 - (dx / L) * this.bend;
      const tx = x2 - mx, ty = y2 - my, tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl, bx = x2 - ux * h, by = y2 - uy * h;
      this.ln.attr('d', `M${x1},${y1}Q${mx},${my} ${bx},${by}`);
      this.hd.attr('d', `M${x2},${y2}L${bx - uy * wv},${by + ux * wv}L${bx + uy * wv},${by - ux * wv}Z`);
      return this;
    }
    const ux = dx / L, uy = dy / L, bx = x2 - ux * h, by = y2 - uy * h;
    this.ln.attr('d', `M${x1},${y1}L${bx},${by}`);
    this.hd.attr('d', `M${x2},${y2}L${bx - uy * wv},${by + ux * wv}L${bx + uy * wv},${by - ux * wv}Z`);
    return this;
  }
  to(c, p, dur = 0.8, vars = {}) {
    let a = null;
    return c.tween(dur, (t) => { a = a || this.p.slice(); this.set(...a.map((v, i) => v + (p[i] - v) * t)); }, vars);
  }
  grow(c, dur = 0.5, vars = {}) {
    const [x1, y1, x2, y2] = this.p;
    this.set(x1, y1, x1, y1); this.g.style('opacity', 1);
    return c.tween(dur, (t) => this.set(x1, y1, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t), Object.assign({ ease: 'power2.out' }, vars));
  }
}
const arrow = (parent, x1, y1, x2, y2, o = {}) => new Arrow(parent, Object.assign({ p: [x1, y1, x2, y2] }, o));

/* ---------- a weight as a bar: track, bar and the number at its end ---------- */
function wbar(parent, x, y, o = {}) {
  const W = o.w || 200, h = o.h || 28, g = grp(parent, 'k-' + (o.k || 'blue'), o.o);
  gsap.set(g.node(), { x, y });
  if (o.track !== false) g.append('rect').attr('class', 'track').attr('x', 0).attr('y', -h / 2).attr('width', W).attr('height', h);
  const bar = g.append('rect').attr('class', 'bar').attr('x', 0).attr('y', -h / 2).attr('height', h).attr('width', 0);
  const lab = stext(g, '', 0, 0, { anchor: 'start', size: o.size || 26, mono: true, k: 'fg' });
  if (o.cell) lab.attr('data-cell', o.cell);
  const api = { g, W, v: 0, px: x, py: y };
  api.set = (v) => { api.v = v; bar.attr('width', Math.max(0, v * W)); lab.attr('x', Math.max(0, v * W) + 12).text(fmtv(Math.round(v * 100) / 100)); return api; };
  api.to = (c, v, dur = 0.7, vars = {}) => { let a = null; return c.tween(dur, (t) => { a = a == null ? api.v : a; api.set(a + (v - a) * t); }, Object.assign({ onComplete: () => api.set(v) }, vars)); };
  api.set(o.v || 0);
  return api;
}

/* ---------- a claim: what a group says in plain words, for the read-back check ----------
   claim(s, id): id is a key of MI.says (a data file adds its sentences there, e.g. MI.says['gpt2.meter']) */
function claim(s, id) {
  const says = ((window.MI || {}).says || {})[id];
  if (says == null) { console.error('[board] no claim ' + id); Deck.errors.push('no claim ' + id); }
  N(s).forEach((n) => { n.setAttribute('data-claim', id); n.setAttribute('data-says', says); });
  return s;
}
/* the TeX of a claim, from a data file (MI.tex) */
const T = (id) => { const t = ((window.MI || {}).tex || {})[id]; if (t == null) { console.error('[board] no tex ' + id); Deck.errors.push('no tex ' + id); return '?'; } return t; };
/* generated by build_data.py */
window.BPE = {"text": "the singer is singing a long song", "states": [[["t", "h", "e"], ["s", "i", "n", "g", "e", "r"], ["i", "s"], ["s", "i", "n", "g", "i", "n", "g"], ["a"], ["l", "o", "n", "g"], ["s", "o", "n", "g"]], [["t", "h", "e"], ["s", "i", "ng", "e", "r"], ["i", "s"], ["s", "i", "ng", "i", "ng"], ["a"], ["l", "o", "ng"], ["s", "o", "ng"]], [["t", "h", "e"], ["s", "ing", "e", "r"], ["i", "s"], ["s", "ing", "ing"], ["a"], ["l", "o", "ng"], ["s", "o", "ng"]], [["t", "h", "e"], ["sing", "e", "r"], ["i", "s"], ["sing", "ing"], ["a"], ["l", "o", "ng"], ["s", "o", "ng"]], [["t", "h", "e"], ["sing", "e", "r"], ["i", "s"], ["sing", "ing"], ["a"], ["l", "ong"], ["s", "ong"]]], "letters": ["t", "h", "e", "s", "i", "n", "g", "r", "a", "l", "o"], "rules": [["n", "g"], ["i", "ng"], ["s", "ing"], ["o", "ng"]], "max": [5, 3, 2, 2], "tied": [[["n", "g"]], [["i", "ng"]], [["s", "ing"], ["o", "ng"]], [["o", "ng"]]], "counts": [[["t", "h", 1], ["h", "e", 1], ["s", "i", 2], ["i", "n", 3], ["n", "g", 5], ["g", "e", 1], ["e", "r", 1], ["i", "s", 1], ["g", "i", 1], ["l", "o", 1], ["o", "n", 2], ["s", "o", 1]], [["t", "h", 1], ["h", "e", 1], ["s", "i", 2], ["i", "ng", 3], ["ng", "e", 1], ["e", "r", 1], ["i", "s", 1], ["ng", "i", 1], ["l", "o", 1], ["o", "ng", 2], ["s", "o", 1]], [["t", "h", 1], ["h", "e", 1], ["s", "ing", 2], ["ing", "e", 1], ["e", "r", 1], ["i", "s", 1], ["ing", "ing", 1], ["l", "o", 1], ["o", "ng", 2], ["s", "o", 1]], [["t", "h", 1], ["h", "e", 1], ["sing", "e", 1], ["e", "r", 1], ["i", "s", 1], ["sing", "ing", 1], ["l", "o", 1], ["o", "ng", 2], ["s", "o", 1]], [["t", "h", 1], ["h", "e", 1], ["sing", "e", 1], ["e", "r", 1], ["i", "s", 1], ["sing", "ing", 1], ["l", "ong", 1], ["s", "ong", 1]]], "vocab": ["t", "h", "e", "s", "i", "n", "g", "r", "a", "l", "o", "ng", "ing", "sing", "ong"]};
/* The strip of tokens, the boxes and the small pieces of the class 14 deck, copied on 2026-12-29 from
   c14-tokenization/slides/board/scenes/05-shared.js. One change: a strip takes o.pad, the room beside its letters. */
const GRAY50 = '#8d8d8d', GRAY30 = '#c6c6c6', BLUE40 = '#78a9ff', INK14 = '#161616';
/* ---------- small pieces ---------- */
const adv14 = (size) => size * 0.6;                       // the width of one character of IBM Plex Mono
const pad14 = (size) => (size >= 28 ? 13.6 : 13.4);        // the room between a box and its text
const h14 = (size) => (size >= 28 ? 56 : 40);              // the height of a box
const wide14 = (str, size = 28) => Array.from(String(str)).length * adv14(size) + 2 * pad14(size);

/* a line of text whose line (28 px for type of 22 px) begins at y. o: size, anchor, mono, bn, k, ex (an example word) */
function tx(g, str, x, y, o = {}) {
  const size = o.size || 22;
  const t = stext(g, String(str), x, y + (o.h || size + 6) / 2, Object.assign({ anchor: 'start', size }, o));
  if (o.ex) t.classed('ex', !o.bn).attr('data-ex', '1');
  return t;
}
/* the mark of a space: a small open box at the baseline, in gray */
const spaceMark = (g, cx, base, size) => g.append('path').attr('class', 'spmark')
  .attr('d', `M${cx - adv14(size) * 0.32},${base - 6}V${base}H${cx + adv14(size) * 0.32}V${base - 6}`);
/* one box with its text: a token. o: size (28 or 22), w, h, bn (Bangla), marks (show the spaces), o (opacity) */
function chip(g, str, x, y, o = {}) {
  const size = o.size || 28, H = o.h || h14(size), s = String(str), chars = Array.from(s);
  const w = o.w != null ? o.w : wide14(s, size);
  const cg = grp(g, 'chip14', o.o);
  gsap.set(cg.node(), { x, y });
  const rect = cg.append('rect').attr('class', 'box').attr('width', w).attr('height', H);
  const t = stext(cg, s, w / 2, H / 2, { size, mono: !o.bn, bn: o.bn });
  t.classed('ex', !o.bn).attr('data-ex', '1');
  const marks = [];
  if (o.marks) chars.forEach((ch, i) => { if (ch === ' ') marks.push(spaceMark(cg, w / 2 - chars.length * adv14(size) / 2 + (i + 0.5) * adv14(size), H / 2 + size * 0.35, size)); });
  return { g: cg, x, y, w, h: H, cx: x + w / 2, cy: y + H / 2, rect, t, marks };
}
/* the Purple 20 ground of a token that a key term names: inside the box of a chip, under its text; hidden at first */
const tintOf = (ch) => ch.g.insert('rect', 'text').attr('class', 'keytint').attr('x', 0.75).attr('y', 0.75).attr('width', ch.w - 1.5).attr('height', ch.h - 1.5).style('opacity', 0);
/* a frame on the edge of a box b = { x, y, w, h }: blue points, red is wrong, green is right. It starts hidden. */
function frame14(g, b, kind = 'blue', pad = 0) {
  return g.append('rect').attr('class', 'fr fr-' + kind).attr('x', b.x + 1 - pad).attr('y', b.y + 1 - pad)
    .attr('width', b.w - 2 + 2 * pad).attr('height', b.h - 2 + 2 * pad).style('opacity', 0);
}
/* draw the outline of shapes at time at of the timeline tl */
function drawOn(tl, s, at = 0, dur = 0.4) {
  N(s).forEach((p) => {
    let len = 0;
    try { len = p.getTotalLength(); } catch (e) { len = 0; }
    tl.set(p, { opacity: 1 }, at);
    if (len) {
      tl.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: dur, ease: 'power2.inOut' }, at);
      tl.set(p, { strokeDasharray: 'none' }, at + dur);   // a frame that later changes its size keeps a whole line
    }
  });
  return tl;
}
/* the ground of what a key term names: a Purple 20 rectangle, hidden at first */
const band14 = (g, x, y, w, h) => g.append('rect').attr('class', 'keytint').attr('x', x).attr('y', y).attr('width', w).attr('height', h).style('opacity', 0);
/* three dots, for what is not shown: in a row, or one under the other */
function dots14(g, x, y, vertical, o) {
  const d = grp(g, 'dots14', o);
  [-8, 0, 8].forEach((v) => d.append('circle').attr('class', 'vdot').attr('r', 2).attr('cx', x + (vertical ? 0 : v)).attr('cy', y + (vertical ? v : 0)));
  return d;
}
/* a bar: Blue 40, 32 px high; cls 'quiet' makes it gray */
const bar14 = (g, x, y, w, o = {}) => g.append('rect').attr('class', o.cls || 'b40').attr('x', x).attr('y', y).attr('width', w).attr('height', o.h || 32);
/* the width of a piece of text in px, measured on a canvas (the fonts are loaded before a board is drawn) */
const textW = (() => {
  let ctx = null;
  return (str, size = 22, o = {}) => {
    ctx = ctx || document.createElement('canvas').getContext('2d');
    ctx.font = (o.weight || 400) + ' ' + size + 'px ' + (o.mono ? '"IBM Plex Mono"' : '"IBM Plex Sans"');
    return ctx.measureText(String(str)).width;
  };
})();
/* one row of a bar chart: a name at x, a bar that starts at bx, and the text at the end of the bar. Hidden at first. */
function barRow(g, name, x, bx, y, w, label, o = {}) {
  const rg = grp(g, 'barrow', o.o == null ? 0 : o.o);
  if (name) tx(rg, name, x, y + 2);
  const bar = bar14(rg, bx, y, w, o), t = label == null ? null : tx(rg, label, bx + w + 12, y + 2, { mono: o.mono !== false });
  return { g: rg, bar, w, t, y, end: bx + w };
}
/* a row of a bar chart comes in: it fades in and its bar grows */
const growRow = (tl, row, at = 0, dur = 0.5) => { tl.to(row.g.node(), { opacity: 1, duration: 0.2 }, at); growBar(tl, row.bar, row.w, at, dur); return tl; };
/* a bar that grows from the left to w at time at */
const growBar = (tl, bar, w, at = 0, dur = 0.6) => tl.fromTo(N(bar), { attr: { width: 0 } }, { attr: { width: w }, duration: dur, ease: 'power2.out', immediateRender: false }, at);
/* the text of a label changes at time at: the old text fades out and the new one in */
function swapText(tl, sel, str, at = 0, dur = 0.3) {
  const n = sel.node();
  tl.to(n, { opacity: 0, duration: dur / 2, ease: 'power1.in' }, at);
  tl.call(() => sel.text(str), null, at + dur / 2);
  tl.to(n, { opacity: 1, duration: dur / 2, ease: 'power1.out' }, at + dur / 2);
  return tl;
}
/* a word is typed into a text at time at: its letters appear one after another */
function typeOn(tl, sel, str, at = 0, dur = 0.6) {
  const chars = Array.from(str), p = { n: 0 };
  tl.fromTo(p, { n: 0 }, { n: chars.length, duration: dur, ease: 'none', immediateRender: false,
    onUpdate: () => sel.text(chars.slice(0, Math.round(p.n)).join('')) }, at);
  return tl;
}
/* a text or a group comes from another place: it stands at its own place and travels there from (fx, fy) */
const flyFrom = (tl, s, dx, dy, at = 0, dur = 0.7) => N(s).forEach((n) => {
  const x = +gsap.getProperty(n, 'x') || 0, y = +gsap.getProperty(n, 'y') || 0;
  tl.fromTo(n, { x: x + dx, y: y + dy, opacity: 1 }, { x, y, opacity: 1, duration: dur, ease: 'power2.inOut', immediateRender: false }, at);
});
/* a row of boxes of one bit each (40 by 48 px). bits: the characters; o.fixed: how many boxes at the left are
   gray; o.hidden: the boxes are empty at first. Every bit is its own group. */
function bitRow(g, x, y, bits, o = {}) {
  const bw = 40, bh = 48, out = { x, y, w: bits.length * bw, h: bh, boxes: [], bits: [] };
  bits.forEach((b, i) => {
    out.boxes.push(g.append('rect').attr('class', 'bit' + (i < (o.fixed || 0) ? ' fixed' : '')).attr('x', x + i * bw).attr('y', y).attr('width', bw).attr('height', bh));
    out.bits.push(num(g, b, x + i * bw + bw / 2, y + bh / 2, { size: 22, o: o.hidden ? 0 : 1 }));
  });
  out.cx = (i) => x + i * bw + bw / 2;
  out.cy = y + bh / 2;
  return out;
}

/* ---------- the strip of tokens ----------
   A row of boxes, one for each token. The strip is made of units (one character, or { t, bn, w } for a Bangla
   character or a wide box), and a token is a run of units, so that the same units can be grouped again:
     st.set(runs)             the tokens at once; runs are the lengths of the tokens in units
     st.to(runs, dur, at, o)  the same with motion, as a timeline: boxes that join close up, boxes that are cut
                              part; o.cuts first draws the cuts (0.3 s)
     st.box(k), st.ux(i)      the box of token k as { x, y, w, h, cx, cy }; the middle of unit i
     st.nodes(k)              the box and the units of token k, for moving or fading a whole token
     st.gray(dur, at)         the tokens turn gray
     st.reveal(tl, at, dur, o) the tokens of a strip made with o.hidden come in from the left (o.fromRight: the right)
     st.tint(k)               the Purple 20 ground of token k (hidden at first)
   o.size 28 or 22; o.words: the units at which a new word begins (a wider gap); o.marks shows the spaces;
   o.uw or a unit's w: columns that do not move, each unit in its own column of that width, and a token is a box
   around a run of columns. A Bangla token of several units shows the word shaped as one piece of text. */
function strip(g, x, y, units, o = {}) {
  const size = o.size || 28, H = o.h || h14(size), adv = adv14(size), pad = o.pad == null ? pad14(size) : o.pad;
  const gap = o.gap == null ? 8 : o.gap, wgap = o.wordgap == null ? 24 : o.wordgap;
  const U = units.map((u) => (typeof u === 'string' ? { t: u } : u)), n = U.length;
  const words = new Set(o.words || []), fixed = !!(o.uw || U.some((u) => u.w));
  const sg = grp(g, 'strip14', o.o), gBox = grp(sg), gTint = grp(sg), gCut = grp(sg), gTxt = grp(sg);
  const col = [];
  if (fixed) {
    let cx = x;
    U.forEach((u, i) => { if (i) cx += words.has(i) ? wgap : gap; const w = u.w || o.uw; col.push([cx, w]); cx += w; });
  }
  const rects = U.map(() => gBox.append('rect').attr('class', 'box').attr('x', x).attr('y', y).attr('width', 0).attr('height', H).style('opacity', 0));
  const ut = U.map((u) => {
    const tg = grp(gTxt);
    gsap.set(tg.node(), { x, y: y + H / 2 });
    if (u.t === ' ') tg.mark = spaceMark(tg, 0, size * 0.35, size).style('opacity', o.marks ? 1 : 0);
    else { tg.txt = stext(tg, u.t, 0, 0, { size, mono: !u.bn, bn: u.bn }); tg.txt.classed('ex', !u.bn).attr('data-ex', '1'); }
    return tg;
  });
  const joined = new Map();
  const isBn = (t) => U.slice(t.s, t.s + t.n).some((u) => u.bn);
  const jt = (t) => {
    const key = t.s + ':' + t.n;
    if (!joined.has(key)) joined.set(key, stext(gTxt, U.slice(t.s, t.s + t.n).map((u) => u.t).join(''), t.x + t.w / 2, y + H / 2, { size, bn: true, o: 0 }).attr('data-ex', '1'));
    return key;
  };
  function layout(runs) {
    const tok = [], ux = [];
    let s = 0, cx = x;
    runs.forEach((len, k) => {
      if (fixed) {
        const a = col[s], b = col[s + len - 1];
        tok.push({ s, n: len, x: a[0], w: b[0] + b[1] - a[0] });
        for (let i = 0; i < len; i++) ux[s + i] = col[s + i][0] + col[s + i][1] / 2;
      } else {
        if (k) cx += words.has(s) ? wgap : gap;
        const w = len * adv + 2 * pad;
        tok.push({ s, n: len, x: cx, w });
        for (let i = 0; i < len; i++) ux[s + i] = cx + pad + (i + 0.5) * adv;
        cx += w;
      }
      s += len;
    });
    if (s !== n) { console.error('[board] strip: the runs cover ' + s + ' of ' + n + ' units'); Deck.errors.push('strip: runs ' + s + ' of ' + n); }
    const last = tok[tok.length - 1];
    return { tok, ux, right: last.x + last.w };
  }
  /* which texts show: a Bangla token of several units shows its word, every other unit its own character */
  function texts(L) {
    const unit = new Array(n).fill(true), word = new Set();
    L.tok.forEach((t) => { if (t.n > 1 && isBn(t)) { for (let i = t.s; i < t.s + t.n; i++) unit[i] = false; word.add(jt(t)); } });
    return { unit, word };
  }
  const api = { g: sg, x, y, h: H, n, size };
  let cur = null;
  api.set = (runs) => {
    cur = layout(runs);
    const starts = new Map(cur.tok.map((t) => [t.s, t])), ts = texts(cur);
    rects.forEach((r, i) => { const t = starts.get(i); if (t) r.attr('x', t.x).attr('width', t.w).style('opacity', 1); else r.style('opacity', 0); });
    ut.forEach((tg, i) => gsap.set(tg.node(), { x: cur.ux[i], opacity: ts.unit[i] ? 1 : 0 }));
    joined.forEach((el, key) => el.style('opacity', ts.word.has(key) ? 1 : 0));
    return api;
  };
  api.to = (runs, dur = 0.6, at = 0, o2 = {}) => {
    const A = cur, B = layout(runs), tl = gsap.timeline(), ease = 'power2.inOut', t0 = at + (o2.cuts ? 0.3 : 0);
    const aStart = new Map(A.tok.map((t) => [t.s, t])), bStart = new Map(B.tok.map((t) => [t.s, t]));
    const tokOf = (L, i) => L.tok.find((t) => t.s <= i && i < t.s + t.n);
    /* the left and the right edge of unit i inside its token: the edge of the box, or midway to its neighbor */
    const left = (L, i) => { const t = tokOf(L, i); return i === t.s ? t.x : (L.ux[i - 1] + L.ux[i]) / 2; };
    const right = (L, i) => { const t = tokOf(L, i); return i === t.s + t.n - 1 ? t.x + t.w : (L.ux[i] + L.ux[i + 1]) / 2; };
    B.tok.forEach((t) => {
      const r = rects[t.s].node(), old = aStart.get(t.s);
      /* a box that is cut out of a longer one starts as its share of that box */
      if (!old || t.n < old.n) tl.set(r, { attr: { x: left(A, t.s), width: right(A, t.s + t.n - 1) - left(A, t.s) }, opacity: 1 }, t0);
      tl.to(r, { attr: { x: t.x, width: t.w }, duration: dur, ease }, t0);
      if (o2.cuts && !old) {
        const ln = gCut.append('path').attr('class', 'cut14').attr('d', `M${left(A, t.s)},${y}V${y + H}`).style('opacity', 0);
        drawOn(tl, ln, at, 0.3);
        tl.set(ln.node(), { opacity: 0 }, t0);
      }
    });
    /* a box that joins the box at its left follows its units and fades */
    A.tok.forEach((t) => {
      if (bStart.has(t.s)) return;
      tl.to(rects[t.s].node(), { attr: { x: left(B, t.s), width: right(B, t.s + t.n - 1) - left(B, t.s) }, opacity: 0, duration: dur, ease }, t0);
    });
    ut.forEach((tg, i) => { if (Math.abs(A.ux[i] - B.ux[i]) > 0.01) tl.to(tg.node(), { x: B.ux[i], duration: dur, ease }, t0); });
    const a = texts(A), b = texts(B);
    ut.forEach((tg, i) => { if (a.unit[i] !== b.unit[i]) tl.to(tg.node(), { opacity: b.unit[i] ? 1 : 0, duration: dur * 0.5 }, b.unit[i] ? t0 + dur * 0.5 : t0); });
    joined.forEach((el, key) => { const was = a.word.has(key), is = b.word.has(key); if (was !== is) tl.to(el.node(), { opacity: is ? 1 : 0, duration: dur * 0.5 }, is ? t0 + dur * 0.5 : t0); });
    cur = B;
    return tl;
  };
  api.box = (k) => { const t = cur.tok[k]; return { x: t.x, y, w: t.w, h: H, cx: t.x + t.w / 2, cy: y + H / 2 }; };
  api.ux = (i) => cur.ux[i];
  api.right = () => cur.right;
  api.count = () => cur.tok.length;
  api.nodes = (k) => { const t = cur.tok[k], out = [rects[t.s].node()]; for (let i = t.s; i < t.s + t.n; i++) out.push(ut[i].node()); return out; };
  api.unit = (i) => ut[i];
  api.all = () => sg.node();
  api.gray = (dur = 0.4, at = 0) => {
    const tl = gsap.timeline();
    tl.to(ut.filter((tg) => tg.txt).map((tg) => tg.txt.node()), { fill: GRAY50, duration: dur }, at);
    tl.to(rects.map((r) => r.node()), { stroke: GRAY30, duration: dur }, at);
    return tl;
  };
  /* what token k shows: its box, the characters that show and the word of a Bangla token */
  const seen = (k) => {
    const t = cur.tok[k], ts = texts(cur), out = [rects[t.s].node()];
    for (let i = t.s; i < t.s + t.n; i++) if (ts.unit[i]) out.push(ut[i].node());
    const key = t.s + ':' + t.n;
    if (ts.word.has(key)) out.push(joined.get(key).node());
    return out;
  };
  /* the tokens come in from the left, one after another (a strip made with o.hidden) */
  api.reveal = (tl, at = 0, dur = 0.8, o3 = {}) => {
    const m = cur.tok.length;
    cur.tok.forEach((_, k) => { const j = o3.fromRight ? m - 1 - k : k; tl.to(seen(k), { opacity: 1, duration: 0.25 }, at + (m > 1 ? j * (dur - 0.25) / (m - 1) : 0)); });
    return tl;
  };
  /* the Purple 20 ground of token k, inside its box and under its text; hidden at first */
  api.tint = (k) => { const b = api.box(k); return gTint.append('rect').attr('class', 'keytint').attr('x', b.x + 0.75).attr('y', b.y + 0.75).attr('width', b.w - 1.5).attr('height', b.h - 1.5).style('opacity', 0); };
  api.marks = (on, dur = 0.4, at = 0) => gsap.to(ut.filter((tg) => tg.mark).map((tg) => tg.mark.node()), { opacity: on ? 1 : 0, duration: dur, delay: at });
  api.set(o.runs || U.map(() => 1));
  if (o.hidden) cur.tok.forEach((_, k) => gsap.set(seen(k), { opacity: 0 }));
  return api;
}
/* a number or a word under token k of a strip, 16 px under its box */
const under14 = (g, st, k, v, o = {}) => num(g, v, st.box(k).cx, st.y + st.h + 16 + 14, Object.assign({ size: 22 }, o));

/* Training: one board for the start, one for the first count, one for each merge, one for the end and one for the result.
   The training board has the sentence at the top, the histogram of the pairs at the left, and the vocabulary and the
   merge rules at the right. */
const D = window.BPE, nTok = (k) => D.states[k].flat().length;
const X0 = 64, SY = 162, SH14 = 44, PX = 784;
const pairTxt = (p) => '**' + p[0] + '** **' + p[1] + '**';

/* the sentence after k merges as a strip */
function sentence(g, k, o = {}) {
  const words = [];
  let u = 0;
  D.states[0].forEach((w, i) => { if (i) words.push(u); u += w.length; });
  const st = strip(g, X0, o.y || SY, D.states[0].flat(), Object.assign({ words, runs: runsOf(k), size: 24, h: SH14, pad: 9.5, gap: 5 }, o));
  return st;
}
const runsOf = (k) => D.states[k].flat().map((t) => t.length);
/* the pairs of the sentence after k merges, left to right: the place i of the first token, the tokens and the word */
function pairList(k) {
  const out = [];
  let i = 0;
  D.states[k].forEach((w, wi) => { w.forEach((t, j) => { if (j < w.length - 1) out.push({ i: i + j, a: t, b: w[j + 1], w: wi }); }); i += w.length; });
  return out;
}
/* the places where a rule applies, as pairs that do not share a token */
function placesOf(k, r) {
  let last = -2;
  return pairList(k).filter((p) => { if (p.a !== r[0] || p.b !== r[1] || p.i === last + 1) return false; last = p.i; return true; });
}
const around = (st, i, pad = 4) => { const a = st.box(i), b = st.box(i + 1); return { x: a.x - pad, y: a.y - pad, width: b.x + b.w - a.x + 2 * pad, height: a.h + 2 * pad }; };
/* the window that covers two neighbors */
const windowOn = (g, st, i) => { const b = around(st, i); return g.append('rect').attr('class', 'fr fr-blue').attr('x', b.x).attr('y', b.y).attr('width', b.width).attr('height', b.height).style('opacity', 0); };
const lineUnder = (g, st, p) => { const a = st.box(p.i), b = st.box(p.i + 1); return g.append('path').attr('class', 'under14').attr('d', `M${a.x},${a.y + a.h + 8}H${b.x + b.w}`).style('opacity', 0); };

/* the histogram: one column for each different pair, in the order in which the scan meets them; one block for each time */
function histogram(g, k) {
  const base = 468, unit = 32, bw = 32, adv = 13.2, inner = 11, gap = 20, hg = grp(g, 'hist');
  let x = X0 + 5;
  const cols = D.counts[k].map(([a, b, n]) => {
    const w = (a.length + b.length) * adv + inner, cg = grp(hg, '', 0), cx = x + w / 2;
    cg.append('rect').attr('class', 'soft').attr('x', x - 5).attr('y', base + 7).attr('width', w + 10).attr('height', 28);   // one ground for the two tokens of a pair
    tx(cg, a, x, base + 8, { mono: true, ex: true });
    tx(cg, b, x + a.length * adv + inner, base + 8, { mono: true, ex: true });
    const blocks = [], nums = [];
    for (let v = 1; v <= n; v++) {
      blocks.push(hg.append('rect').attr('class', 'b40').attr('x', cx - bw / 2).attr('y', base - v * unit + 2).attr('width', bw).attr('height', unit - 2).style('opacity', 0));
      nums.push(tx(hg, String(v), cx, base - v * unit - 30, { mono: true, anchor: 'middle', o: 0 }));
    }
    const col = { a, b, n, g: cg, blocks, nums, seen: 0, box: { x: x - 8, y: base - n * unit - 34, w: w + 16, h: n * unit + 34 + 38 } };
    x += w + gap;
    return col;
  });
  const axis = hg.append('path').attr('class', 'ink14').attr('d', `M${X0},${base + 1}H${x - gap}`);
  const api = { g: hg, cols, axis, col: (p) => cols.find((c) => c.a === p[0] && c.b === p[1]) };
  /* the pair is seen once more: one block and the next number */
  api.hit = (tl, p, at, dur = 0.15) => {
    const c = api.col([p.a, p.b]), v = c.seen++;
    if (!v) tl.to(c.g.node(), { opacity: 1, duration: dur }, at);
    else tl.to(c.nums[v - 1].node(), { opacity: 0, duration: dur }, at);
    tl.to([c.blocks[v].node(), c.nums[v].node()], { opacity: 1, duration: dur }, at);
  };
  api.full = () => { cols.forEach((c) => { c.g.style('opacity', 1); c.blocks.forEach((b) => b.style('opacity', 1)); c.nums[c.n - 1].style('opacity', 1); c.seen = c.n; }); return api; };
  return api;
}
/* a merge rule: its number, the two tokens and the new token */
function ruleRow(g, i, x, y, o = 0) {
  const r = D.rules[i], rg = grp(g, '', o), adv = 13.2;
  let cx = x;
  const put = (s, ex, w, dx) => { tx(rg, s, cx, y, ex ? { mono: true, ex: true } : { mono: true }); cx += w + dx; };
  put(String(i + 1), false, adv, 12); put(r[0], true, r[0].length * adv, 7); put('+', false, adv, 7);
  put(r[1], true, r[1].length * adv, 7); put('→', false, adv, 7); put(r[0] + r[1], true, (r[0] + r[1]).length * adv, 0);
  return { g: rg, x, y, w: cx - x };
}
/* the vocabulary and the merge rules after k merges */
function panel(g, k, nrules = k) {
  const size = 22, adv = 13.2, pad = 7, h = 32, api = { cells: [], rules: [] };
  const word = (n) => 'Vocabulary: ' + n + ' tokens';
  api.head = tx(g, word(D.letters.length + k), PX, 256);
  let x = PX;
  D.vocab.forEach((t, i) => {
    const fresh = i - D.letters.length;
    if (fresh === 0) x = PX;
    const w = t.length * adv + 2 * pad;
    api.cells.push(chip(g, t, x, fresh < 0 ? 292 : 332, { size, h, w, o: fresh < k ? 1 : 0 }));
    x += w + 5;
  });
  api.rulesHead = tx(g, 'Merge rules', PX, 412, { o: nrules ? 1 : 0 });
  api.rules = D.rules.map((_, i) => ruleRow(g, i, PX + (i % 2) * 226, i < 2 ? 444 : 476, i < nrules ? 1 : 0));
  /* token number k + 1 of the new ones comes down from its first place in the sentence */
  api.add = (tl, i, st) => {
    const cell = api.cells[D.letters.length + i], b = st.box(D.states[i + 1].flat().indexOf(D.vocab[D.letters.length + i]));
    flyFrom(tl, cell.g, b.cx - cell.cx, b.cy - cell.cy, 0, 0.8);
    swapText(tl, api.head, word(D.letters.length + i + 1), 0.7, 0.3);
  };
  return api;
}
/* the window passes over the pairs from..to of the list, and each pair is counted */
function scan(c, from, to, each) {
  const s = c.s, tl = c.tl();
  s.pairs.slice(from, to).forEach((p, j) => {
    const at = j * each, b = around(s.st, p.i);
    if (from + j === 0) drawOn(tl, s.win, 0, 0.25);
    else tl.to(s.win.node(), { attr: b, duration: each * 0.45, ease: 'power2.inOut' }, at);
    s.h.hit(tl, p, at + each * 0.5, each * 0.4);
  });
  return tl;
}
const rowOf = (words) => { const L = pairList(0); return L.filter((p) => p.w < words).length; };   // how many pairs the first words have
/* the places are marked, and then the pairs close up */
function markPlaces(c, k) { const s = c.s, tl = c.tl(); s.lines.forEach((l, i) => drawOn(tl, l, i * 0.2, 0.3)); }
function closeUp(c, k) { const s = c.s, tl = c.tl(); tl.to(s.lines.map((l) => l.node()), { opacity: 0, duration: 0.25 }, 0); tl.add(s.st.to(runsOf(k + 1), 0.9), 0.2); }

scene({ id: 'start',
  init(c) {
    const s = c.s, R = c.root;
    s.line = stext(R, D.text, X0, SY + SH14 / 2, { size: 28, mono: true, anchor: 'start' }).classed('ex', true).attr('data-ex', '1');
    s.st = sentence(R, 0, { hidden: true });
    s.head = tx(R, 'Vocabulary: ' + D.letters.length + ' tokens', X0, 296, { o: 0 });
    let x = X0;
    s.cells = D.letters.map((t) => { const ch = chip(R, t, x, 340, { o: 0 }); ch.rect.attr('class', 'box voc'); x += ch.w + 8; return ch; });
  },
  steps: [
    { cap: 'We train a tokenizer on this one sentence.' },
    { cap: `We cut it into letters. Every letter is one token, so the sentence has ${nTok(0)} tokens. The spaces are left out.`,
      run: (c) => { const s = c.s, tl = c.tl(); tl.to(s.line.node(), { opacity: 0, duration: 0.3 }, 0); s.st.reveal(tl, 0.3, 1.2); } },
    { cap: `The ${D.letters.length} different letters are the first [vocabulary]{.key}.`,
      run: (c) => {
        const s = c.s, tl = c.tl(), units = D.states[0].flat();
        s.cells.forEach((ch, i) => { const b = s.st.box(units.indexOf(D.letters[i])); flyFrom(tl, ch.g, b.cx - ch.cx, b.cy - ch.cy, i * 0.12, 0.7); });
        tl.to(s.head.node(), { opacity: 1, duration: 0.3 }, 1.6);
      } },
  ] });

const firstPair = pairList(0);
scene({ id: 'count',
  init(c) {
    const s = c.s, R = c.root;
    s.p = panel(R, 0); s.h = histogram(R, 0); s.st = sentence(R, 0); s.pairs = firstPair;
    s.win = windowOn(R, s.st, firstPair[0].i);
    s.max = frame14(R, s.h.col(D.rules[0]).box, 'blue');
  },
  steps: [
    { cap: 'We want the two neighbors that stand together most often, so we scan the sentence and count every pair.' },
    { cap: `A window covers two neighboring tokens. The first pair is ${pairTxt(['t', 'h'])}, and its count is 1.`, run: (c) => { scan(c, 0, 1, 0.7); } },
    { cap: `The window moves by one token, and the pair ${pairTxt(['h', 'e'])} is counted.`, run: (c) => { scan(c, 1, 2, 0.7); } },
    { cap: `A pair never crosses a space, so the window goes to the next word. **singer** has ${rowOf(2) - rowOf(1)} pairs.`, run: (c) => { scan(c, rowOf(1), rowOf(2), 0.6); } },
    { cap: 'The word **is** has one pair.', run: (c) => { scan(c, rowOf(2), rowOf(3), 0.7); } },
    { cap: `In **singing** the pairs ${pairTxt(['s', 'i'])}, ${pairTxt(['i', 'n'])} and ${pairTxt(['n', 'g'])} come again, and their bars grow.`, run: (c) => { scan(c, rowOf(3), rowOf(4), 0.6); } },
    { cap: `The word **a** has no pair. The words **long** and **song** give the last ${rowOf(7) - rowOf(5)} pairs.`, run: (c) => { scan(c, rowOf(4), rowOf(7), 0.6); } },
    { cap: `The histogram now holds all ${firstPair.length} pairs. The highest bar is ${pairTxt(D.rules[0])}, with a count of ${D.max[0]}.`,
      run: (c) => { const s = c.s, tl = c.tl(); tl.to(s.win.node(), { opacity: 0, duration: 0.3 }, 0); drawOn(tl, s.max, 0.3, 0.5); } },
  ] });

const mergeCap = (k) => `Each ${pairTxt(D.rules[k])} becomes the one token **${D.rules[k].join('')}**. The sentence now has ${nTok(k + 1)} tokens.`;
const vocCap = (k) => `The new token **${D.rules[k].join('')}** joins the vocabulary, which now has ${D.letters.length + k + 1} tokens.`;

scene({ id: 'merge1',
  init(c) {
    const s = c.s, R = c.root;
    s.band = band14(R, PX - 12, 440, 206, 36).style('opacity', 1);
    s.p = panel(R, 0, 1); s.h = histogram(R, 0).full(); s.st = sentence(R, 0);
    s.max = frame14(R, s.h.col(D.rules[0]).box, 'blue').style('opacity', 1);
    s.lines = placesOf(0, D.rules[0]).map((p) => lineUnder(R, s.st, p));
  },
  steps: [
    { cap: `We write the most frequent pair down as the first [merge rule]{.key}: **n** and **g** become **ng**.` },
    { cap: `The pair stands at ${D.max[0]} places in the sentence.`, run: (c) => markPlaces(c, 0) },
    { cap: mergeCap(0), run: (c) => closeUp(c, 0) },
    { cap: vocCap(0), run: (c) => { c.s.p.add(c.tl(), 0, c.s.st); } },
    { cap: 'The old counts are no longer true, because **ng** is one token now. We clear the histogram and count again.',
      run: (c) => { const s = c.s; c.tl().to([s.max.node()].concat(s.h.cols.flatMap((q) => [q.g.node()].concat(q.blocks.map((b) => b.node()), [q.nums[q.n - 1].node()]))), { opacity: 0, duration: 0.5 }, 0); } },
  ] });

/* one round: scan, maximum, rule, places, merge, vocabulary */
function round(id, k, o) {
  const r = D.rules[k], pick = { cap: o.max };
  const steps = [
    { cap: o.open },
    { cap: o.scan, run: (c) => { scan(c, 0, c.s.pairs.length, 0.36); } },
    Object.assign(pick, { run: (c) => { const s = c.s, tl = c.tl(); tl.to(s.win.node(), { opacity: 0, duration: 0.3 }, 0); s.maxs.forEach((m) => drawOn(tl, m, 0.3, 0.5)); } }),
  ];
  if (o.tie) steps.push({ cap: o.tie, run: (c) => { c.tl().to(c.s.maxs.slice(1).map((m) => m.node()), { opacity: 0, duration: 0.4 }, 0); } });
  steps.push(
    { cap: `We write merge rule ${k + 1}: **${r[0]}** and **${r[1]}** become **${r.join('')}**.`, run: (c) => { c.tl().to(c.s.p.rules[k].g.node(), { opacity: 1, duration: 0.5 }, 0); } },
    { cap: `The pair stands at ${D.max[k]} places in the sentence.`, run: (c) => markPlaces(c, k) },
    { cap: mergeCap(k), run: (c) => closeUp(c, k) },
    { cap: vocCap(k), run: (c) => { c.s.p.add(c.tl(), k, c.s.st); } });
  scene({ id, init(c) {
    const s = c.s, R = c.root;
    s.p = panel(R, k); s.h = histogram(R, k); s.st = sentence(R, k); s.pairs = pairList(k);
    s.win = windowOn(R, s.st, s.pairs[0].i);
    s.maxs = [r].concat(D.tied[k].filter((p) => p.join(' ') !== r.join(' '))).map((p) => frame14(R, s.h.col(p).box, 'blue'));
    s.lines = placesOf(k, r).map((p) => lineUnder(R, s.st, p));
  }, steps });
}
round('merge2', 1, {
  open: `The sentence has ${nTok(1)} tokens now, and we scan it again from the beginning.`,
  scan: 'The window treats **ng** as one token, so the new pairs contain **ng** and not **g**.',
  max: `The highest bar is ${pairTxt(D.rules[1])}, with a count of ${D.max[1]}.` });
round('merge3', 2, {
  open: `The sentence has ${nTok(2)} tokens now, and we count its pairs for the third time.`,
  scan: 'The window passes over every pair, and each pair adds one block to its bar.',
  max: `Two bars are the highest: ${pairTxt(D.tied[2][0])} and ${pairTxt(D.tied[2][1])} both have a count of ${D.max[2]}.`,
  tie: `When two pairs are equal, we take the one that comes first in the sentence, which is ${pairTxt(D.rules[2])}.` });
round('merge4', 3, {
  open: `The sentence has ${nTok(3)} tokens now, and we count its pairs for the fourth time.`,
  scan: 'The window passes over every pair once more.',
  max: `Only ${pairTxt(D.rules[3])} still has a count of ${D.max[3]}, so it is the highest bar.` });

scene({ id: 'stop',
  init(c) {
    const s = c.s, R = c.root, k = D.rules.length;
    s.p = panel(R, k); s.h = histogram(R, k); s.st = sentence(R, k); s.pairs = pairList(k);
    s.win = windowOn(R, s.st, s.pairs[0].i);
  },
  steps: [
    { cap: `The sentence has ${nTok(4)} tokens now, and we count its pairs for the last time.` },
    { cap: 'Every pair now stands only once.', run: (c) => { scan(c, 0, c.s.pairs.length, 0.36); } },
    { cap: 'No pair stands twice, so another merge would save almost nothing, and the training stops here.', run: (c) => { c.tl().to(c.s.win.node(), { opacity: 0, duration: 0.3 }, 0); } },
  ] });

/* the vocabulary as a row of tokens with their numbers */
function numbered(g, y, o = 1) {
  let x = X0;
  return D.vocab.map((t, i) => {
    const ch = chip(g, t, x, y, { o }), id = num(g, String(i + 1), ch.cx, y + 56 + 30, { size: 22, o });
    x += ch.w + 12;
    return { ch, id, cx: ch.cx, y: y + 86 };
  });
}
scene({ id: 'result',
  init(c) {
    const s = c.s, R = c.root;
    tx(R, 'Vocabulary: ' + D.vocab.length + ' tokens', X0, 164);
    s.v = numbered(R, 204);
    s.v.forEach((v) => v.id.style('opacity', 0));
    s.head = tx(R, 'Merge rules, in order', X0, 376, { o: 0 });
    s.rules = D.rules.map((_, i) => ruleRow(R, i, X0 + i * 288, 416));
  },
  steps: [
    { cap: `The vocabulary holds the ${D.letters.length} letters and the ${D.rules.length} merged tokens.` },
    { cap: 'Each token gets a number, which is its place in the vocabulary.', run: (c) => { const tl = c.tl(); c.s.v.forEach((v, i) => tl.to(v.id.node(), { opacity: 1, duration: 0.25 }, i * 0.07)); } },
    { cap: `The ${D.rules.length} merge rules are kept in the order in which we found them. The tokenizer is now trained.`,
      run: (c) => { const s = c.s, tl = c.tl(); tl.to(s.head.node(), { opacity: 1, duration: 0.3 }, 0); s.rules.forEach((r, i) => tl.to(r.g.node(), { opacity: 1, duration: 0.3 }, 0.3 + i * 0.25)); } },
  ] });
/* Tokenizing: the rules are applied in order, and then each token is replaced by its number. */
const applySteps = [{ cap: 'To tokenize, we begin again from letters. We count no pairs now. We only apply the merge rules in their order.' }];
D.rules.forEach((r, k) => {
  const n = placesOf(k, r).length;
  applySteps.push({ cap: `Rule ${k + 1}: the window looks for ${pairTxt(r)} and finds it at ${n} places.`,
    run: (c) => {
      const s = c.s, tl = c.tl(), L = pairList(k), hit = new Set(placesOf(k, r).map((p) => p.i)), each = 0.24;
      const lines = s.lines = placesOf(k, r).map((p) => lineUnder(c.root, s.st, p)), b0 = around(s.st, L[0].i);
      let h = 0;
      if (k) tl.to(s.fr.node(), { attr: { y: s.row(k + 1) - 4 }, duration: 0.3 }, 0); else drawOn(tl, s.fr, 0, 0.3);
      tl.set(s.win.node(), { attr: b0 }, 0.3); tl.to(s.win.node(), { opacity: 1, duration: 0.15 }, 0.3);
      L.forEach((p, j) => {
        const at = 0.5 + j * each;
        if (j) tl.to(s.win.node(), { attr: around(s.st, p.i), duration: each * 0.5, ease: 'power2.inOut' }, at);
        if (hit.has(p.i)) drawOn(tl, lines[h++], at + each * 0.5, 0.15);
      });
      const end = 0.5 + L.length * each + 0.1;
      tl.to(s.win.node(), { opacity: 0, duration: 0.2 }, end);
      tl.to(s.places[k].node(), { opacity: 1, duration: 0.3 }, end);
    } });
  applySteps.push({ cap: `We merge the pair at these ${n} places, and ${nTok(k + 1)} tokens are left.`,
    run: (c) => { closeUp(c, k); growRow(c.tl(), c.s.bars[k + 1], 0.9, 0.5); } });
});
scene({ id: 'apply',
  init(c) {
    const s = c.s, R = c.root, unit = 16, bx = 560;
    s.row = (i) => 304 + i * 40;
    tx(R, 'Merge rule', X0 + 12, 256); tx(R, 'Places', 400, 256); tx(R, 'Tokens in the sentence', bx, 256);
    tx(R, 'Letters', X0 + 12, s.row(0));
    D.rules.forEach((_, i) => ruleRow(R, i, X0 + 12, s.row(i + 1), 1));
    s.places = D.rules.map((r, i) => tx(R, String(placesOf(i, r).length), 400, s.row(i + 1), { mono: true, o: 0 }));
    s.bars = D.states.map((_, i) => barRow(R, null, 0, bx, s.row(i), nTok(i) * unit, String(nTok(i)), { h: 28, o: i ? 0 : 1 }));
    s.st = sentence(R, 0);
    s.fr = R.append('rect').attr('class', 'fr fr-blue').attr('x', X0).attr('y', s.row(1) - 4).attr('width', 228).attr('height', 36).style('opacity', 0);
    s.win = windowOn(R, s.st, 0);
  },
  steps: applySteps });

const lastToks = D.states[D.rules.length], ends = lastToks.map((w, i) => lastToks.slice(0, i + 1).flat().length);
const idOf = (t) => D.vocab.indexOf(t) + 1;
/* the numbers of the tokens a..b come up from the vocabulary */
function lookUp(c, a, b) {
  const s = c.s, tl = c.tl(), toks = lastToks.flat();
  for (let k = a; k < b; k++) {
    const v = s.v[idOf(toks[k]) - 1], at = (k - a) * 0.7, bx = v.ch;
    const box = { x: bx.x - 4, y: bx.y - 4, width: bx.w + 8, height: bx.h + 8 };
    if (k === 0) { tl.set(s.fr.node(), { attr: box }, 0); drawOn(tl, s.fr, 0, 0.3); } else tl.to(s.fr.node(), { attr: box, duration: 0.25, ease: 'power2.inOut' }, at);
    flyFrom(tl, s.ids[k], v.cx - s.ids[k].px, v.y - s.ids[k].py, at + 0.3, 0.45);
  }
  return tl;
}
scene({ id: 'numbers',
  init(c) {
    const s = c.s, R = c.root, toks = lastToks.flat();
    s.st = sentence(R, D.rules.length, { size: 28, h: 56, pad: 13.6, gap: 8, y: 164 });
    tx(R, 'Vocabulary', X0, 324);
    s.v = numbered(R, 364);
    s.fr = R.append('rect').attr('class', 'fr fr-blue').style('opacity', 0);
    s.ids = toks.map((t, k) => under14(R, s.st, k, String(idOf(t)), { o: 0 }));
  },
  steps: [
    { cap: `The sentence is ${nTok(4)} tokens long. Now we look up each token in the vocabulary.` },
    { cap: `The token **t** has the number ${idOf('t')}.`, run: (c) => { lookUp(c, 0, 1); } },
    { cap: `The word **the** has become three numbers: ${lastToks[0].map(idOf).join(', ')}.`, run: (c) => { lookUp(c, 1, ends[0]); } },
    { cap: `The word **singer** is cut into **sing**, **e** and **r**, so its numbers are ${lastToks[1].map(idOf).join(', ')}.`, run: (c) => { lookUp(c, ends[0], ends[1]); } },
    { cap: 'We look up the other tokens in the same way.', run: (c) => { lookUp(c, ends[1], toksN()); } },
    { cap: 'The model never sees the letters. It receives only this row of numbers.', run: (c) => { const s = c.s, tl = c.tl(); tl.to(s.fr.node(), { opacity: 0, duration: 0.3 }, 0); tl.add(s.st.gray(0.5), 0); } },
  ] });
function toksN() { return ends[ends.length - 1]; }
/* ---------- start ----------
   This file ends board.js, which the deck loads inside its last board slide: every slide is in the page
   by then and Reveal.initialize has not run yet, so the fragments are counted with the others. */
boardMount();
document.addEventListener('DOMContentLoaded', () => {
  const ready = new Promise((res) => (Reveal.isReady() ? res() : Reveal.on('ready', res)));
  const faces = ['400 26px "IBM Plex Sans"', '600 26px "IBM Plex Sans"', '300 26px "IBM Plex Sans"', '400 26px "IBM Plex Mono"', '600 26px "IBM Plex Mono"', '700 26px "IBM Plex Mono"'];
  const fonts = document.fonts ? Promise.race([Promise.all(faces.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]) : null;
  Promise.all([ready, MathJax.startup.promise, fonts]).then(() => {
    document.head.appendChild(MathJax.svgStylesheet());
    if (PRINT) {   // the handout: every board at its last build
      Deck.boards.forEach((B) => { stage = B.svg; boardShow(B, boardBuilds(B.def).length - 1); });
      document.documentElement.classList.add('b7-printed');
      return;
    }
    ['slidechanged', 'fragmentshown', 'fragmenthidden', 'overviewhidden'].forEach((e) => Reveal.on(e, boardQueue));
    Reveal.addKeyBinding({ keyCode: 80, key: 'P', description: 'Pause or resume the animation' }, () => boardPause());
    Reveal.addKeyBinding({ keyCode: 82, key: 'R', description: 'Replay this build' }, () => { if (Deck.cur) boardReplay(Deck.cur); });
    boardSync();
    document.documentElement.classList.add('b7-ready');
  }).catch((e) => console.error('[board] could not start', e));
});
