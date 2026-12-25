/* A scripted page agent. No model, no network. It reads this page the way bopbop reads a page
   (an outline in text with refs), runs a batch of layout steps, and shows the difference. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement, main = $('#main'), rail = $('#rail'), trace = $('#trace'), marks = $('#marks'), ptr = $('#ptr'), live = $('#live');
const fmt = n => n.toLocaleString('en-US'), tok = s => Math.round(s.length / 4);
const rm = matchMedia('(prefers-reduced-motion:reduce)');
let store; try { store = localStorage.getItem('agent-motion'); } catch (e) {}
let motion = store ? store === 'on' : !rm.matches;

/* ---------- reading the page: outline with refs ---------- */
const refs = new WeakMap(); let refN = 0;
const ref = el => { if (!refs.has(el)) refs.set(el, 'e' + ++refN); return refs.get(el); };
const clean = s => s.replace(/\s+/g, ' ').trim();
const shown = el => el.getClientRects().length > 0;
function field(el) {
  const label = clean($(`label[for="${el.id}"]`)?.textContent || el.closest('label')?.textContent || el.getAttribute('aria-label') || '');
  if (el.type === 'checkbox') return `checkbox "${label}" [${ref(el)}]${el.checked ? ' checked' : ''}`;
  if (el.tagName === 'SELECT') return `combobox "${label}" [${ref(el)}] = "${el.selectedOptions[0].textContent}"`;
  return `textbox "${label}" [${ref(el)}]${el.value ? ` = "${el.value}"` : ''}`;
}
const LEAF = 'P,DT,DD,FIGCAPTION,CAPTION,PRE,LI';
function inline(el) {
  let s = '';
  for (const n of el.childNodes) {
    if (n.nodeType === 3) s += n.data;
    else if (n.nodeType !== 1 || !shown(n) || n.getAttribute('aria-hidden')) continue;
    else if (n.tagName === 'A') s += `link "${clean(n.textContent)}" [${ref(n)}] `;
    else if (n.tagName === 'BUTTON') s += `button "${clean(n.textContent)}" [${ref(n)}] `;
    else s += inline(n) + ' ';
  }
  return clean(s).replace(/\] ([.,:])/g, ']$1');
}
function outline(root, skip) {
  const out = [];
  (function walk(el) {
    if (el.getAttribute('aria-hidden') || el === skip || !shown(el) && getComputedStyle(el).display !== 'contents') return;
    const t = el.tagName;
    if (/^H[1-4]$/.test(t)) return void out.push('#'.repeat(+t[1]) + ' ' + inline(el));
    if (t === 'BUTTON') return void out.push(`button "${clean(el.getAttribute('aria-label') || el.textContent)}" [${ref(el)}]${el.disabled ? ' disabled' : ''}${el.getAttribute('aria-pressed') === 'true' ? ' pressed' : ''}`);
    if (t === 'A') return void out.push(`link "${clean(el.textContent)}" [${ref(el)}]`);
    if (/^(INPUT|SELECT)$/.test(t)) return void out.push(field(el));
    if (t === 'LABEL') { const c = $('input', el); if (c) out.push(field(c)); return; }
    if (t === 'IMG' || el.getAttribute('role') === 'img') { const a = el.alt || el.getAttribute('aria-label'); if (a) out.push(`image "${a}"`); return; }
    if (t === 'TR' || el.getAttribute('role') === 'row') return void out.push('| ' + [...el.children].map(c => clean(c.textContent)).join(' | ') + ' |');
    if (LEAF.includes(t) && !$('p,figure,div', el)) { const s = inline(el); if (s) out.push(s); return; }
    for (const c of el.children) walk(c);
  })(root);
  return out;
}
const read = () => outline(main, marks);

