/* ------------------------------------------------------------------------------------------------
   Scene engine of the class 6 deck (2026-11-23).

   A slide whose heading carries data-scene="id" holds one scene: a picture drawn in slide pixels on
   the 1280 x 720 canvas, one sentence at the bottom of the slide, and one reveal.js fragment for
   every build after the first.

     Scene.add(id, { build(S) -> refs, steps: [(t, refs, S) => { ... }, ...] })

   build draws everything the scene will ever show; an element is hidden until a step shows it,
   unless it is made with { show: true }. A step describes its motion on the timeline t and gives
   absolute end values. Going forward plays one step. Going back, or jumping, rebuilds the scene and
   runs the earlier steps at once. A scene is therefore a function of its build number, and the PDF
   and the screenshots show the end of a build.

   Adapted from the engine of the word2vec explainer (study/2026-11-11_word2vec/src/engine.js): the
   same timeline, here driven by reveal.js and drawn in the light Carbon theme of the class decks.

   Key besides those of reveal.js: R plays the current build again.
   Motion is off, and every build is shown at its end, in the PDF, under prefers-reduced-motion,
   with ?static in the address, and in headless Chrome, where theme/cdp.py takes its screenshots.
   ?motion turns it on again there.
------------------------------------------------------------------------------------------------ */
window.Scene = (() => {
'use strict';
const SW = 1280, NS = 'http://www.w3.org/2000/svg';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const flat = a => (Array.isArray(a) ? a : [a]).flatMap(x => x == null ? [] : Array.isArray(x) ? flat(x) : x.nodes ? flat(x.nodes) : [x]);
const op = n => { const v = parseFloat(n.style.opacity); return isNaN(v) ? 1 : v; };
const Q = location.search;
const PRINT = /print-pdf/.test(Q);
const STILL = PRINT || (!/[?&]motion\b/.test(Q) && (/[?&]static\b/.test(Q) || /HeadlessChrome/.test(navigator.userAgent) ||
  matchMedia('(prefers-reduced-motion: reduce)').matches));

// ---- easing: Carbon's curves, and a smooth in-and-out for long moves ----
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const fx = t => ((ax * t + bx) * t + cx) * t, fy = t => ((ay * t + by) * t + cy) * t, dfx = t => (3 * ax * t + 2 * bx) * t + cx;
  return x => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) { const e = fx(t) - x, d = dfx(t); if (Math.abs(e) < 1e-6 || Math.abs(d) < 1e-6) break; t -= e / d; }
    return fy(clamp(t, 0, 1));
  };
}
const EASE = { linear: t => t, smooth: t => t * t * t * (t * (6 * t - 15) + 10), expressive: bezier(.4, .14, .3, 1),
  entrance: bezier(0, 0, .3, 1), productive: bezier(.2, 0, .38, .9), inout: bezier(.45, 0, .2, 1) };

// ---- maths and numbers ----
// KaTeX is loaded by Quarto with defer, so it exists once the page has been parsed; scenes are built after that.
// A color is given as a class (scene.css), so that it stays a token of the theme: \\cb{X} is the blue of the stream.
const MACROS = { '\\cb': '\\htmlClass{cb}{#1}', '\\cq': '\\htmlClass{mut}{#1}' };
const K = (tex, display) => window.katex.renderToString(tex, { displayMode: !!display, throwOnError: false, macros: { ...MACROS }, strict: false, trust: true, output: 'html' });
const MINUS = '−';
const fx = (x, d) => { const s = Math.abs(x).toFixed(d); return (x < 0 && +s !== 0 ? MINUS : '') + s; };
const F = { f0: x => fx(x, 0), f1: x => fx(x, 1), f2: x => fx(x, 2), f3: x => fx(x, 3),
  g: x => String(+x.toFixed(3)).replace('-', MINUS),                          // as short as the number allows: 0.5, 0.25, 0.125
  int: x => (x < 0 ? MINUS : '') + Math.abs(Math.round(x)).toLocaleString('en-US'),
  tex: (x, d = 2) => fx(x, d).replace(MINUS, '-') };
