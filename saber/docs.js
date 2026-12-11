/* Saber documentation. Classification: PUBLIC once reviewed.
   Progressive enhancement: without this script the page is one long, readable document with a working sidebar. */

/* Same link settings as site.js. null keeps the placeholder href. */
const LINKS = {
  get: 'https://chromewebstore.google.com/detail/saber-smart-browser-recor/ggnenepbihagpgdekeinigpfcaelnjja', // the live Chrome Web Store listing (also set in the HTML, so it works without JS)
};

(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');

  document.querySelectorAll('[data-link]').forEach((a) => {
    const url = LINKS[a.dataset.link];
    if (!url) return;
    a.href = url;
    if (/^https?:/i.test(url)) a.rel = 'noopener';
  });

  const sections = [...document.querySelectorAll('.doc-sec')];
  const sideLinks = [...document.querySelectorAll('.dside a[href^="#"]')];
  const linkFor = (id) => sideLinks.find((a) => a.getAttribute('href') === `#${id}`);
  const titleOf = (sec) => sec.querySelector('h1, h2').firstChild.textContent.trim();
  const crumbOf = (sec) => (sec.querySelector('.crumb') || { textContent: '' }).textContent.trim();

  /* ---------- Heading anchors ---------- */
  document.querySelectorAll('.prose h2[id], .prose h3[id]').forEach((h) => {
    const a = document.createElement('a');
    a.className = 'h-anchor';
    a.href = `#${h.id}`;
    a.textContent = '#';
    a.setAttribute('aria-label', `Link to "${h.textContent.trim()}"`);
    h.append(a);
  });

  /* ---------- "Next" link at the end of each section, in sidebar order ---------- */
  const order = sideLinks.map((a) => a.getAttribute('href').slice(1));
  sections.forEach((sec) => {
    const next = document.getElementById(order[order.indexOf(sec.id) + 1] || '');
    if (!next) return;
    const p = document.createElement('p');
    p.className = 'doc-next';
    const a = document.createElement('a');
    a.href = `#${next.id}`;
    const small = document.createElement('small');
    small.textContent = 'Next';
    const span = document.createElement('span');
    span.textContent = titleOf(next) + ' →';
    a.append(small, span);
    p.append(a);
    sec.append(p);
  });

  /* ---------- Copy buttons on code blocks ---------- */
  if (navigator.clipboard) {
    document.querySelectorAll('pre.code').forEach((pre) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'code-copy';
      b.textContent = 'Copy';
      b.setAttribute('aria-label', 'Copy this code');
      b.addEventListener('click', () => {
        navigator.clipboard.writeText(pre.querySelector('code').textContent).then(() => {
          b.textContent = 'Copied';
          b.classList.add('is-done');
          setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('is-done'); }, 1600);
        }, () => { b.textContent = 'Press ⌘C'; });
      });
      pre.append(b);
    });
  }

  /* ---------- Mobile menu ---------- */
  const menuBtn = document.querySelector('.dnav-menu');
  const side = document.getElementById('dside');
  const setMenu = (open) => {
    side.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  };
  menuBtn.hidden = false;
  menuBtn.addEventListener('click', () => setMenu(!side.classList.contains('is-open')));
  side.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && side.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); } });

  /* ---------- On this page + active sidebar link ---------- */
  const toc = document.querySelector('.dtoc');
  const tocList = document.getElementById('dtoc-list');
  let current = null;
  const buildToc = (sec) => {
    tocList.textContent = '';
    const heads = [sec.querySelector('h1, h2'), ...sec.querySelectorAll('h3[id]')];
    heads.forEach((h, i) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `#${i === 0 ? sec.id : h.id}`;
      a.textContent = h.firstChild.textContent.trim();
      if (i === 0) a.className = 'is-top';
      li.append(a);
      tocList.append(li);
    });
  };
  const setCurrent = (sec) => {
    if (!sec || sec === current) return;
    current = sec;
    sideLinks.forEach((a) => a.removeAttribute('aria-current'));
    const link = linkFor(sec.id);
    if (link) {
      link.setAttribute('aria-current', 'true');
      const r = link.getBoundingClientRect();
      const sr = side.getBoundingClientRect();
      if (r.top < sr.top || r.bottom > sr.bottom) link.scrollIntoView({ block: 'nearest' });
    }
    buildToc(sec);
  };
  const markToc = () => {
    if (!current) return;
    const heads = [...current.querySelectorAll('h3[id]')];
    let at = current.id;
    heads.forEach((h) => { if (h.getBoundingClientRect().top < 120) at = h.id; });
    tocList.querySelectorAll('a').forEach((a) => {
      if (a.getAttribute('href') === `#${at}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };
  const onScroll = () => {
    let sec = sections[0];
    sections.forEach((s) => { if (s.getBoundingClientRect().top < 140) sec = s; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) sec = sections[sections.length - 1];
    setCurrent(sec);
    markToc();
  };
  toc.hidden = false;
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; onScroll(); });
  }, { passive: true });
  onScroll();

  /* ---------- Search ---------- */
  const box = document.querySelector('.dsearch');
  const q = document.getElementById('ds-q');
  const out = document.getElementById('ds-results');
  box.hidden = false;

  // Index: every h2/h3 plus the text of its section part, so body words are found too.
  const index = [];
  sections.forEach((sec) => {
    const top = sec.querySelector('h1, h2');
    const parts = [{ id: sec.id, title: top.firstChild.textContent.trim(), text: '' }];
    let cur = parts[0];
    [...sec.children].forEach((el) => {
      if (el === top || el.classList.contains('crumb') || el.classList.contains('doc-next')) return;
      if (el.matches('h3[id]')) {
        cur = { id: el.id, title: el.firstChild.textContent.trim(), text: '' };
        parts.push(cur);
      } else {
        cur.text += ' ' + el.textContent;
      }
    });
    parts.forEach((p) => index.push({ ...p, where: `${crumbOf(sec)} · ${titleOf(sec)}`, text: p.text.replace(/\s+/g, ' ').trim() }));
  });

  let hits = [];
  let sel = -1;
  const mark = (parent, str, words) => {
    const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
    str.split(re).forEach((part, i) => {
      if (i % 2) { const m = document.createElement('mark'); m.textContent = part; parent.append(m); } else parent.append(part);
    });
  };
  const close = () => { out.hidden = true; q.setAttribute('aria-expanded', 'false'); sel = -1; };
  const go = (id) => { close(); q.blur(); location.hash = id; };
  const render = () => {
    const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    out.textContent = '';
    if (!words.length) { close(); return; }
    hits = index
      .map((e) => {
        const t = e.title.toLowerCase();
        const body = e.text.toLowerCase();
        if (!words.every((w) => t.includes(w) || body.includes(w))) return null;
        const score = words.reduce((n, w) => n + (t.includes(w) ? 10 : 0) + (t.startsWith(w) ? 5 : 0) + (body.includes(w) ? 1 : 0), 0);
        return { e, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((h) => h.e);
    sel = hits.length ? 0 : -1;
    if (!hits.length) {
      const li = document.createElement('li');
      li.className = 'ds-none';
      li.textContent = 'No results. Try another word.';
      out.append(li);
    }
    hits.forEach((h, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === sel));
      const a = document.createElement('a');
      a.href = `#${h.id}`;
      a.tabIndex = -1;
      const b = document.createElement('b');
      mark(b, h.title, words);
      const small = document.createElement('small');
      small.textContent = h.where;
      a.append(b, small);
      a.addEventListener('click', (ev) => { ev.preventDefault(); go(h.id); });
      li.append(a);
      out.append(li);
    });
    out.hidden = false;
    q.setAttribute('aria-expanded', 'true');
  };
  const move = (d) => {
    if (!hits.length) return;
    sel = (sel + d + hits.length) % hits.length;
    [...out.querySelectorAll('[role="option"]')].forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
    out.querySelectorAll('[role="option"]')[sel].scrollIntoView({ block: 'nearest' });
  };
  q.addEventListener('input', render);
  q.addEventListener('focus', () => { if (q.value) render(); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (hits[sel]) go(hits[sel].id); }
    else if (e.key === 'Escape') { if (q.value) { q.value = ''; close(); } else q.blur(); }
  });
  document.addEventListener('click', (e) => { if (!box.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => {
    const typing = e.target.matches && e.target.matches('input, textarea, select, [contenteditable]');
    if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) {
      e.preventDefault();
      q.focus();
      q.select();
    }
  });
})();