/* ---------- views ---------- */
const HOME = ['top','hero','zillow','bopbop','gtx','chonk','how','track','skills','human','writing','aside','contact'];
const VIEWS = {
  home:   {hash: '', keep: HOME, name: 'the page as written'},
  hire:   {hash: 'hiring', keep: ['top','sheet','aside'], name: 'the one-page case'},
  decide: {hash: 'decisions', keep: ['top','lead','bopbop','gtx','chonk','how','aside','contact'], name: 'how I decide'},
  code:   {hash: 'code-only', keep: ['top','code','skills','aside','contact'], name: 'just the code'},
  human:  {hash: 'human-side', keep: ['top','human','track','writing','aside','contact'], name: 'the human'},
};
const NAMES = {hero:'Introduction', zillow:'Day job', bopbop:'bopbop', gtx:'gtx16-fp16', chonk:'chonkmap', how:'How I decide', track:'Career', skills:'Skills', human:'The human', writing:'Writing', contact:'Contact'};
const blocks = Object.fromEntries($$('.block').map(b => [b.id, b]));
let view = 'home', full = 0;

function apply(v) {
  view = v; main.dataset.view = v;
  const keep = VIEWS[v].keep;
  for (const id in blocks) blocks[id].classList.toggle('off', !keep.includes(id));
  for (const id of keep) main.append(blocks[id]);        // reading order follows the layout
  main.append(marks);
  const gone = HOME.filter(id => NAMES[id] && !keep.includes(id)), a = blocks.aside;
  a.hidden = v === 'home';
  a.innerHTML = v === 'home' ? '' : `Set aside for this view: ${gone.map(id => NAMES[id]).join(', ')}. <button type="button" data-go="home">Put everything back</button>`;
  $$('.routes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.go === v));
  try { history.replaceState(null, '', VIEWS[v].hash ? '#' + VIEWS[v].hash : location.pathname + location.search); } catch (e) {}
}
function count(n, animate) {
  const el = $('#count'), from = +el.dataset.n || n; el.dataset.n = n;
  $('#count-l').textContent = view === 'home' ? 'tokens for an agent to read this page, estimated at 4 characters each' : `tokens for an agent to read this view. The whole page is ${fmt(full)}`;
  if (!animate || from === n) return void (el.textContent = fmt(n));
  const t0 = performance.now();
  (function f(t) { if (+el.dataset.n !== n) return; const k = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(Math.round(from + (n - from) * e)); if (k < 1) requestAnimationFrame(f); })(t0);
}
const esc = s => s.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
// every line is its own box, so a long one can hang or end in an ellipsis
const lines = h => h.split('\n').map(l => { const i = l.match(/^ */)[0].length; return `<span class="ln" style="--i:${i}">${l.slice(i)}</span>`; }).join('');
const say = h => { trace.insertAdjacentHTML('beforeend', lines(h)); trace.scrollTop = 1e5; };
const cut = (s, n = 60) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;

/* ---------- pointer and pencil ---------- */
let run = null, px = innerWidth - 150, py = 260;
const pause = (ms, r) => new Promise(ok => { if (r.fast) return ok(); const t = setTimeout(ok, ms); r.wake.push(() => { clearTimeout(t); ok(); }); });
const place = (x, y) => { px = x; py = y; ptr.style.transform = `translate(${x}px,${y}px)`; };
function glide(x, y, ms, r, draw) {
  if (r.fast) { place(x, y); draw?.(1); return Promise.resolve(); }
  const x0 = px, y0 = py, t0 = performance.now(), bow = Math.min(60, Math.hypot(x - x0, y - y0) * .12);
  return new Promise(ok => (function f(t) {
    if (r.fast) { place(x, y); draw?.(1); return ok(); }
    const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    place(x0 + (x - x0) * e, y0 + (y - y0) * e - (draw ? 0 : Math.sin(e * Math.PI) * bow)); draw?.(e);
    k < 1 ? requestAnimationFrame(f) : ok();
  })(t0));
}
const box = el => { const r = el.getBoundingClientRect(), m = main.getBoundingClientRect(); return {x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height, vx: r.left, vy: r.top}; };
const inView = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > 40 && r.top < innerHeight - 70; };
function label(el, cls = '') { const b = box(el), s = document.createElement('span'); s.className = cls; s.dataset.r = ref(el); s.style.cssText = `left:${b.x - 4}px;top:${b.y - 2}px;width:${b.w + 8}px;height:${b.h + 4}px`; marks.append(s); return s; }
function strike(el, r) {                                  // one pencil line through a block, drawn by the pointer
  const b = box(el), y = b.y + Math.min(b.h, innerHeight - b.vy - 80) * .5, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(svg.namespaceURI, 'path');
  const x1 = b.x + b.w * .02, x2 = b.x + b.w * .97, dy = y - b.y;
  p.setAttribute('d', `M${x1} ${y + 14}C${x1 + b.w * .3} ${y - 16} ${x1 + b.w * .55} ${y + 20} ${x2} ${y - 12}`);
  svg.append(p); marks.append(svg); const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
  return glide(b.vx + b.w * .02, b.vy + dy + 14, 240, r).then(() => glide(b.vx + b.w * .97, b.vy + dy - 12, 340, r, k => p.style.strokeDashoffset = L * (1 - k)));
}