const mathify = s => String(s).replace(/\$([^$]+)\$/g, (_, t) => K(t));

// ---- the timeline ----
let instant = false, live = null;            // live: the board whose scene is being built or played
const rectOf = el => { const r = el.getBoundingClientRect(), s = live.sec.getBoundingClientRect(), k = s.width / SW;
  return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k }; };
// (the font shorthand is empty when tabular figures are on, so the longhands are copied)
const GHOST_PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'color', 'backgroundColor', 'padding', 'display', 'alignItems',
  'justifyContent', 'justifyItems', 'gridTemplateColumns', 'gap', 'textAlign', 'whiteSpace', 'fontVariantNumeric', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft', 'boxShadow'];

class Timeline {
  constructor(B) { this.B = B; this.items = []; this.cur = 0; this.end = 0; }
  add(o) {
    const it = { t0: (o.at != null ? o.at : this.cur) + (o.delay || 0), dur: o.dur != null ? o.dur : 400,
      ease: typeof o.ease === 'function' ? o.ease : EASE[o.ease || 'expressive'], begin: o.begin, update: o.update, done: o.done, st: 0 };
    this.items.push(it); this.end = Math.max(this.end, it.t0 + it.dur);
    return this;
  }
  then(gap = 0) { this.cur = this.end + gap; return this; }
  wait(ms) { this.cur += ms; this.end = Math.max(this.end, this.cur); return this; }
  call(fn, o = {}) { return this.add({ at: o.at, delay: o.delay, dur: 0, begin: fn }); }
  say(html, cls, o) { const B = this.B; return this.call(() => setSay(B, html, cls), o); }
  _each(target, o, make) {
    flat(target).forEach((n, i) => this.add({ dur: 400, ease: 'entrance', ...o, delay: (o.delay || 0) + i * (o.lag || 0), ...make(n) }));
    return this;
  }
  fade(target, to, o = {}) {
    return this._each(target, o, n => { let from; return { begin: () => { from = op(n); }, update: p => { n.style.opacity = lerp(from, to, p); } }; });
  }
  show(target, o = {}) {
    const rise = o.y != null ? o.y : 8;
    return this._each(target, o, n => { let from; const html = !(n instanceof SVGElement) && !n.classList.contains('sc-g'); return {
      begin: () => { from = op(n); },
      update: p => { n.style.opacity = lerp(from, 1, p); if (html && rise && from < 0.5) n.style.translate = p < 1 ? `0 ${(1 - p) * rise}px` : ''; } }; });
  }
  hide(target, o = {}) { return this.fade(target, 0, { dur: 240, ease: 'productive', ...o }); }
  dim(target, o = {}) { return this.fade(target, o.to != null ? o.to : 0.25, { dur: 400, ease: 'productive', ...o }); }
  // a stroke is drawn from its start to its end; an arrowhead (class hd) appears when the stroke arrives
  draw(target, o = {}) {
    return this._each(target, { dur: 600, ease: 'inout', ...o }, n => n.classList.contains('hd')
      ? { update: p => { n.style.opacity = clamp((p - 0.7) / 0.3, 0, 1); } }
      : n.classList.contains('dash') ? { update: p => { n.style.opacity = p; } }
      : { begin: () => { n.style.strokeDasharray = 1; n.style.strokeDashoffset = 1; n.style.opacity = 1; },
          update: p => { n.style.strokeDashoffset = 1 - p; },
          done: () => { n.style.strokeDasharray = ''; n.style.strokeDashoffset = ''; } });
  }
  num(from, to, set, o = {}) {
    let a;
    return this.add({ dur: 700, ...o, begin: () => { a = typeof from === 'function' ? from() : from; }, update: (p, raw) => set(lerp(a, to, p), p, raw) });
  }
  count(el, to, fmt, o = {}) { return this.num(() => el._v, to, v => setNum(el, v, fmt), o); }
  // left, top, width, height and font size of an HTML element
  geom(el, to, o = {}) {
    let a;
    const rd = k => parseFloat(el.style[k]) || 0;
    return this.add({ dur: 700, ease: 'expressive', ...o, begin: () => { a = { x: rd('left'), y: rd('top'), w: rd('width'), h: rd('height'), size: rd('fontSize') }; },
      update: p => {
        if (to.x != null) el.style.left = lerp(a.x, to.x, p) + 'px'; if (to.y != null) el.style.top = lerp(a.y, to.y, p) + 'px';
        if (to.w != null) el.style.width = lerp(a.w, to.w, p) + 'px'; if (to.h != null) el.style.height = lerp(a.h, to.h, p) + 'px';
        if (to.size != null) el.style.fontSize = lerp(a.size, to.size, p) + 'px';
      } });
  }
  pos(el, to, o = {}) { return this.geom(el, to, o); }
  // numeric attributes of an SVG element
  attr(target, to, o = {}) {
    return this._each(target, { dur: 700, ease: 'expressive', ...o }, n => { let a; return {
      begin: () => { a = {}; for (const k in to) a[k] = parseFloat(n.getAttribute(k)) || 0; },
      update: p => { for (const k in to) n.setAttribute(k, lerp(a[k], to[k], p)); } }; });
  }
  // an element is moved and scaled by a transform: { x, y, s }
  tf(target, to, o = {}) {
    return this._each(target, { dur: 700, ease: 'expressive', ...o }, n => { let a; return {
      begin: () => { a = n._tf || { x: 0, y: 0, s: 1 }; },
      update: p => { const v = { x: lerp(a.x, to.x != null ? to.x : a.x, p), y: lerp(a.y, to.y != null ? to.y : a.y, p), s: lerp(a.s, to.s != null ? to.s : a.s, p) };
        n._tf = v; n.style.transform = v.x || v.y || v.s !== 1 ? `translate(${v.x}px, ${v.y}px) scale(${v.s})` : ''; } }; });
  }
  cls(target, name, on = true, o = {}) { return this.call(() => flat(target).forEach(n => n.classList.toggle(name, on)), o); }
  html(el, html, o = {}) { return this.call(() => { el.innerHTML = mathify(html); }, o); }
  pulse(target, o = {}) {
    return this._each(target, { dur: 520, ease: 'linear', ...o }, n => ({ update: p => { n.style.scale = p < 1 ? String(1 + 0.1 * Math.sin(Math.PI * p)) : ''; } }));
  }
  // a copy of src travels to the place of dst, which then appears
  fly(src, dst, o = {}) {
    let g, a, b; const B = this.B;
    return this.add({ dur: o.dur != null ? o.dur : 800, ease: o.ease || 'expressive', at: o.at, delay: o.delay,
      begin: () => {
        a = rectOf(src); b = rectOf(dst);
        const cs = getComputedStyle(src);
        g = src.cloneNode(true); g.className = (src.className + ' sc-ghost').trim();
        GHOST_PROPS.forEach(k => { g.style[k] = cs[k]; });
        Object.assign(g.style, { position: 'absolute', left: a.x + 'px', top: a.y + 'px', width: a.w + 'px', height: a.h + 'px', margin: 0, opacity: 1, transform: '', translate: '', transformOrigin: '0 0', transition: 'none' });
        B.root.appendChild(g);
      },
      update: p => {
        if (o.keep) {                             // keep its size: center to center
          g.style.left = lerp(a.x, b.x + (b.w - a.w) / 2, p) + 'px'; g.style.top = lerp(a.y, b.y + (b.h - a.h) / 2, p) + 'px';
        } else {
          g.style.left = lerp(a.x, b.x, p) + 'px'; g.style.top = lerp(a.y, b.y, p) + 'px';
          g.style.transform = `scale(${lerp(1, b.w / a.w, p)}, ${lerp(1, b.h / a.h, p)})`;
        }
        const q = clamp((p - 0.75) / 0.25, 0, 1);
        if (o.cross !== false) { g.style.opacity = 1 - q; dst.style.opacity = q; } else if (o.fade !== false) g.style.opacity = 1 - q;
      },
      done: () => { g.remove(); if (o.cross !== false) { dst.style.opacity = 1; dst.style.translate = ''; } } });
  }
  // the picture in group A grows from the rectangle ra until that rectangle fills rb, and fades;
  // the picture in group Bg, drawn to fill rb, grows out of ra and takes its place
  zoom(A, ra, Bg, rb, o = {}) {
    const k = Math.min(rb.w / ra.w, rb.h / ra.h), ca = [ra.x + ra.w / 2, ra.y + ra.h / 2], cb = [rb.x + rb.w / 2, rb.y + rb.h / 2];
    const ss = (e0, e1, x) => { const u = clamp((x - e0) / (e1 - e0), 0, 1); return u * u * (3 - 2 * u); };
    const put = (g, s, from, to) => { g.style.transform = `translate(${to[0] - s * from[0]}px, ${to[1] - s * from[1]}px) scale(${s})`; };
    return this.add({ dur: 1100, ease: 'inout', ...o,
      begin: () => { A.root.style.display = ''; Bg.root.style.opacity = 0; },
      update: p => {
        const c = [lerp(ca[0], cb[0], p), lerp(ca[1], cb[1], p)];
        put(A.root, Math.pow(k, p), ca, c); A.root.style.opacity = 1 - ss(0.2, 0.7, p);
        put(Bg.root, Math.pow(k, p - 1), cb, c); Bg.root.style.opacity = ss(0.3, 0.8, p);
      },
      done: () => { A.root.style.display = 'none'; Bg.root.style.transform = ''; Bg.root.style.opacity = 1; } });
  }
}
function setNum(el, v, fmt) { el._v = v; el.textContent = (fmt || F.f2)(v); }

