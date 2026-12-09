/* Saber landing page: interactive playground. Classification: PUBLIC once reviewed.
   A small, self-contained imitation of Saber's record -> replay -> self-heal loop, running on a sample
   form in this page only. Nothing typed here leaves the browser or is stored. It mirrors the extension's
   ideas (ranked selector candidates, random-ID rejection, checkpoints, masked personal data) in a few
   hundred lines; it is not the extension's engine. */

(() => {
  'use strict';

  const form = document.getElementById('pg-form');
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  const panel = document.querySelector('.play-panel');
  const ui = {
    rec: $('pg-rec'), stop: $('pg-stop'), run: $('pg-run'), clear: $('pg-clear'), ship: $('pg-ship'),
    cont: $('pg-continue'), halt: $('pg-halt'), check: $('pg-check'),
    status: $('pg-status'), mode: $('pg-mode'), list: $('pg-steps'), insp: $('pg-insp'),
    meta: $('pg-meta'), release: $('pg-release-tag'),
  };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAX_STEPS = 20;

  let release = 1;
  let mode = 'idle'; // idle | rec | run
  let steps = [];
  let selected = null;
  let abort = false;
  let nextId = 1;
  let pendingField = null;
  let checkpointAnswer = null;
  const secrets = new Map(); // step id -> typed value that looked like personal data (memory only)

  const sleep = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? Math.min(ms, 120) : ms));
  const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const token = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  /* ---------- The sample app ---------- */
  function render() {
    const id = { model: `sel-${token()}`, price: `inp-${token()}`, from: `inp-${token()}`, color: `inp-${token()}`, feature: `checkbox-${token()}` };
    const submitTestId = release === 1 ? 'publish-listing' : 'submit-listing';
    form.innerHTML = `
      <p class="pg-crumb">Listings › New</p>
      <h3>New car listing</h3>
      <div class="pg-grid">
        <div class="pg-field"><label for="${id.model}">Model</label>
          <select id="${id.model}" data-testid="model-select">
            <option value="">Select model</option><option>Aurora GT</option><option>Comet 2</option><option>Nimbus EV</option>
          </select></div>
        <div class="pg-field"><label for="${id.price}">Price</label>
          <input id="${id.price}" type="text" inputmode="numeric" data-testid="price-input" placeholder="0" autocomplete="off"></div>
        <div class="pg-field"><label for="${id.from}">Available from</label>
          <input id="${id.from}" type="date"></div>
        <div class="pg-field"><label for="${id.color}">Color</label>
          <input id="${id.color}" type="text" placeholder="e.g. Midnight blue" autocomplete="off"></div>
      </div>
      <div class="pg-checkrow"><input id="${id.feature}" type="checkbox"><label for="${id.feature}">Feature on home page</label></div>
      <div class="pg-actions"><button type="submit" class="pg-submit" data-testid="${submitTestId}">Publish listing</button></div>
      <p class="pg-result" role="status" hidden><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg><span></span></p>`;
  }

  function resetForm() {
    form.reset();
    form.querySelector('.pg-result').hidden = true;
    form.querySelectorAll('.pg-target, .pg-target-heal').forEach((n) => n.classList.remove('pg-target', 'pg-target-heal'));
  }

  /* ---------- Selector engine (miniature) ---------- */
  const labelOf = (n) => {
    if (!n.id) return '';
    const l = form.querySelector(`label[for="${CSS.escape(n.id)}"]`);
    return l ? l.textContent.trim() : '';
  };
  const roleOf = (n) => {
    if (n.tagName === 'BUTTON') return 'button';
    if (n.tagName === 'SELECT') return 'combobox';
    if (n.type === 'checkbox') return 'checkbox';
    return 'textbox';
  };
  const nameOf = (n) => (n.tagName === 'BUTTON' ? n.textContent.trim() : labelOf(n));
  const cssPath = (n) => {
    const parts = [];
    for (let cur = n; cur && cur !== form; cur = cur.parentElement) {
      const same = [...cur.parentElement.children].filter((c) => c.tagName === cur.tagName);
      parts.unshift(`${cur.tagName.toLowerCase()}:nth-of-type(${same.indexOf(cur) + 1})`);
    }
    return `:scope > ${parts.join(' > ')}`;
  };
  const RANDOM_ID = /^[a-z]+-[A-Za-z]{4}$/;

  function resolve(c) {
    switch (c.s) {
      case 'testid': return [...form.querySelectorAll(`[data-testid="${CSS.escape(c.v)}"]`)];
      case 'role': return [...form.querySelectorAll('button, select, input')].filter((n) => roleOf(n) === c.role && nameOf(n) === c.v);
      case 'label': return [...form.querySelectorAll('select, input')].filter((n) => labelOf(n) === c.v);
      case 'placeholder': return [...form.querySelectorAll(`[placeholder="${CSS.escape(c.v)}"]`)];
      case 'css': try { return [...form.querySelectorAll(c.v)]; } catch { return []; }
      default: return [];
    }
  }

  function buildTarget(n) {
    const cands = [];
    if (n.dataset.testid) cands.push({ s: 'testid', name: 'Test-id', v: n.dataset.testid, score: 100 });
    cands.push({ s: 'role', name: 'Role + name', role: roleOf(n), v: nameOf(n), score: 90 });
    const label = labelOf(n);
    if (label && n.tagName !== 'BUTTON') cands.push({ s: 'label', name: 'Label', v: label, score: 85 });
    if (n.placeholder) cands.push({ s: 'placeholder', name: 'Placeholder', v: n.placeholder, score: 80 });
    cands.push({ s: 'css', name: 'CSS', v: cssPath(n), score: 30 });
    // Keep only candidates that match exactly this one element now, best score first.
    const unique = cands.filter((c) => { const m = resolve(c); return m.length === 1 && m[0] === n; });
    unique.sort((a, b) => b.score - a.score);
    const rejected = [];
    if (n.id && RANDOM_ID.test(n.id)) {
      rejected.push({ name: 'Id', v: `#${n.id}`, reason: `"${n.id}" ends in a random four-letter token. It changes every time the page renders, so Saber never uses it.` });
    }
    return { cands: unique, rejected, active: 0 };
  }

  const fmtCand = (c) => {
    if (c.s === 'role') return `${c.role} "${c.v}"`;
    if (c.s === 'css') return c.v.replace(':scope > ', 'form > ');
    return `"${c.v}"`;
  };
  const strength = (score) => (score >= 85 ? 'chip-hi' : 'chip-mid');

  /* ---------- Recording ---------- */
  const personalVar = (v) => {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())) return 'email';
    if (/\d{10,}/.test(v.replace(/[\s().+-]/g, ''))) return 'phone';
    return null;
  };

  function addStep(step) {
    if (steps.length >= MAX_STEPS) {
      stopRecording(`Stopped at ${MAX_STEPS} steps, the playground limit. Press Replay.`);
      return;
    }
    step.id = nextId++;
    step.isNew = true;
    steps.push(step);
    renderSteps();
  }

  function recordField(n) {
    const type = n.type === 'checkbox' ? 'check' : n.tagName === 'SELECT' ? 'select' : n.type === 'date' ? 'setDate' : 'fill';
    const last = steps[steps.length - 1];
    const value = type === 'check' ? n.checked : n.value;
    const label = nameOf(n) || 'field';
    // Coalesce: typing into the same field again updates its step.
    if (last && last.type === type && last.node === n && type !== 'check') {
      last.value = value;
      applyPersonal(last);
      renderSteps();
      return;
    }
    if (type !== 'check' && value === '') return;
    const step = { type, label, value, node: n, target: buildTarget(n) };
    addStep(step);
    applyPersonal(step);
    renderSteps();
  }

  function applyPersonal(step) {
    if (step.type !== 'fill') return;
    const v = personalVar(String(step.value));
    if (v) {
      secrets.set(step.id, step.value);
      step.value = `{{${v}}}`;
      step.locked = v;
    }
  }

  form.addEventListener('input', (e) => { if (mode === 'rec' && e.target.type !== 'checkbox') pendingField = e.target; });
  form.addEventListener('change', (e) => {
    if (mode !== 'rec') return;
    pendingField = null;
    recordField(e.target);
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = e.submitter || form.querySelector('[type="submit"]');
    if (mode === 'rec') {
      if (pendingField) { recordField(pendingField); pendingField = null; }
      const last = steps[steps.length - 1];
      if (!last || last.type !== 'checkpoint') addStep({ type: 'checkpoint', label: 'Confirm before Publish listing' });
      addStep({ type: 'click', label: btn.textContent.trim(), node: btn, target: buildTarget(btn) });
    }
    const model = form.querySelector('select').value;
    const price = form.querySelector('[inputmode="numeric"]').value;
    const result = form.querySelector('.pg-result');
    result.querySelector('span').textContent = `Listing published${model ? `: ${model}` : ''}${price ? ` · ${price}` : ''}`;
    result.hidden = false;
  });

  /* ---------- Panel rendering ---------- */
  function describe(step) {
    if (step.type === 'checkpoint') return step.label;
    if (step.type === 'click') return `button "${step.label}"`;
    if (step.type === 'check') return `${step.label}: ${step.value ? 'on' : 'off'}`;
    let v = String(step.value);
    if (step.type === 'setDate' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
      v = new Date(`${v}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return `${step.label} = ${v}`;
  }

  function renderSteps() {
    ui.list.replaceChildren();
    ui.meta.textContent = `${steps.length} step${steps.length === 1 ? '' : 's'}${release > 1 ? ` · release ${release}` : ''}`;
    if (!steps.length) {
      const li = el('li', 'pp-empty', mode === 'rec' ? 'Recording. Use the form on the left; each action becomes a step here.' : 'No steps yet. Press Record, then use the form.');
      ui.list.append(li);
      setMode(mode);
      return;
    }
    steps.forEach((s, i) => {
      const li = el('li');
      const b = el('button', 'pp-step');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(selected === s));
      if (s.isNew) { b.classList.add('is-new'); s.isNew = false; }
      if (s.type === 'checkpoint') b.classList.add('is-cp');
      if (s.status) b.classList.add(`is-${s.status}`);
      b.append(el('span', 's-n', String(i + 1)), el('span', 's-t', s.type));
      const d = el('span', 's-d', describe(s));
      b.append(d);
      if (s.status === 'healed') b.append(el('span', 'chip chip-heal', 'Self-healed'));
      else if (s.locked) b.append(el('span', 'chip chip-lock', '🔒 personal data'));
      else if (s.target && s.target.cands[s.target.active]) {
        const c = s.target.cands[s.target.active];
        b.append(el('span', `chip ${strength(c.score)}`, c.name));
      } else b.append(el('span'));
      b.append(el('span', 's-st'));
      b.setAttribute('aria-label', `Step ${i + 1}, ${s.type}, ${describe(s)}${s.status ? `, ${s.status}` : ''}`);
      b.addEventListener('click', () => { selected = s; renderSteps(); renderInspector(); });
      li.append(b);
      ui.list.append(li);
    });
    setMode(mode);
  }

  function renderInspector() {
    ui.insp.replaceChildren();
    const s = selected;
    if (!s || !steps.includes(s)) {
      ui.insp.append(el('p', 'pp-insp-empty', 'Select a step to see how Saber finds its element.'));
      return;
    }
    const n = steps.indexOf(s) + 1;
    const head = el('p', 'pp-insp-h');
    head.append(el('span', null, `Step ${n} · ${s.type}`), el('span', null, s.target ? 'Matches on the page now' : ''));
    ui.insp.append(head);
    if (!s.target) {
      ui.insp.append(el('p', 'pp-insp-empty', 'A checkpoint has no element. During a run it asks you before the click that creates data.'));
      return;
    }
    const list = el('div', 'pp-cands');
    s.target.cands.forEach((c, idx) => {
      const row = el('button', `pp-cand${idx === s.target.active ? ' is-active' : ''}`);
      row.type = 'button';
      row.disabled = mode !== 'idle';
      const m = resolve(c).length;
      row.append(el('b', null, c.name), el('code', null, fmtCand(c)), el('span', 'pp-score', String(c.score)),
        el('span', `pp-match ${m === 1 ? 'm1' : m === 0 ? 'm0' : 'mn'}`, m === 1 ? '1 match' : `${m} matches`));
      row.setAttribute('aria-label', `${c.name} ${fmtCand(c)}, score ${c.score}, ${m} matches${idx === s.target.active ? ', active' : ', click to make it active'}`);
      row.addEventListener('click', () => {
        s.target.active = idx;
        if (s.status === 'healed') { s.status = 'ok'; s.healedBy = null; }
        say(`Step ${n} now uses ${c.name} first. One click, no code.`);
        renderSteps();
        renderInspector();
      });
      list.append(row);
    });
    s.target.rejected.forEach((r) => {
      const row = el('button', 'pp-cand is-rejected');
      row.type = 'button';
      row.disabled = true;
      row.append(el('b', null, r.name), el('code', null, r.v), el('span', 'pp-score', '✕'), el('span', 'pp-match m0', 'rejected'));
      list.append(row);
    });
    ui.insp.append(list);
    s.target.rejected.forEach((r) => {
      const why = el('p', 'pp-why');
      why.append(el('b', null, 'Why rejected? '), document.createTextNode(r.reason));
      ui.insp.append(why);
    });
    if (s.status === 'healed' && s.healedBy != null) {
      const c = s.target.cands[s.healedBy];
      const why = el('p', 'pp-why is-heal');
      why.append(el('b', null, 'Self-healed. '), document.createTextNode(`${s.target.cands[s.target.active].name} matched nothing, so the run used ${c.name}.`));
      const promote = el('button', 'btn btn-outline btn-xs pp-promote', 'Promote to primary');
      promote.type = 'button';
      promote.disabled = mode !== 'idle';
      promote.addEventListener('click', () => {
        s.target.active = s.healedBy;
        s.status = 'ok';
        s.healedBy = null;
        say(`${c.name} is now the primary selector for step ${n}.`);
        renderSteps();
        renderInspector();
      });
      ui.insp.append(why, promote);
    }
  }

  function say(text, kind) {
    ui.status.textContent = text;
    ui.status.classList.toggle('is-heal', kind === 'heal');
    ui.status.classList.toggle('is-fail', kind === 'fail');
  }
  function pill(kind, text) { ui.mode.dataset.mode = kind; ui.mode.textContent = text; }

  function setMode(m) {
    mode = m;
    panel.classList.toggle('is-rec', m === 'rec');
    panel.classList.toggle('is-run', m === 'run');
    form.classList.toggle('is-recording', m === 'rec');
    ui.rec.disabled = m !== 'idle';
    ui.stop.disabled = m === 'idle';
    ui.run.disabled = m !== 'idle' || !steps.some((s) => s.target);
    ui.clear.disabled = m !== 'idle' || !steps.length;
    ui.ship.disabled = m !== 'idle';
  }

  /* ---------- Controls ---------- */
  function startRecording() {
    steps = [];
    selected = null;
    secrets.clear();
    resetForm();
    setMode('rec');
    pill('rec', 'Recording');
    say('Recording. Pick a model, type a price, then press Publish listing.');
    renderSteps();
    renderInspector();
    form.querySelector('select').focus();
  }

  function stopRecording(message) {
    if (pendingField) { recordField(pendingField); pendingField = null; }
    setMode('idle');
    pill('idle', 'Idle');
    const n = steps.length;
    say(message || (n ? `Recorded ${n} step${n === 1 ? '' : 's'}. Press Replay to run them, or select a step to see its selectors.` : 'Nothing recorded. Press Record and use the form.'));
    renderSteps();
  }

  async function findTarget(s, n) {
    const t = s.target;
    const primary = t.cands[t.active];
    const m = primary ? resolve(primary) : [];
    if (m.length === 1) return { node: m[0], idx: t.active, healed: false };
    say(`Step ${n}: ${primary ? primary.name : 'the selector'} found ${m.length} elements. Trying backup selectors…`);
    await sleep(700);
    const order = t.cands.map((c, idx) => ({ c, idx })).filter((x) => x.idx !== t.active).sort((a, b) => b.c.score - a.c.score);
    for (const { c, idx } of order) {
      const r = resolve(c);
      if (r.length === 1) return { node: r[0], idx, healed: true };
    }
    return null;
  }

  function act(s, node) {
    if (s.type === 'check') node.checked = Boolean(s.value);
    else if (s.type === 'click') { node.click(); return; }
    else node.value = s.locked ? (secrets.get(s.id) || '') : s.value;
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const askCheckpoint = () => new Promise((resolveAnswer) => {
    ui.check.hidden = false;
    checkpointAnswer = (ok) => { ui.check.hidden = true; checkpointAnswer = null; resolveAnswer(ok); };
    ui.cont.focus();
  });

  async function replay() {
    if (!steps.length) return;
    abort = false;
    setMode('run');
    pill('run', 'Replaying');
    resetForm();
    steps.forEach((s) => { s.status = null; s.healedBy = null; });
    renderSteps();
    renderInspector();
    let healed = 0;
    for (let i = 0; i < steps.length; i += 1) {
      if (abort) break;
      const s = steps[i];
      s.status = 'run';
      renderSteps();
      if (s.type === 'checkpoint') {
        say(`Step ${i + 1}: checkpoint. Saber asks before the click that creates data.`);
        const ok = await askCheckpoint();
        if (!ok) { abort = true; s.status = null; break; }
        s.status = 'ok';
        continue;
      }
      say(`Step ${i + 1} · ${s.type}…`);
      const found = await findTarget(s, i + 1);
      if (!found) {
        s.status = 'fail';
        selected = s;
        setMode('idle');
        pill('fail', 'Failed');
        say(`Step ${i + 1} failed: no selector matched one element. In the extension the run pauses here so you can pick the element again.`, 'fail');
        renderSteps();
        renderInspector();
        return;
      }
      found.node.classList.add(found.healed ? 'pg-target-heal' : 'pg-target');
      await sleep(420);
      act(s, found.node);
      if (found.healed) { healed += 1; s.status = 'healed'; s.healedBy = found.idx; } else s.status = 'ok';
      renderSteps();
      await sleep(260);
      found.node.classList.remove('pg-target', 'pg-target-heal');
    }
    ui.check.hidden = true;
    setMode('idle');
    if (abort) {
      steps.forEach((s) => { if (s.status === 'run') s.status = null; });
      pill('idle', 'Stopped');
      say('Replay stopped. Nothing after this point ran.');
    } else if (healed) {
      pill('heal', 'Healed');
      selected = steps.find((s) => s.status === 'healed');
      say(`Replay passed. ${healed} step${healed === 1 ? '' : 's'} self-healed: the primary selector matched nothing, a backup did. Inspect it below.`, 'heal');
    } else {
      pill('pass', 'Passed');
      say(`Replay passed · ${steps.length} steps.${release === 1 ? ' Now press "Simulate a new release" and replay again.' : ''}`);
    }
    renderSteps();
    renderInspector();
  }

  function shipRelease() {
    release += 1;
    render();
    ui.release.textContent = `Release ${release}`;
    ui.release.classList.add('is-new');
    pill('idle', 'Idle');
    say(steps.length
      ? `Release ${release} shipped: every ID is new and the Publish button's test-id is now "submit-listing". Press Replay.`
      : `Release ${release} shipped with new random IDs. Record a flow, then ship another release.`);
    steps.forEach((s) => { s.status = null; s.node = null; });
    renderSteps();
    renderInspector();
  }

  ui.rec.addEventListener('click', startRecording);
  ui.stop.addEventListener('click', () => {
    if (mode === 'rec') stopRecording();
    else if (mode === 'run') { abort = true; if (checkpointAnswer) checkpointAnswer(false); }
  });
  ui.run.addEventListener('click', replay);
  ui.ship.addEventListener('click', shipRelease);
  ui.clear.addEventListener('click', () => {
    steps = [];
    selected = null;
    secrets.clear();
    resetForm();
    pill('idle', 'Idle');
    say('Flow cleared. Press Record to start again.');
    renderSteps();
    renderInspector();
  });
  ui.cont.addEventListener('click', () => checkpointAnswer && checkpointAnswer(true));
  ui.halt.addEventListener('click', () => checkpointAnswer && checkpointAnswer(false));

  render();
  setMode('idle');
  renderSteps();
})();
