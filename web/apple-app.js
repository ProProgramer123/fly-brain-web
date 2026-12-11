// Motion layer for the Apple skin: app switcher, load reveal, scroll reveals. Runs after the page parses (defer).
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // App switcher with a sliding highlight pill.
  const pages = [['Fly Brain', '/', 'home'], ['Connectome', '/app/'], ['Arena', '/app/arena.html'], ['Body', '/app/fly.html'], ['Structures', '/app/structures.html'], ['Textbook', '/app/textbook/']];
  const path = location.pathname.replace(/index\.html$/, '');
  const nav = document.createElement('nav');
  nav.className = 'ab-switch';
  nav.setAttribute('aria-label', 'Fly Brain apps');
  const pill = document.createElement('span');
  pill.className = 'ab-pill';
  nav.append(pill);
  for (const [label, href, cls] of pages) {
    const a = document.createElement('a');
    a.href = href; a.textContent = label;
    if (cls) a.className = cls;
    if (!cls && path === href) a.setAttribute('aria-current', 'page');
    nav.append(a);
  }
  document.body.append(nav);
  const current = nav.querySelector('[aria-current]');
  const place = el => {
    if (!el) { pill.style.opacity = 0; return; }
    pill.style.opacity = 1;
    pill.style.left = el.offsetLeft + 'px';
    pill.style.width = el.offsetWidth + 'px';
  };
  requestAnimationFrame(() => { place(current); current?.scrollIntoView({ inline: 'center', block: 'nearest' }); });
  nav.addEventListener('pointerover', e => { if (e.target.tagName === 'A') place(e.target); });
  nav.addEventListener('pointerleave', () => place(current));
  nav.addEventListener('focusin', e => place(e.target));
  addEventListener('resize', () => place(current));

  // Reveal: when the page's loading screen goes away, fade a copy of it out and slide the panels in.
  const live = () => root.classList.add('ab-live');
  const loading = document.getElementById('loading');
  if (!loading) live();
  else {
    const veil = () => {
      if (!reduce) {
        const ghost = loading.cloneNode(true);
        ghost.querySelectorAll('[id]').forEach(e => e.removeAttribute('id')); // keep #loading's look, free the inner ids
        ghost.classList.add('ab-veil');
        ghost.addEventListener('animationend', () => ghost.remove());
        document.body.append(ghost);
      }
      live();
    };
    // main.js and arena.js remove it; fly.js adds .done (which already fades it).
    new MutationObserver((_, mo) => {
      if (!loading.isConnected) { mo.disconnect(); veil(); }
      else if (loading.classList.contains('done')) { mo.disconnect(); live(); }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  // Structures page: cards rise in as they scroll into view (cards are rendered later by the page's script).
  if (document.getElementById('main') && 'IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('ab-v'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    const watch = () => document.querySelectorAll('section.card:not(.ab-r)').forEach(c => { c.classList.add('ab-r'); io.observe(c); });
    watch();
    new MutationObserver(watch).observe(document.getElementById('main'), { childList: true, subtree: true });
  }
})();
