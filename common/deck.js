/* Horizontal slide deck: prev/next buttons, arrow keys, counter, and
   localStorage for any textarea/input carrying data-save="key".
   Marks the AU complete (CMI5) when the last slide is reached. */
(function () {
  const deck = document.getElementById('deck');
  if (!deck) return;
  const slides = [...deck.children];
  const pos = document.getElementById('pos');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let idx = 0;
  let moving = false;

  const label = () => {
    pos.textContent = `${idx + 1} / ${slides.length}`;
    if (idx === slides.length - 1 && window.CMI5) CMI5.complete();
  };
  const go = i => {
    idx = Math.max(0, Math.min(slides.length - 1, i));
    moving = true;
    label();
    deck.scrollTo({ left: idx * deck.clientWidth, behavior: reduced ? 'auto' : 'smooth' });
  };
  const sync = () => {
    if (moving) {
      if (Math.abs(deck.scrollLeft - idx * deck.clientWidth) < 4) moving = false;
      return;
    }
    idx = Math.round(deck.scrollLeft / deck.clientWidth);
    label();
  };

  document.getElementById('prev').addEventListener('click', () => go(idx - 1));
  document.getElementById('next').addEventListener('click', () => go(idx + 1));
  deck.addEventListener('pointerdown', () => { moving = false; });
  deck.addEventListener('wheel', () => { moving = false; }, { passive: true });
  deck.addEventListener('scroll', () => { clearTimeout(deck.t); deck.t = setTimeout(sync, 150); });
  addEventListener('keydown', e => {
    if (e.target.matches('textarea, input, select')) return;
    if (e.key === 'ArrowRight') go(idx + 1);
    if (e.key === 'ArrowLeft') go(idx - 1);
  });

  document.querySelectorAll('[data-save]').forEach(el => {
    const key = el.dataset.save;
    try { el.value = localStorage.getItem(key) || ''; } catch (e) { /* storage blocked */ }
    el.addEventListener('input', () => { try { localStorage.setItem(key, el.value); } catch (e) { /* storage blocked */ } });
  });
  label();
})();