/* ---------- at rest: the outline of the section in front of you ---------- */
let atRest = '', report = '';
function follow() {
  if (run || !shown(trace.parentElement)) return;
  const vis = VIEWS[view].keep.map(id => blocks[id]).filter(b => shown(b) && b.id !== 'top' && b.id !== 'aside');
  const b = scrollY < 80 ? vis[0] : scrollY + innerHeight > html.scrollHeight - 80 ? vis[vis.length - 1] : vis.filter(b => b.getBoundingClientRect().top < innerHeight * .45).pop() || vis[0];
  if (!b || b.id === atRest) return; atRest = b.id;
  if (b === vis[0] && report) { trace.innerHTML = report; return; }
  const o = outline(b), room = innerWidth < 1080 ? 4 : Math.max(2, Math.floor(trace.clientHeight / 20) - 2), k = o.length > room ? room - 1 : room;
  trace.innerHTML = lines(`<b>&gt; snapshot</b>  ${fmt(tok(o.join('\n')))} tokens in view\n` + o.slice(0, k).map(l => '  ' + esc(cut(l))).join('\n') + (o.length > k ? `\n  and ${o.length - k} more` : ''));
  trace.scrollTop = 0;
}
let ticking = false;
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; follow(); }); } }, {passive: true});
addEventListener('resize', () => { atRest = ''; follow(); });

