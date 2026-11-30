// Mid-term review decks of CSE 2213 (2026-11-30): the slide engine. No library but KaTeX.
// Keys: right arrow, space or page down shows the next step, then the next slide; left arrow or
// page up goes back; O opens the overview; Home and End jump. Typing in an input box never moves
// the deck. A window narrower than 768 px shows every slide and every step as one scrolling page.
// Events: a slide gets 'enter' when it becomes current; a step gets 'reveal' when it is shown
// and 'hide' when it is taken back. Deck scripts listen to these to drive their widgets.
(function () {
  const deck = document.getElementById('deck');
  const slides = Array.from(deck.querySelectorAll(':scope > .slide'));
  let cur = 0;

  // frame
  const bar = document.createElement('div'); bar.id = 'bar';
  const count = document.createElement('div'); count.id = 'count';
  const hint = document.createElement('div'); hint.id = 'hint';
  hint.textContent = 'Space: next  ·  Left arrow: back  ·  O: all slides';
  const ov = document.createElement('div'); ov.id = 'overview';
  ov.innerHTML = '<h3>All slides. Press O or Esc to close.</h3><ol></ol>';
  document.body.append(bar, count, hint, ov);
  const list = ov.querySelector('ol');
  slides.forEach((s, i) => {
    const li = document.createElement('li');
    const kind = s.querySelector('.eyebrow b');
    li.innerHTML = '<span>' + (i + 1) + (kind ? ' · ' + kind.textContent : '') + '</span>' +
      (s.dataset.title || (s.querySelector('h1') || {}).textContent || 'Slide');
    li.onclick = () => { closeOverview(); go(i, true); };
    list.append(li);
  });
  function openOverview() { ov.classList.add('open'); list.children[cur].classList.add('here'); }
  function closeOverview() { ov.classList.remove('open'); Array.from(list.children).forEach(l => l.classList.remove('here')); }

  const steps = s => Array.from(s.querySelectorAll('.step'));
  const narrow = () => window.innerWidth < 768;

  function show(el) { if (!el.classList.contains('on')) { el.classList.add('on'); el.dispatchEvent(new CustomEvent('reveal', { bubbles: true })); } }
  function hide(el) { if (el.classList.contains('on')) { el.classList.remove('on'); el.dispatchEvent(new CustomEvent('hide', { bubbles: true })); } }

  function go(i, full, backwards) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    slides[cur].classList.remove('current', 'back');
    cur = i;
    const s = slides[cur];
    steps(s).forEach(full ? show : hide);
        s.classList.add('current');
    s.dispatchEvent(new CustomEvent('enter'));
    bar.style.width = (100 * (cur + 1) / slides.length) + '%';
    count.textContent = (cur + 1) + ' / ' + slides.length;
    history.replaceState(null, '', '#' + (cur + 1));
  }
  function next() {
    const hidden = steps(slides[cur]).filter(e => !e.classList.contains('on'));
    if (hidden.length) show(hidden[0]); else if (cur < slides.length - 1) go(cur + 1, false);
  }
  function prev() {
    const shown = steps(slides[cur]).filter(e => e.classList.contains('on'));
    if (shown.length) hide(shown[shown.length - 1]); else if (cur > 0) go(cur - 1, true, true);
  }

  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (narrow()) return;
    const k = e.key;
    if (k === 'o' || k === 'O') { ov.classList.contains('open') ? closeOverview() : openOverview(); return; }
    if (k === 'Escape') { closeOverview(); return; }
    if (ov.classList.contains('open')) return;
    if (k === 'ArrowRight' || k === ' ' || k === 'PageDown' || k === 'ArrowDown') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'ArrowUp') { e.preventDefault(); prev(); }
    else if (k === 'Home') go(0, false);
    else if (k === 'End') go(slides.length - 1, true);
  });
  // buttons inside a slide must not keep the focus, or the space key would press them again
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });

  // "Predict first": a .vote holds buttons; the button with data-right is the answer. A step with
  // data-vote="ID" shows the answer when it is revealed.
  document.querySelectorAll('.vote').forEach(v => {
    v.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
      v.querySelectorAll('button').forEach(x => x.classList.remove('picked')); b.classList.add('picked');
    }));
  });
  deck.addEventListener('reveal', e => { const id = e.target.dataset.vote; if (id) document.getElementById(id).classList.add('revealed'); });
  deck.addEventListener('hide', e => { const id = e.target.dataset.vote; if (id) document.getElementById(id).classList.remove('revealed'); });

  function fit() {
    document.body.classList.toggle('narrow', narrow());
    if (narrow()) { deck.style.transform = 'none'; slides.forEach(s => steps(s).forEach(show)); return; }
    const k = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    deck.style.transform = 'translate(-50%, -50%) scale(' + k + ')';
  }
  window.addEventListener('resize', fit);

  window.Review = { go, next, prev, slides, get current() { return cur; } };

  function start() {
    if (window.renderMathInElement) renderMathInElement(deck, {
      delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\(', right: '\\)', display: false }],
      throwOnError: false });
    fit();
    const n = parseInt(location.hash.slice(1), 10);
    go(isNaN(n) ? 0 : n - 1, false);
    slides.forEach((s, i) => { if (i !== cur) s.dispatchEvent(new CustomEvent('enter')); });   // let widgets draw once
    slides[cur].dispatchEvent(new CustomEvent('enter'));
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
})();