function runInstant(tl) {
  tl.items.map((it, i) => [it, i]).sort((a, b) => (a[0].t0 + a[0].dur) - (b[0].t0 + b[0].dur) || a[1] - b[1])
    .forEach(([it]) => { if (it.st === 0 && it.begin) it.begin(); if (it.update) it.update(1, 1); if (it.done) it.done(); it.st = 2; });
}
let active = null;
function play(tl) {
  const st = { tl, t: performance.now(), over: false };
  active = st;
  const tick = now => {
    if (st.over) return;
    const T = now - st.t; let all = true;
    for (const it of tl.items) {
      if (it.st === 2) continue;
      if (T < it.t0) { all = false; continue; }
      if (it.st === 0) { if (it.begin) it.begin(); it.st = 1; }
      const p = it.dur <= 0 ? 1 : clamp((T - it.t0) / it.dur, 0, 1);
      if (it.update) it.update(it.ease(p), p);
      if (p >= 1) { it.st = 2; if (it.done) it.done(); } else all = false;
    }
    if (all) { st.over = true; active = null; } else st.raf = requestAnimationFrame(tick);
  };
  st.raf = requestAnimationFrame(tick);
}
// bring a running build to its end at once
function finish() {
  if (!active) return;
  const st = active; st.over = true; active = null; cancelAnimationFrame(st.raf);
  setInstant(st.tl.B, true);
  runInstant({ items: st.tl.items.filter(it => it.st !== 2) });
  setInstant(st.tl.B, false);
}
function setInstant(B, on) { if (!on) void B.sec.offsetWidth; instant = on; B.sec.classList.toggle('sc-instant', on); }

