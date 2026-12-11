// Fly Brain web app: Apple-style motion layer. Runs beside the original app bundle and never changes its logic.
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.22,1,.36,1)';
  const SPRING = 'cubic-bezier(.34,1.36,.64,1)';
  const NAMES = { mujoco: 'MuJoCo', flyvis: 'FlyVis', malecns: 'MaleCNS', fps: 'FPS', cns: 'CNS', gpu: 'GPU', f8: 'F8', id: 'ID', undertale: 'UNDERTALE', deltarune: 'DELTARUNE' };

  // ALL-CAPS labels from the original bundle become sentence case, the way Apple writes them.
  const sentence = (s) => {
    if (!s || s !== s.toUpperCase() || !/[A-Z]{3}/.test(s)) return s;
    return s.toLowerCase()
      .replace(/(^\s*|[.!?]\s+)([a-z])/g, (m, a, b) => a + b.toUpperCase())
      .replace(/\bfly brain\b/gi, 'Fly Brain')
      .replace(/\b[a-z0-9]+\b/g, (w) => NAMES[w] || w)
      .replace(/\bi\b/g, 'I');
  };
  const CASE_SEL = '.eyebrow,.side-label,.metrics small,.run-panel>label,.badge,.brand span,.brand small,footer>span,.breadcrumb';
  const fixCase = (root) => {
    root.querySelectorAll(CASE_SEL).forEach((el) => {
      for (const n of el.childNodes) {
        if (n.nodeType === 3) { const t = sentence(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
      }
    });
  };

  const rise = (els, base = 0, step = 55) => {
    if (RM) return;
    [...els].slice(0, 12).forEach((el, i) => el.animate(
      [{ opacity: 0, transform: 'translateY(18px) scale(.985)' }, { opacity: 1, transform: 'none' }],
      { duration: 700, easing: EASE, delay: base + i * step, fill: 'backwards' }));
  };
  const pop = (el) => {
    if (RM || !el) return;
    el.animate([{ transform: 'scale(.92)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: SPRING });
  };

  function init(app) {
    const sidebar = app.querySelector('.sidebar');
    const nav = sidebar && sidebar.querySelector('nav');

    fixCase(app);
    new MutationObserver((ms) => {
      for (const m of ms) {
        const el = m.target.nodeType === 3 ? m.target.parentElement : m.target;
        if (el && el.closest && el.closest(CASE_SEL)) fixCase(el.closest(CASE_SEL).parentElement || el);
      }
    }).observe(app, { subtree: true, childList: true, characterData: true });

    // Sliding highlight behind the active sidebar item
    if (nav) {
      const pill = document.createElement('div');
      pill.className = 'ab-pill';
      sidebar.appendChild(pill);
      nav.classList.add('has-pill');
      const place = (instant) => {
        const a = nav.querySelector('.nav-item.active');
        if (!a) { pill.style.opacity = '0'; return; }
        const top = a.getBoundingClientRect().top - sidebar.getBoundingClientRect().top + sidebar.scrollTop;
        pill.style.opacity = '1';
        if (instant) pill.style.transition = 'none';
        pill.style.height = a.offsetHeight + 'px';
        pill.style.transform = `translateY(${top}px)`;
        if (instant) { pill.offsetHeight; pill.style.transition = ''; }
      };
      place(true);
      new MutationObserver(() => place(false)).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
      const ro = new ResizeObserver(() => place(true));
      ro.observe(sidebar);
    }

    // Panels glide in when you switch sections
    const panels = app.querySelectorAll('.tab-panel');
    const pio = new MutationObserver((ms) => {
      for (const m of ms) if (!m.target.hidden) rise(m.target.querySelectorAll('.card, .account-heading'));
    });
    panels.forEach((p) => pio.observe(p, { attributes: true, attributeFilter: ['hidden'] }));

    // Page title and status changes animate rather than snap
    const watchText = (el, fn) => el && new MutationObserver(() => fn(el)).observe(el, { childList: true, characterData: true, subtree: true });
    watchText(app.querySelector('#page-title'), (el) => !RM && el.animate(
      [{ opacity: 0, transform: 'translateY(6px)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
      { duration: 450, easing: EASE }));
    let lastBadge = '';
    watchText(app.querySelector('#engine-badge'), (el) => {
      const t = el.textContent.toLowerCase();
      if (t !== lastBadge) { lastBadge = t; pop(el); }
    });
    let lastBanner = '';
    watchText(app.querySelector('#banner'), (el) => {
      if (el.textContent === lastBanner) return;
      lastBanner = el.textContent;
      !RM && el.animate([{ opacity: .3, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE });
    });

    // First paint: sidebar slides in, then the page builds up top to bottom
    if (!RM) {
      sidebar && sidebar.animate([{ opacity: 0, transform: 'translateX(-18px)' }, { opacity: 1, transform: 'none' }], { duration: 800, easing: EASE });
      rise(app.querySelectorAll('header, .hero > *, #banner, .metrics > div'), 80, 70);
      const open = app.querySelector('.tab-panel:not([hidden])');
      if (open) rise(open.querySelectorAll('.card'), 420, 70);
    }
  }

  const app = document.getElementById('app');
  if (!app) return;
  if (app.querySelector('.sidebar')) init(app);
  else {
    const wait = new MutationObserver(() => {
      if (app.querySelector('.sidebar')) { wait.disconnect(); requestAnimationFrame(() => init(app)); }
    });
    wait.observe(app, { childList: true, subtree: true });
  }
})();
