/* Saber landing page. Classification: PUBLIC once reviewed.
   Progressive enhancement only: without this script the page shows every mockup in its final state. */

/* Link destinations. null keeps the placeholder href in index.html (an in-page anchor).
   Fill these in once the Chrome Web Store listing, the docs and a contact channel exist. */
const LINKS = {
  get: 'https://chromewebstore.google.com/detail/saber-smart-browser-recor/ggnenepbihagpgdekeinigpfcaelnjja', // the live Chrome Web Store listing (also set in the HTML, so it works without JS)
  docs: null,    // null keeps docs.html (shipped with this site); set a URL to send readers elsewhere
  contact: 'mailto:cs-saber@kantongstudio.com', // "Talk to the team"; also set in index.html so it works without JS
};

(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;

  /* ---------- Configurable links ---------- */
  document.querySelectorAll('[data-link]').forEach((a) => {
    const url = LINKS[a.dataset.link];
    if (!url) return;
    a.href = url;
    if (/^https?:/i.test(url)) a.rel = 'noopener';
  });

  /* ---------- "Available from" in the hero form: {{today+7d}} in D MMM YYYY ---------- */
  const due = document.querySelector('.js-due');
  if (due) {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    due.textContent = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /* ---------- Sticky nav ---------- */
  const nav = document.querySelector('.nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Debugger run log filters ---------- */
  const logButtons = [...document.querySelectorAll('[data-log-filter]')];
  const logLines = [...document.querySelectorAll('.rl-lines li[data-kind]')];
  const logEmpty = document.querySelector('.rl-lines .rl-empty');
  logButtons.forEach((b) => b.addEventListener('click', () => {
    const kind = b.dataset.logFilter;
    logButtons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    let shown = 0;
    logLines.forEach((li) => {
      const on = kind === 'all' || li.dataset.kind === kind;
      li.classList.toggle('is-hidden', !on);
      if (on) shown += 1;
    });
    if (logEmpty) logEmpty.hidden = shown > 0;
  }));

  if (!hasIO) return;

  /* ---------- Active section in the nav ---------- */
  const navLinks = [...document.querySelectorAll('.nav-center a')];
  const visible = new Map();
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => visible.set(e.target, e.isIntersecting ? e.intersectionRatio : 0));
    let best = null;
    let bestRatio = 0;
    visible.forEach((ratio, el) => { if (ratio > bestRatio) { best = el; bestRatio = ratio; } });
    const key = best ? best.dataset.section : null;
    navLinks.forEach((a) => {
      const on = a.dataset.nav === key;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }, { rootMargin: '-64px 0px -40% 0px', threshold: [0, .1, .25, .5, .75, 1] });
  document.querySelectorAll('[data-section]').forEach((s) => sectionObserver.observe(s));

  /* ---------- Reveal on scroll ---------- */
  if (!reduceMotion) {
    const targets = document.querySelectorAll('.block .sec-head, .play-guide, .play, .problem, .compare, .split-copy, .split-visual, .heal, .mini-feats, .debugger-fig, .feat-row, .canvas-fig, .ev-card, .sec-card, .sec-statement, .final-inner');
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        revealObserver.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    targets.forEach((el, i) => {
      el.classList.add('reveal');
      // Stagger siblings in the same grid a little.
      const idx = [...el.parentElement.children].indexOf(el);
      if (idx > 0 && idx < 6) el.style.transitionDelay = `${idx * 60}ms`;
      revealObserver.observe(el);
    });
  }

  /* ---------- Once-per-view helper ---------- */
  const onFirstView = (el, fn, threshold = .35) => {
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
    }, { threshold });
    io.observe(el);
  };

  /* ---------- Selector stability meters ---------- */
  const inspector = document.querySelector('.inspector');
  if (inspector && !reduceMotion) {
    inspector.classList.add('meters-armed');
    onFirstView(inspector, () => requestAnimationFrame(() => inspector.classList.remove('meters-armed')));
  }

  /* ---------- Self-heal: failed -> backup matched ---------- */
  const heal = document.querySelector('.heal');
  if (heal && !reduceMotion) {
    heal.dataset.heal = 'trying';
    onFirstView(heal, () => setTimeout(() => { heal.dataset.heal = 'healed'; }, 1500), .5);
  }

  /* ---------- Hero: record -> replay -> done ---------- */
  const demo = document.querySelector('.hero-demo');
  if (!demo || reduceMotion) return;

  const steps = [...demo.querySelectorAll('.step')];
  const total = steps.length;
  const bar = demo.querySelector('.js-bar');
  const count = demo.querySelector('.js-count');
  const fields = [...demo.querySelectorAll('[data-f]')];

  let inView = true;
  new IntersectionObserver((entries) => { inView = entries[0].isIntersecting; }, { threshold: .15 }).observe(demo);

  // Sleep that holds while the hero is off screen or the tab is hidden.
  const sleep = (ms) => new Promise((resolve) => {
    let left = ms;
    let last = performance.now();
    const tick = (now) => {
      if (inView && !document.hidden) left -= now - last;
      last = now;
      if (left <= 0) resolve(); else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const progress = (n) => {
    bar.style.width = `${(n / total) * 100}%`;
    count.textContent = String(n);
  };
  const target = (i) => {
    // Step 11 clicks the same button the form tags as step 10 in the page; map it.
    const f = i === 11 ? 10 : i;
    fields.forEach((el) => el.classList.toggle('is-target', Number(el.dataset.f) === f));
  };
  const clearMarks = () => steps.forEach((s) => s.classList.remove('is-ok', 'is-run', 'is-rec', 'is-hidden'));

  async function cycle() {
    // Record
    clearMarks();
    demo.dataset.state = 'record';
    steps.forEach((s) => s.classList.add('is-hidden'));
    progress(0);
    target(0);
    await sleep(700);
    for (let i = 0; i < total; i += 1) {
      steps.forEach((s) => s.classList.remove('is-rec'));
      steps[i].classList.remove('is-hidden');
      steps[i].classList.add('is-rec');
      target(i + 1);
      progress(i + 1);
      await sleep(i === 1 ? 300 : 520);
    }
    steps.forEach((s) => s.classList.remove('is-rec'));
    target(0);
    await sleep(900);

    // Replay
    demo.dataset.state = 'replay';
    progress(0);
    await sleep(500);
    for (let i = 0; i < total; i += 1) {
      steps[i].classList.add('is-run');
      target(i + 1);
      await sleep(steps[i].classList.contains('step-cp') ? 800 : 420);
      steps[i].classList.remove('is-run');
      steps[i].classList.add('is-ok');
      progress(i + 1);
    }
    target(0);

    // Done
    demo.dataset.state = 'done';
    await sleep(6000);
  }

  (async () => {
    // Show the finished state first so the hero never looks empty, then start.
    await sleep(1600);
    for (;;) await cycle();
  })();
})();