/* ---------- one run: snapshot, batch, diff ---------- */
async function go(v, opt = {}) {
  if (run) { run.fast = true; run.dead = true; run.wake.forEach(f => f()); }
  if (v === view) { if (run) { run = null; marks.innerHTML = ''; ptr.classList.remove('on'); html.classList.remove('busy'); $('#skip').hidden = true; $('#grab-t').textContent = 'Rearrange this page'; } tray(false); return; }
  const r = run = {fast: !motion || opt.instant, dead: false, wake: []};
  const before = read(), narrow = innerWidth < 1080;
  marks.innerHTML = ''; trace.textContent = ''; atRest = ''; $$('.chg').forEach(b => b.classList.remove('chg'));
  $('#skip').hidden = r.fast; tray(false); $('#grab-t').textContent = r.fast ? '' : 'Working. Tap to skip';
  html.classList.toggle('busy', !r.fast);
  say(`<b>&gt; snapshot</b>  ${fmt(tok(before.join('\n')))} tokens`);
  const keep = VIEWS[v].keep, now = VIEWS[view].keep;
  const fold = now.filter(id => !keep.includes(id) && id !== 'aside'), add = keep.filter(id => !now.includes(id) && id !== 'aside'), stay = keep.filter(id => now.includes(id) && id !== 'aside' && id !== 'top');
  if (!r.fast) {
    ptr.classList.add('on'); place(narrow ? innerWidth / 2 : rail.getBoundingClientRect().left + 40, narrow ? innerHeight - 60 : 300);
    const seen = $$('h1,h2,h3,a,button,.num,del,ins', main).filter(e => inView(e) && !e.closest('#marks')).slice(0, 14);
    for (const e of seen) { if (r.fast) break; label(e); await pause(22, r); }
    await pause(260, r); if (r.dead) return;
    marks.innerHTML = '';
    const targets = fold.map(id => blocks[id]).filter(inView).slice(0, 2);
    for (const b of targets) { const t = $('.big', b) || $('h2', b) || b; if (inView(t)) await strike(t, r); }
    if (!targets.length) { const t = stay.map(id => blocks[id]).find(inView); if (t) await glide(box(t).vx + 60, Math.max(80, box(t).vy + 40), 380, r); }
    if (r.dead) return;
  }
  say(`\n<b>&gt; act</b>  one call`);
  const list = a => a.slice(0, 4).map(id => ref(blocks[id])).join(' ') + (a.length > 4 ? ` +${a.length - 4}` : '');
  let n = 0; const step = s => say(`  ${++n}. ${s} <span class="g">✓</span>`);
  if (fold.length) step(`fold ${list(fold)}`);
  if (add.length) step(`show ${list(add)}`);
  if (stay.length) step(`keep ${list(stay)}`);
  step('scroll to top');
  await pause(120, r); if (r.dead) return;
  if (!r.fast) await squeeze(main, r, true);
  if (r.dead) return;
  apply(v); marks.innerHTML = ''; scrollTo({top: 0, behavior: 'instant'});
  const after = read(), n2 = tok(after.join('\n'));
  // a real difference: lines of the outline that appear only on one side
  const A = new Map(), minus = []; after.forEach(l => A.set(l, (A.get(l) || 0) + 1));
  before.forEach(l => A.get(l) ? A.set(l, A.get(l) - 1) : minus.push(l));
  const plus = after.filter(l => A.get(l) > 0 && A.set(l, A.get(l) - 1));
  if (v !== 'home') for (const id of keep) if (!HOME.includes(id)) blocks[id].classList.add('chg');
  count(n2, !r.fast);
  say(`\n<b>&gt; diff</b>  +${plus.length} −${minus.length} lines`);
  plus.slice(0, 3).forEach(l => say(`  <span class="g">+</span> ${esc(cut(l))}`));
  if (plus.length > 3) say(`    and ${plus.length - 3} more`);
  $('#grab-t').textContent = v === 'home' ? 'Rearrange this page' : 'Rearrange again';
  refLinks();
  live.textContent = `Page rearranged: ${VIEWS[v].name}. ${fmt(n2)} tokens to read, about ${fmt(tok(before.join('\n')))} before.`;
  if (!r.fast) await squeeze(main, r, false);
  if (run === r) { run = null; report = trace.innerHTML; $('#skip').hidden = true; ptr.classList.remove('on'); html.classList.remove('busy'); }
}
/* The headline narrows and the new one opens to the full measure. A transform, not the font's width axis:
   measured on the same machine, the axis ran at 10 to 27 fps and the transform at 42 to 60. */
