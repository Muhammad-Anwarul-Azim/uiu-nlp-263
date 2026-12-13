// Slide grid: every slide of the deck as a card (its number and its title), grouped by section, for going back or
// ahead quickly. Loaded by theme/components.html, so every deck has it (theme/README.md, section 10).
// Open with the small button in the footer band, at the bottom right of the slide, or with the key G.
// Close with Esc, G, the button again or "Close"; the deck then stands where it stood.
// Click a card, or move with the arrow keys and press Enter, to go to that slide at its first build.
// A slide whose data-section differs from the section before starts a section, as in the footer; the name of the
// section stands above its cards. Slides before the first section form a group without a name.
// The card of a section (divider) slide has its number in Purple 70; the card of the current slide has a Blue 60 bar.
// While the grid is open it takes every key, so neither reveal.js nor a board (P, R, the arrows) acts behind it.
// Numbers follow Reveal.getSlides(), from 1, as the footer does. Not in print and not with ?print-pdf.
// The styles are in this file, with the theme's tokens as variables, so that a deck rendered before a change of
// the theme still shows the grid correctly.
(function () {
  if (window.__slidegrid) return;   // a deck may also name this file in its own YAML: it runs once
  window.__slidegrid = true;
  var CSS = `
#sg-btn { position: absolute; right: 18px; bottom: 15px; width: 28px; height: 28px; padding: 0; margin: 0; z-index: 30;
  display: grid; grid-template-columns: repeat(3, 5px); grid-auto-rows: 5px; gap: 2px; place-content: center;
  background: transparent; border: 1px solid transparent; border-radius: 0; cursor: pointer; pointer-events: auto; opacity: 0.5; }
#sg-btn i { display: block; background: var(--text-helper, #6F6F6F); }
#sg-btn:hover { opacity: 1; border-color: var(--border-subtle, #E0E0E0); }
#sg-btn:hover i { background: var(--interactive, #0F62FE); }
#sg-btn:focus-visible { outline: 2px solid var(--focus, #0F62FE); outline-offset: -2px; opacity: 1; }
#sg-btn.sg-dark i { background: var(--dark-text-helper, #A8A8A8); }
#sg-btn.sg-dark:hover { border-color: var(--dark-border, #393939); }
#sg-btn.sg-dark:hover i { background: var(--dark-interactive, #4589FF); }
#sg { position: fixed; inset: 0; z-index: 1000; display: none; flex-direction: column; background: var(--background, #FFFFFF);
  font-family: var(--sans, "IBM Plex Sans", sans-serif); color: var(--text-primary, #161616); -webkit-font-smoothing: antialiased; text-align: left; }
#sg.sg-open { display: flex; }
#sg header { display: flex; align-items: center; justify-content: space-between; flex: none; height: 64px; padding: 0 48px;
  border-bottom: 1px solid var(--border-subtle, #E0E0E0); }
#sg h2 { margin: 0; font-size: 28px; line-height: 36px; font-weight: var(--weight-light, 300); color: inherit; }
#sg .sg-close { font: inherit; font-size: 22px; line-height: 30px; padding: 8px 16px; margin-right: -16px; background: none; border: none;
  border-radius: 0; color: var(--interactive, #0F62FE); cursor: pointer; }
#sg .sg-close:hover { background: var(--layer-01, #F4F4F4); }
#sg .sg-close:focus-visible { outline: 2px solid var(--focus, #0F62FE); outline-offset: -2px; }
#sg .sg-body { flex: 1; overflow-y: auto; padding: 32px 48px 48px; }
#sg .sg-group { max-width: 1600px; margin: 0 auto 32px; }
#sg .sg-group:last-child { margin-bottom: 0; }
#sg h3 { margin: 0 0 16px; padding-top: 12px; border-top: 1px solid var(--border-subtle, #E0E0E0); font-size: 22px; line-height: 28px;
  font-weight: var(--weight-semibold, 600); color: inherit; letter-spacing: 0; text-transform: none; }
#sg ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
#sg li { margin: 0; padding: 0; }
#sg li::before { content: none; }
#sg .sg-card { display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; width: 100%; height: 148px;
  padding: 12px 16px 16px; text-align: left; font: inherit; color: inherit; background: var(--background, #FFFFFF);
  border: 1px solid var(--border-subtle, #E0E0E0); border-radius: 0; cursor: pointer; }
#sg .sg-card:hover { background: var(--layer-01, #F4F4F4); }
#sg .sg-card:focus { outline: none; }
#sg .sg-card:focus-visible, #sg .sg-card.sg-sel { outline: 2px solid var(--focus, #0F62FE); outline-offset: -2px; }
#sg .sg-card.sg-now { box-shadow: inset 0 4px 0 var(--interactive, #0F62FE); }
#sg .sg-no { font-size: 32px; line-height: 40px; font-weight: var(--weight-light, 300); font-variant-numeric: tabular-nums; color: var(--text-secondary, #525252); }
#sg .sg-card.sg-section .sg-no { color: var(--topic-1, #6929C4); font-weight: var(--weight-regular, 400); }
#sg .sg-title { font-size: 22px; line-height: 28px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; }
html.print-pdf #sg-btn, html.print-pdf #sg, .reveal.overview #sg-btn { display: none !important; }
@media print { #sg-btn, #sg { display: none !important; } }
`;

  function start() {
    if (/print-pdf/i.test(location.search) || document.documentElement.classList.contains('print-pdf')) return;
    var style = document.createElement('style'); style.id = 'sg-style'; style.textContent = CSS; document.head.appendChild(style);

    // the button sits in the slide's own coordinates, in the footer band right of the slide number, so it scales with
    // the slide; it is no child of a slide and takes no room, so no slide's layout changes
    var btn = document.createElement('button');
    btn.id = 'sg-btn'; btn.type = 'button'; btn.title = 'All slides (G)'; btn.setAttribute('aria-label', 'All slides');
    btn.innerHTML = new Array(10).join('<i></i>');
    document.querySelector('.reveal .slides').appendChild(btn);

    var panel = document.createElement('div');
    panel.id = 'sg'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'All slides');
    panel.innerHTML = '<header><h2></h2><button type="button" class="sg-close">Close</button></header><div class="sg-body"></div>';
    panel.querySelector('h2').textContent = document.title || 'Slides';
    document.body.appendChild(panel);
    var body = panel.querySelector('.sg-body'), cards = [], sel = 0, open = false;

    function isDark(s) { return s.classList.contains('dark') || s.classList.contains('has-dark-background'); }
    function isSection(s) { return s.classList.contains('divider'); }
    function title(s, i) {
      var h = s.querySelector('h1, h2, h3');
      if (!h) return document.createTextNode(s.dataset.section || ('Slide ' + (i + 1)));
      var c = h.cloneNode(true);
      c.querySelectorAll('.katex-mathml, script, style').forEach(function (e) { e.remove(); });
      var span = document.createElement('span'); span.innerHTML = c.innerHTML; return span;
    }
    function build() {
      // built on each opening, so titles carry their typeset maths and the list follows any change to the deck
      body.textContent = ''; cards = [];
      var list = null, last = null;
      function group(name) {
        last = name;
        var g = document.createElement('section'); g.className = 'sg-group';
        if (name) { var h = document.createElement('h3'); h.textContent = name; g.appendChild(h); g.dataset.section = name; }
        list = document.createElement('ol'); g.appendChild(list); body.appendChild(g);
      }
      Reveal.getSlides().forEach(function (s, i) {
        if (!list || (s.dataset.section && s.dataset.section !== last)) group(s.dataset.section || '');   // a section begins where its name changes
        var li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.className = 'sg-card' + (isSection(s) ? ' sg-section' : ''); b.dataset.i = i;
        var no = document.createElement('span'); no.className = 'sg-no'; no.textContent = i + 1;
        var t = document.createElement('span'); t.className = 'sg-title'; t.appendChild(title(s, i));
        b.appendChild(no); b.appendChild(t); li.appendChild(b); list.appendChild(li); cards.push(b);
        b.addEventListener('click', function () { go(i); });
      });
    }
    function current() { return Reveal.getSlides().indexOf(Reveal.getCurrentSlide()); }
    function select(i) {
      if (cards[sel]) cards[sel].classList.remove('sg-sel');
      sel = Math.max(0, Math.min(cards.length - 1, i));
      cards[sel].classList.add('sg-sel'); cards[sel].focus({ preventScroll: true });
      cards[sel].scrollIntoView({ block: 'nearest' });
    }
    function show() {
      build(); var now = current();
      if (cards[now]) cards[now].classList.add('sg-now');
      panel.classList.add('sg-open'); open = true; body.scrollTop = 0; select(now);
    }
    function hide() { panel.classList.remove('sg-open'); open = false; btn.blur(); if (document.activeElement && panel.contains(document.activeElement)) document.activeElement.blur(); }
    function go(i) {
      var s = Reveal.getSlides()[i], ix = Reveal.getIndices(s);
      hide(); Reveal.slide(ix.h, ix.v, -1);
    }
    // the card above or below: the nearest card of the next row, also across two sections
    function vertical(dir) {
      var r = cards[sel].getBoundingClientRect(), best = -1, bd = Infinity, row = null;
      for (var i = sel + dir; i >= 0 && i < cards.length; i += dir) {
        var q = cards[i].getBoundingClientRect();
        if (Math.abs(q.top - r.top) < 2) continue;
        if (row === null) row = q.top;
        if (Math.abs(q.top - row) > 2) break;
        var d = Math.abs(q.left - r.left);
        if (d < bd) { bd = d; best = i; }
      }
      return best < 0 ? sel : best;
    }

    btn.addEventListener('click', function (e) { e.stopPropagation(); open ? hide() : show(); });
    panel.querySelector('.sg-close').addEventListener('click', hide);
    // while the grid is open it takes every key, so neither reveal.js nor a board's own keys (P, R) act behind it
    window.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (!open) {
        if (!typing && (e.key === 'g' || e.key === 'G') && !Reveal.isOverview()) { e.preventDefault(); e.stopImmediatePropagation(); show(); }
        return;
      }
      e.stopImmediatePropagation();
      var k = e.key;
      if (k === 'Escape' || k === 'g' || k === 'G') { e.preventDefault(); hide(); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); go(sel); }
      else if (k === 'ArrowRight') { e.preventDefault(); select(sel + 1); }
      else if (k === 'ArrowLeft') { e.preventDefault(); select(sel - 1); }
      else if (k === 'ArrowDown') { e.preventDefault(); select(vertical(1)); }
      else if (k === 'ArrowUp') { e.preventDefault(); select(vertical(-1)); }
      else if (k === 'Home') { e.preventDefault(); select(0); }
      else if (k === 'End') { e.preventDefault(); select(cards.length - 1); }
      else if (k !== 'Tab') e.preventDefault();
    }, true);
    ['keyup', 'keypress'].forEach(function (type) { window.addEventListener(type, function (e) { if (open) e.stopImmediatePropagation(); }, true); });

    function tone() { var s = Reveal.getCurrentSlide(); btn.classList.toggle('sg-dark', !!s && isDark(s)); }
    Reveal.on('slidechanged', tone); tone();
  }

  function whenReady() { if (Reveal.isReady()) start(); else Reveal.on('ready', start); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', whenReady); else whenReady();
})();