// ---- the sentence of a build: one place, one sentence; "Problem:" is red, "Solved:" is green ----
function setSay(B, html, cls) {
  const kind = cls || (/^Problem:/.test(html || '') ? 'bad' : /^Solved:/.test(html || '') ? 'good' : '');
  const key = kind + '|' + (html || '');
  if (key === B.sayKey) return;
  B.sayKey = key;
  [...B.say.children].forEach(p => { if (instant) p.remove(); else { p.className = (p.className.replace(/\b(in|out)\b/g, '') + ' out').trim(); setTimeout(() => p.remove(), 180); } });
  if (!html) return;
  const p = document.createElement('p');
  p.className = (kind + (instant ? '' : ' in')).trim();
  p.innerHTML = mathify(html);
  B.say.appendChild(p);
}

// ---- what a scene is built from ----
const UNITLESS = { opacity: 1, zIndex: 1, fontWeight: 1, lineHeight: 0 };
function css(e, st) {
  for (const k in st) {
    const v = st[k];
    if (k === 'x') e.style.left = v + 'px'; else if (k === 'y') e.style.top = v + 'px';
    else if (k === 'w') e.style.width = v + 'px'; else if (k === 'h') e.style.height = v + 'px';
    else if (k === 'size') e.style.fontSize = v + 'px';
    else if (k === 'show' || k === 'cls' || k === 'ax' || k === 'ay') continue;
    else e.style[k] = typeof v === 'number' && !UNITLESS[k] ? v + 'px' : v;
  }
  if (st.ax != null) e.style.left = (st.x - st.ax * e.offsetWidth) + 'px';
  if (st.ay != null) e.style.top = (st.y - st.ay * e.offsetHeight) + 'px';
}
function makeCtx(B, parent, extra) {
  const root = document.createElement('div');
  root.className = 'sc-g' + (extra ? ' ' + extra : '');
  parent.appendChild(root);
  const mkSvg = cls => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', cls); s.setAttribute('viewBox', '0 0 1280 656');
    s.setAttribute('width', 1280); s.setAttribute('height', 656); s.setAttribute('aria-hidden', 'true'); root.appendChild(s); return s; };
  const svg = mkSvg('sc-svg');
  const S = { B, root, svg, D: window.C06, F, K, nodes: [root] };
  S.group = cls => makeCtx(B, root, cls);
  S.el = (tag, cls, html, st) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls; if (html != null) e.innerHTML = html;
    root.insertBefore(e, S._top || null); if (st) css(e, st);
    e.style.opacity = st && st.show ? 1 : 0;
    return e;
  };
  S.div = (cls, html, st) => S.el('div', cls, html, st);
  S.txt = (html, st = {}) => S.el('div', 'nw ' + (st.cls || 't24'), mathify(html), st);
  S.num = (v, fmt, st = {}) => { const e = S.el('div', 'nw num ' + (st.cls || 't24'), (fmt || F.f2)(v), st); e._v = v; return e; };
  S.tex = (tex, st = {}) => S.el('div', 'tex ' + (st.cls || ''), K(tex, st.display), st);
  S.chip = (word, st = {}) => S.el('div', 'tok ' + (st.cls || ''), word, st);
  S.box = (html, st = {}) => S.el('div', 'bx ' + (st.cls || ''), `<span>${mathify(html)}</span>`, st);
  // a second drawing layer above the HTML elements, for marks that lie over them
  S.over = () => { if (!S._top) { S._top = mkSvg('sc-svg sc-over'); } return S._top; };
  S.svgEl = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; };
  const hid = (e, o) => { e.style.opacity = o && o.show ? 1 : 0; return e; };
  // a dashed stroke gets no pathLength (it would scale the dashes); draw() lets it fade in
  const pl = cls => (/\bdash\b/.test(cls || '') ? {} : { pathLength: 1 });
  S.line = (x1, y1, x2, y2, cls, o) => hid(S.svgEl('line', { x1, y1, x2, y2, class: 'ln ' + (cls || ''), ...pl(cls) }, o && o.over ? S.over() : null), o);
  S.path = (d, cls, o) => hid(S.svgEl('path', { d, class: 'ln ' + (cls || ''), ...pl(cls) }, o && o.over ? S.over() : null), o);
  S.rect = (x, y, w, h, cls, o) => hid(S.svgEl('rect', { x, y, width: w, height: h, class: cls || '', pathLength: 1 }, o && o.over ? S.over() : null), o);
  S.circle = (cx, cy, r, cls, o) => hid(S.svgEl('circle', { cx, cy, r, class: cls || '' }, o && o.over ? S.over() : null), o);
  S.shape = (d, cls, o) => hid(S.svgEl('path', { d, class: cls || '' }, o && o.over ? S.over() : null), o);
  // an arrowhead at (x, y) pointing along ang (radians, screen)
  S.head = (x, y, ang, cls, size = 11, o) => {
    const ux = Math.cos(ang), uy = Math.sin(ang), px = -uy, py = ux, bx = x - ux * size, by = y - uy * size, hw = size * 0.46;
    return hid(S.svgEl('path', { d: `M${x} ${y}L${bx + px * hw} ${by + py * hw}L${bx - px * hw} ${by - py * hw}Z`, class: 'hd ' + (cls || '') }, o && o.over ? S.over() : null), o);
  };
  S.arrow = (x1, y1, x2, y2, cls, o = {}) => {
    const hs = o.head || 11, ang = Math.atan2(y2 - y1, x2 - x1);
    const line = S.line(x1, y1, x2 - Math.cos(ang) * hs * 0.7, y2 - Math.sin(ang) * hs * 0.7, cls, o), head = S.head(x2, y2, ang, cls, hs, o);
    return { line, head, nodes: [line, head] };
  };
  // a path through points with rounded corners; o.head puts an arrowhead at its end
  S.route = (pts, cls, o = {}) => {
    const r0 = o.r == null ? 12 : o.r, hs = o.head === true ? 11 : o.head || 0, n = pts.length;
    const P = pts.map(p => p.slice());
    const la = Math.atan2(P[n - 1][1] - P[n - 2][1], P[n - 1][0] - P[n - 2][0]);
    const end = P[n - 1].slice();
    if (hs) { P[n - 1][0] -= Math.cos(la) * hs * 0.7; P[n - 1][1] -= Math.sin(la) * hs * 0.7; }
    let d = `M${P[0][0]} ${P[0][1]}`;
    for (let i = 1; i < n - 1; i++) {
      const [x0, y0] = P[i - 1], [x1, y1] = P[i], [x2, y2] = P[i + 1], d1 = Math.hypot(x1 - x0, y1 - y0), d2 = Math.hypot(x2 - x1, y2 - y1), r = Math.min(r0, d1 / 2, d2 / 2);
      d += `L${x1 - (x1 - x0) / d1 * r} ${y1 - (y1 - y0) / d1 * r}Q${x1} ${y1} ${x1 + (x2 - x1) / d2 * r} ${y1 + (y2 - y1) / d2 * r}`;
    }
    d += `L${P[n - 1][0]} ${P[n - 1][1]}`;
    const line = S.path(d, cls, o), nodes = [line];
    let head = null;
    if (hs) { head = S.head(end[0], end[1], la, cls, hs, o); nodes.push(head); }
    return { line, head, nodes };
  };
  // a square bracket along one side of a rectangle: side 'b' (below), 't', 'l' or 'r'; tick is its depth
  S.bracket = (x1, y1, x2, y2, cls, o = {}) => {
    const k = o.tick == null ? 8 : o.tick, horiz = y1 === y2;
    const d = horiz ? `M${x1} ${y1 - k}V${y1}H${x2}V${y2 - k}` : `M${x1 - k} ${y1}H${x1}V${y2}H${x2 - k}`;
    return S.path(d, cls || 'q', o);
  };
  // a row of square cells, the picture of one row of numbers; vals puts a number in each cell
  S.cells = (o) => {
    const n = o.n || o.vals.length, cw = o.cw || 24, ch = o.ch || cw, gap = o.gap == null ? 3 : o.gap;
    const w = n * cw + (n - 1) * gap + (o.dots ? gap + (o.dotw || 26) : 0);
    const el = S.div('cells ' + (o.cls || ''), '', { x: o.x, y: o.y, w, h: ch, gap, show: o.show });
    const cells = [];
    for (let i = 0; i < n; i++) {
      const c = document.createElement('span'); c.className = 'cell'; c.style.width = cw + 'px'; c.style.height = ch + 'px';
      if (o.vals) c.textContent = typeof o.vals[i] === 'number' ? (o.fmt || F.g)(o.vals[i]) : o.vals[i];
      el.appendChild(c); cells.push(c);
    }
    if (o.dots) { const c = document.createElement('span'); c.className = 'dots'; c.style.width = (o.dotw || 26) + 'px'; c.textContent = '…'; el.appendChild(c); }
    return { el, cells, nodes: [el], x: o.x, y: o.y, w, h: ch };
  };
  // a probability distribution drawn as a strip of length 1 cut into segments: segs = [{ p, t, cls }]
  S.strip = (o) => {
    const el = S.div('strip ' + (o.cls || ''), '', { x: o.x, y: o.y, w: o.w, h: o.h || 40, show: o.show });
    let acc = 0;
    const segs = o.segs.map(s => {
      const e = document.createElement('span'); e.className = 'seg ' + (s.cls || ''); e.style.width = (s.p * o.w) + 'px';
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = s.t || ''; lab.style.opacity = o.labels === false ? 0 : 1; if (s.t) e.appendChild(lab);
      el.appendChild(e);
      const r = { el: e, lab, p: s.p, t: s.t, x0: o.x + acc * o.w, x1: o.x + (acc + s.p) * o.w, mid: o.x + (acc + s.p / 2) * o.w };
      acc += s.p; return r;
    });
    return { el, segs, labs: segs.map(s => s.lab), nodes: [el], x: o.x, y: o.y, w: o.w, h: o.h || 40, seg: t => segs.find(s => s.t === t) };
  };
  S.hideAll = (...els) => flat(els).forEach(e => { e.style.opacity = 0; });
  S.showAll = (...els) => flat(els).forEach(e => { e.style.opacity = 1; });
  return S;
}