function squeeze(root, r, out) {
  const vis = $$('.block:not(.off):not(#top)', root).filter(b => out ? inView(b) : b.getBoundingClientRect().top < innerHeight), an = [];
  vis.forEach((b, i) => {
    if (out) return an.push(b.animate([{opacity: 1}, {opacity: 0}], {duration: 220, easing: 'ease-in', fill: 'forwards'}));
    const kids = [...b.children].flatMap(c => c.matches('.ev,.eras,.less,.repos,.ev2,.more,ul') ? [...c.children] : [c]).filter(c => !c.matches('.fit'));
    kids.slice(0, 14).forEach((c, j) => an.push(c.animate([{opacity: 0, transform: 'translateY(14px)'}, {opacity: 1, transform: 'none'}], {duration: 420, delay: 180 + i * 60 + j * 35, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards'})));
  });
  vis.flatMap(b => $$('.fit', b)).filter(inView).forEach(f => {
    const parts = $$(f.getBoundingClientRect().width <= 640 ? '.a' : '.l', f), move = getComputedStyle(parts[0]).display === 'inline' ? [f] : parts;
    move.forEach((l, i) => {
      const wide = {transform: 'none', transformOrigin: '0 0', opacity: 1}, thin = {transform: `scaleX(${out ? .8 : .62})`, transformOrigin: '0 0', opacity: 0};
      an.push(l.animate(out ? [wide, thin] : [thin, wide], {duration: out ? 220 : 620, delay: i * (out ? 20 : 60), easing: out ? 'cubic-bezier(.6,0,.9,.4)' : 'cubic-bezier(.16,.9,.2,1)', fill: out ? 'forwards' : 'backwards'}));
    });
  });
  const end = () => an.forEach(a => a.cancel());
  if (r.fast) { end(); return Promise.resolve(); }
  r.wake.push(end);
  const done = Promise.all(an.map(a => a.finished.catch(() => {})));
  return out ? done.then(() => { setTimeout(end, 0); }) : done;
}
function refLinks() { $$('a[data-ref]').forEach(a => { let s = $('.ref', a); if (!s) { s = document.createElement('span'); s.className = 'ref'; s.setAttribute('aria-hidden', 'true'); a.prepend(s); } s.textContent = ref(blocks[a.hash.slice(1)]); }); }
function tray(open) { rail.classList.toggle('open', open); if (open) { atRest = ''; follow(); } $('#grab').setAttribute('aria-expanded', open); }

/* ---------- wiring ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (b) { e.preventDefault(); return void go(b.dataset.go); }
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const id = a.hash.slice(1), t = blocks[id]; if (!t) return;
  if (t.classList.contains('off') || view !== 'home') { e.preventDefault(); go('home', {instant: true}).then(() => { t.scrollIntoView({behavior: 'instant'}); marks.innerHTML = ''; }); }
  else if (motion) { e.preventDefault(); t.scrollIntoView({behavior: 'smooth'}); }
});
$('#skip').onclick = () => { if (run) { run.fast = true; run.wake.forEach(f => f()); } };
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (run) $('#skip').click(); else if (rail.classList.contains('open')) { tray(false); $('#grab').focus(); } });
$('#grab').onclick = () => run ? $('#skip').onclick() : tray(!rail.classList.contains('open'));
$('#print').onclick = () => print();
const showMotion = () => { const b = $('#motion'); b.textContent = motion ? 'Turn motion off' : 'Turn motion on'; b.removeAttribute('aria-pressed'); html.classList.toggle('still', !motion); };
$('#motion').onclick = () => { motion = !motion; try { localStorage.setItem('agent-motion', motion ? 'on' : 'off'); } catch (e) {} showMotion(); if (!motion) { $('#skip').click(); stopRace(); } };
rm.addEventListener?.('change', () => { motion = !rm.matches; showMotion(); });

/* ---------- bopbop: the form an agent fills ---------- */
const form = $('#note'), io = $('#io'), F = {n: $('#n-name'), r: $('#n-role'), c: $('#n-ai'), b: $('#n-go'), o: $('#n-out')};
let busy = false, sent = '';
const formLines = () => [field(F.n), field(F.r), field(F.c), `button "Draft the email" [${ref(F.b)}]${F.b.disabled ? ' disabled' : ''}`, ...(F.o.hidden ? [] : [`link "${clean(F.o.textContent)}" [${ref($('a', F.o))}]`])];
const valid = () => F.b.disabled = !(F.n.value.trim() && F.r.value);
const mark = s => esc(s).replace(/\[(e\d+)\]/g, '<b>[$1]</b>');
const snap = () => `<b>&gt; snapshot</b>  form "A note to Alex"\n${formLines().map(l => '  ' + mark(l)).join('\n')}`;
const idle = () => { valid(); if (!busy) io.innerHTML = lines(snap() + `\n\n<b>&gt; act</b>  waits for you`); };
form.addEventListener('input', () => { F.o.hidden = true; idle(); });
form.addEventListener('submit', e => { e.preventDefault(); draft(); if (!busy) idle(); });
function draft() {
  const body = `Hi Alex,\n\nI am hiring for a ${F.r.value === 'Something else' ? 'role' : F.r.value.toLowerCase() + ' role'}.${F.c.checked ? ' Applied AI is part of the job.' : ''}\n\n${F.n.value.trim()}`;
  F.o.innerHTML = `<a href="mailto:alex@sorokoletov.com?subject=${encodeURIComponent((F.r.value === 'Something else' ? 'A role' : F.r.value) + ' at our company')}&amp;body=${encodeURIComponent(body)}">Open the draft in your mail app</a>`;
  F.o.hidden = false;
}
$('#batch').onclick = async () => {
  if (busy) return; busy = true; const btn = $('#batch'); btn.setAttribute('aria-disabled', 'true');
  F.n.value = ''; F.r.value = ''; F.c.checked = false; F.o.hidden = true; valid();
  const r = {fast: !motion, wake: []}, was = formLines(), first = snap();
  const R = [F.n, F.r, F.c, F.b].map(ref);
  let log = `${first}\n\n<b>&gt; act</b>  4 steps, one call\n`; io.innerHTML = lines(log.replace(/\n$/, ''));
  const hit = async (el, s, f) => { el.classList.add('hit'); await pause(260, r); await f(); valid(); log += `  ${mark(s)} ✓\n`; io.innerHTML = lines(log.replace(/\n$/, '')); io.scrollTop = 1e4; await pause(200, r); el.classList.remove('hit'); };
  await hit(F.n, `1. type ${R[0]} "Sam"`, async () => { for (const c of 'Sam') { F.n.value += c; await pause(70, r); } });
  await hit(F.r, `2. select ${R[1]} "Principal engineer"`, () => { F.r.value = 'Principal engineer'; });
  await hit(F.c, `3. check ${R[2]}`, () => { F.c.checked = true; });
  await hit(F.b, `4. click ${R[3]}`, draft);
  const diff = formLines().filter(l => !was.includes(l)); sent = first + diff.join('\n');
  log += `\n<b>&gt; diff</b>  what changed\n` + diff.map(l => `  <span class="add">${mark(l)}</span>`).join('\n');
  io.innerHTML = lines(log.replace(/\n$/, '')); io.scrollTop = 1e4; busy = false; btn.removeAttribute('aria-disabled'); btn.textContent = 'Run it again'; costs(diff);
  live.textContent = 'The batch filled the form. A link to the draft email appeared.';
};
function costs(diff) {
  const h = tok(main.outerHTML), o = full, d = tok(formLines().join('\n')) + (diff ? tok(diff.join('\n')) : 0);
  $('#cost div:nth-child(3) dt').textContent = diff ? 'The form, then the difference' : 'Only the form';
  const rows = $$('#cost div'); [h, o, d].forEach((v, i) => { $('i', rows[i]).style.setProperty('--v', v / h); $('b', rows[i]).textContent = fmt(v); });
  $('#cost').hidden = false;
}

/* ---------- gtx16: three cards multiply the same matrices ---------- */
const lanes = $$('.lanes figure').map(f => ({c: $('canvas', f), o: $('output', f), t: +$('canvas', f).dataset.t, me: f.classList.contains('me'), n: -1}));
const N = 32, OPS = 2 * 4096 ** 3 / 1e12, SLOW = 60, mineT = OPS / 6.41, tile = [];
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { // a low-rank product, so the result looks like one
  let s = 0; for (let k = 1; k < 6; k++) s += Math.sin(x * k * .23 + k * 1.7) * Math.cos(y * k * .19 - k * .9) / k; tile.push(Math.max(0, Math.min(1, .5 + s * .34)));
}
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join()})`;
function paintLane(l, n) {
  if (n === l.n) return; const g = l.c.getContext('2d'), S = l.c.width / N, from = n < l.n || l.n < 0 ? 0 : l.n;
  if (!from) { g.fillStyle = '#e6e9ef'; g.fillRect(0, 0, l.c.width, l.c.width); g.fillStyle = '#cdd3dd'; for (let i = 0; i < N * N; i++) g.fillRect((i % N + .5) * S - 1, ((i / N | 0) + .5) * S - 1, 2, 2); }
  for (let i = from; i < n; i++) { g.fillStyle = l.me ? mix([24, 40, 190], [150, 165, 255], tile[i]) : mix([15, 20, 32], [150, 158, 175], tile[i]); g.fillRect(i % N * S, (i / N | 0) * S, S - .8, S - .8); }
  l.n = n;
}
function lanesAt(t) {
  lanes.forEach(l => { const T = OPS / l.t, k = Math.min(1, t / T); paintLane(l, Math.floor(k * N * N)); const s = k < 1 ? Math.round(k * 100) + '% done' : `Done in ${Math.round(T * 1000)} ms`; if (l.o.textContent !== s) l.o.textContent = s; });
}
const dpr = Math.min(2, devicePixelRatio || 1); lanes.forEach(l => { l.c.width = l.c.height = 320 * dpr; });
lanesAt(mineT);
let race = 0, raceT = 0, raceOn = true;
function stopRace() { cancelAnimationFrame(race); race = 0; $('#go-race').textContent = 'Run it, 60 times slower'; }
$('#go-race').onclick = () => {
  if (race) return stopRace();
  if (!motion) { raceT = raceT ? 0 : 1; lanesAt(raceT ? 1 : mineT); $('#go-race').textContent = raceT ? 'Back to the moment mine finishes' : 'Show all three finished'; return; }
  raceT = 0; let last = performance.now(); $('#go-race').textContent = 'Stop';
  race = requestAnimationFrame(function f(t) { if (raceOn) raceT += Math.min(50, t - last) / 1000 / SLOW; last = t; lanesAt(raceT); if (raceT > OPS / .5) return stopRace(); race = requestAnimationFrame(f); });
};
new IntersectionObserver(e => raceOn = e[0].isIntersecting).observe($('#race'));

/* ---------- chonkmap: eleven files, one set of blocks ---------- */
const files = $('.files'), wires = $('.wires g');
for (let i = 0; i < 11; i++) {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', i > 0);
  b.setAttribute('aria-label', (i ? 'Clone ' + i : 'The original') + ', delete');
  b.innerHTML = `<svg viewBox="0 0 58 72" aria-hidden="true"><path class="pg" d="M2 2h37l17 17v51H2z"/><path class="fold" d="M39 2v17h17z"/><path class="tx" d="M12 32h30M12 42h34M12 52h22"/><path class="x" pathLength="100" d="M-3 62C14 48 34 30 61 10"/></svg><span>${i ? 'clone ' + i : 'original'}</span>`;
  files.append(b);
  const x = 50 + i * 100, p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', `M${x} 0C${x} 80 ${550 + (i - 5) * 30} 60 ${550 + (i - 5) * 30} 150`); wires.append(p);
}
const fb = [...files.children];
function tally() {
  const d = fb.filter(b => b.getAttribute('aria-pressed') === 'true').length, all = d === 11;
  fb.forEach((b, i) => wires.children[i].classList.toggle('cut', b.getAttribute('aria-pressed') === 'true'));
  $('#du').textContent = d * 64 + ' MB'; $('#ck').textContent = all ? '64 MB' : '0 MB';
  $('.disk').classList.toggle('free', all); $('.disk span').textContent = all ? 'No owners left. 64 MB come back' : 11 - d === 1 ? '64 MB on the disk, held by one file' : `64 MB on the disk, shared by ${11 - d} files`;
  $('#cl-all').textContent = all ? 'Put them back' : d === 10 ? 'Delete the last one' : 'Delete all eleven';
  return all;
}
files.onclick = e => { const b = e.target.closest('button'); if (b) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); tally(); } };
$('#cl-all').onclick = () => { const all = fb.every(b => b.getAttribute('aria-pressed') === 'true'); fb.forEach(b => b.setAttribute('aria-pressed', !all)); tally(); };
tally();

{ const f = $('.film'), v = $('video', f), b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span>Play the film</span>'; b.setAttribute('aria-label', 'Play the chonkmap launch film'); v.controls = false; f.append(b);
  b.onclick = () => { b.remove(); v.controls = true; v.play(); v.focus(); };
  new IntersectionObserver(e => { if (!e[0].isIntersecting) v.pause(); }).observe(v); }

/* ---------- start ---------- */
$$('h1,h2,h3,a,button,input,select,.block', main).forEach(ref);
idle(); showMotion(); refLinks();
costs(); const first = read(); full = tok(first.join('\n')); count(full); costs();
const hash = () => Object.keys(VIEWS).find(v => VIEWS[v].hash && '#' + VIEWS[v].hash === location.hash);
follow();
const h0 = hash() || (location.hash === '#sheet' && 'hire'); if (h0) go(h0, {instant: true});
addEventListener('hashchange', () => { const v = hash(); if (v && v !== view) go(v, {instant: true}); });
})();