// ---- the deck ----
const defs = {}, boards = [];
let cur = null;
function mountAll() {
  document.querySelectorAll('.reveal .slides section[data-scene]').forEach(sec => {
    const def = defs[sec.dataset.scene];
    if (!def) { console.error('[scene] no scene ' + sec.dataset.scene); return; }
    sec.classList.add('sc');
    const root = document.createElement('div'); root.className = 'sc-root'; sec.appendChild(root);
    const say = document.createElement('div'); say.className = 'sc-say'; sec.appendChild(say);
    for (let i = 0; i < def.steps.length - 1; i++) {
      const f = document.createElement('span'); f.className = 'fragment sc-f'; f.dataset.fragmentIndex = i; sec.appendChild(f);
    }
    const B = { sec, def, root, say, sayKey: null, b: -1, ctx: null, refs: null };
    sec._scene = B; boards.push(B);
  });
}
function fresh(B) {
  B.root.innerHTML = ''; B.say.innerHTML = ''; B.sayKey = null;
  live = B;
  B.ctx = makeCtx(B, B.root);
  B.refs = (B.def.build && B.def.build(B.ctx)) || {};
  B.b = -1;
}
const tlOf = (B, j) => { live = B; const t = new Timeline(B); B.def.steps[j](t, B.refs, B.ctx); return t; };
// the scene as it stands at the end of build b
function showAt(B, b) {
  finish();
  setInstant(B, true);
  try { fresh(B); for (let j = 0; j <= b; j++) runInstant(tlOf(B, j)); }
  catch (e) { console.error('[scene] ' + B.def.id + ' build ' + b, e); errors.push(B.def.id + '#' + b + ': ' + e.message); }
  setInstant(B, false);
  B.b = b;
}
// play build b; the scene stands at the end of build b - 1
function playAt(B, b) {
  finish();
  if (STILL) { showAt(B, b); return; }
  try {
    if (b === 0) { setInstant(B, true); fresh(B); setInstant(B, false); }
    live = B;
    play(tlOf(B, b));
  } catch (e) { console.error('[scene] ' + B.def.id + ' build ' + b, e); errors.push(B.def.id + '#' + b + ': ' + e.message); }
  B.b = b;
}
const errors = [];
function sync() {
  const sec = Reveal.getCurrentSlide(), B = sec && sec._scene;
  if (cur && cur !== B) { finish(); cur = null; }
  if (!B) return;
  const f = Reveal.getIndices().f, b = clamp(f == null || f < 0 ? 0 : f + 1, 0, B.def.steps.length - 1);
  if (cur !== B) { cur = B; if (b === 0) playAt(B, 0); else showAt(B, b); return; }
  if (b === B.b) return;
  if (b === B.b + 1) playAt(B, b); else showAt(B, b);
}
let queued = false;
function queue() { if (queued) return; queued = true; Promise.resolve().then(() => { queued = false; sync(); }); }

const FACES = ['300 42px "IBM Plex Sans"', '400 28px "IBM Plex Sans"', '600 28px "IBM Plex Sans"', 'italic 400 28px "IBM Plex Sans"', '400 24px "IBM Plex Mono"', '600 24px "IBM Plex Mono"',
  '400 30px KaTeX_Main', '700 30px KaTeX_Main', 'italic 400 30px KaTeX_Main', 'italic 400 30px KaTeX_Math', '400 30px KaTeX_AMS',
  '400 30px KaTeX_Size1', '400 30px KaTeX_Size2', '400 30px KaTeX_Size3', '400 30px KaTeX_Size4'];
function start() {
  mountAll();                                                       // before Reveal.initialize, so that the fragments are counted
  document.addEventListener('DOMContentLoaded', () => {
    const ready = new Promise(res => (Reveal.isReady() ? res() : Reveal.on('ready', res)));
    const fonts = Promise.race([Promise.all(FACES.map(f => document.fonts.load(f).catch(() => 0))), new Promise(r => setTimeout(r, 3000))]);
    Promise.all([ready, fonts]).then(() => {
      if (PRINT) {                                                  // the PDF: every scene at its last build
        const pages = () => document.querySelectorAll('.pdf-page').length >= document.querySelectorAll('.reveal .slides section').length;
        const all = () => { boards.forEach(B => showAt(B, B.def.steps.length - 1)); document.documentElement.dataset.scenes = 'ready'; };
        const wait = () => (pages() ? all() : setTimeout(wait, 50));
        wait();
        return;
      }
      ['slidechanged', 'fragmentshown', 'fragmenthidden', 'overviewhidden'].forEach(e => Reveal.on(e, queue));
      Reveal.addKeyBinding({ keyCode: 82, key: 'R', description: 'Play this build again' }, () => { if (cur && cur.b >= 0) { const b = cur.b; if (b === 0) playAt(cur, 0); else { showAt(cur, b - 1); playAt(cur, b); } } });
      sync();
      document.documentElement.dataset.scenes = 'ready';
    });
  });
}
// every build of every scene, for the check script: returns the errors
function selfTest() {
  errors.length = 0;
  boards.forEach(B => { for (let b = 0; b < B.def.steps.length; b++) showAt(B, b); });
  cur = null; sync();
  return errors.slice();
}
return { add: (id, def) => { def.id = id; defs[id] = def; return def; }, start, selfTest, boards, errors, F, K, EASE, lerp, clamp, setNum, still: STILL,
  busy: () => !!active };
})();
