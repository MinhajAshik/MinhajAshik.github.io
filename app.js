'use strict';

/* When the stroke paper is posted, fill in both lines. Every mention on the page updates. */
const PAPER = {
  status: '', // for example 'Preprint on arXiv, 2027'
  url: ''     // for example 'https://arxiv.org/abs/...'
};

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);

/* Paper link */
if (PAPER.status) document.querySelectorAll('.paper-status').forEach(e => { e.textContent = PAPER.status; });
if (PAPER.url.startsWith('https://')) {
  const p = el('p', '');
  p.append(el('a', 'Read the paper', { href: PAPER.url, rel: 'noopener' }));
  document.querySelector('#wip div').append(p);
}

/* Test report: correct, wrong and skipped out of 34 patient recordings */
const TOTAL = 34;
const methods = [
  { name: 'First version', right: 21, wrong: 2, lead: 'My first version looked 91.3% accurate. Count the recordings it skipped.',
    hide: '11 difficult recordings never reached the score.',
    count: 'Now it falls below the simple baseline, which gets 67.6%.' },
  { name: 'Second version', right: 24, wrong: 5, lead: 'The second version skips less. Count what it still misses.',
    hide: 'It answers more often, but 5 recordings are still missing from the score.',
    count: 'With every patient recording counted, it edges past the baseline by one.' },
  { name: 'Current version', right: 27, wrong: 7, lead: 'The current version answers for every patient recording.',
    hide: 'Nothing is skipped, so there is nothing to hide.',
    count: 'The score holds. With nine patients, the gain over the baseline is not statistically significant yet.' },
  { name: 'Simple baseline', right: 23, wrong: 11, lead: 'This is the simplest method, and the one to beat.',
    hide: 'It answers for every recording, so it has nothing to hide.',
    count: 'Nothing is skipped, so the score holds.' }
];
let pick = 0, shown = 91.3, frame = 0;
const cells = Array.from({ length: TOTAL }, () => $('cells').appendChild(document.createElement('i')));

function slide(to) {
  cancelAnimationFrame(frame);
  const from = shown, start = performance.now();
  const step = now => {
    const u = calm ? 1 : Math.min(1, (now - start) / 600);
    shown = from + (to - from) * (1 - (1 - u) ** 3);
    $('pct').textContent = shown.toFixed(1) + '%';
    if (u < 1) frame = requestAnimationFrame(step);
  };
  step(start);
}

function report(replay) {
  const m = methods[pick], all = $('count').checked, skipped = TOTAL - m.right - m.wrong;
  const score = 100 * m.right / (all ? TOTAL : m.right + m.wrong);
  cells.forEach((c, i) => {
    const kind = i < m.right ? '' : i < m.right + m.wrong ? 'wrong' : all ? 'none on' : 'none';
    if (replay && !calm) { c.className = 'wait'; setTimeout(() => { if (methods[pick] === m) c.className = kindNow(i); }, 14 * i); }
    else c.className = kind;
  });
  $('tally').textContent = `${m.right} correct, ${m.wrong} wrong, ${skipped} skipped`;
  $('lead').textContent = m.lead;
  $('say').textContent = all ? m.count : m.hide;
  $('pct').classList.toggle('low', score < 67);
  slide(score);
  [...$('methods').children].forEach((b, i) => b.setAttribute('aria-pressed', i === pick));
}
function kindNow(i) {
  const m = methods[pick];
  return i < m.right ? '' : i < m.right + m.wrong ? 'wrong' : $('count').checked ? 'none on' : 'none';
}
methods.forEach((m, i) => {
  const b = el('button', m.name, { type: 'button' });
  b.addEventListener('click', () => { pick = i; report(true); });
  $('methods').append(b);
});
$('count').addEventListener('change', () => report(false));
report(false);

/* Drawing helpers */
const NS = 'http://www.w3.org/2000/svg';
function shape(parent, tag, attrs, text) {
  const n = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
  if (text) n.textContent = text;
  parent.append(n);
  return n;
}
function choices(box, names, first, act) {
  const go = i => { [...box.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); act(i); };
  names.forEach((name, i) => {
    const b = el('button', name, { type: 'button' });
    b.addEventListener('click', () => go(i));
    box.append(b);
  });
  go(first);
}
/* Runs a drawing loop only while its figure is on screen */
function whileSeen(node, step) {
  let on = false, last = 0;
  const loop = now => { if (!on) return; step(Math.min(50, now - last)); last = now; requestAnimationFrame(loop); };
  new IntersectionObserver(e => {
    const seen = e[e.length - 1].isIntersecting;
    if (seen && !on) { on = true; last = performance.now(); requestAnimationFrame(loop); }
    on = seen;
  }).observe(node);
}

/* Joint pairs */
const joints = { head: [200, 46], neck: [200, 112], sl: [138, 120], sr: [262, 120], el: [98, 206], er: [302, 206], wl: [112, 290], wr: [288, 290], hl: [130, 340], hr: [270, 340] };
const bones = ['head-neck', 'neck-sl', 'neck-sr', 'sl-el', 'el-wl', 'wl-hl', 'sr-er', 'er-wr', 'wr-hr'];
const names = Object.keys(joints), lines = [], dots = {};
const bodySvg = $('body');
let held = null;
names.forEach((a, i) => names.slice(i + 1).forEach(b => {
  const bone = bones.includes(`${a}-${b}`) || bones.includes(`${b}-${a}`);
  lines.push({ a, b, bone, node: shape(bodySvg, 'line', { class: bone ? 'bone' : 'thin' }) });
}));
names.forEach(k => { dots[k] = shape(bodySvg, 'circle', { r: k === 'head' ? 24 : 11 }); });
function place() {
  lines.forEach(({ a, b, node }) => {
    node.setAttribute('x1', joints[a][0]); node.setAttribute('y1', joints[a][1]);
    node.setAttribute('x2', joints[b][0]); node.setAttribute('y2', joints[b][1]);
    node.classList.toggle('hot', held === a || held === b);
  });
  names.forEach(k => { dots[k].setAttribute('cx', joints[k][0]); dots[k].setAttribute('cy', joints[k][1]); });
}
names.forEach(k => {
  dots[k].addEventListener('pointerdown', e => { held = k; dots[k].setPointerCapture(e.pointerId); place(); });
  dots[k].addEventListener('pointermove', e => {
    if (held !== k) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(bodySvg.getScreenCTM().inverse());
    joints[k] = [Math.max(26, Math.min(374, p.x)), Math.max(26, Math.min(364, p.y))];
    place();
  });
  ['pointerup', 'pointercancel'].forEach(t => dots[k].addEventListener(t, () => { held = null; place(); }));
});
place();
const jointSay = ['Neighboring joints describe how each limb bends.', 'Joints that share no bone describe how the body moves as a whole. They made up a large part of the features our model found most useful, too much to ignore.'];
choices($('pairs'), ['Connected', 'Not connected'], 1, i => { bodySvg.setAttribute('class', i ? 'all' : 'near'); $('pairsay').textContent = jointSay[i]; });

/* Gaze */
const gazeSvg = $('gaze');
let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const bell = () => (rand() + rand() + rand() + rand() - 2) / 1.2;
function drawRobot(g) {
  shape(g, 'rect', { x: 162, y: 76, width: 76, height: 62, rx: 24, class: 'part' });
  shape(g, 'circle', { cx: 184, cy: 106, r: 8, class: 'eye' }); shape(g, 'circle', { cx: 216, cy: 106, r: 8, class: 'eye' });
  shape(g, 'circle', { cx: 160, cy: 107, r: 9, class: 'part' }); shape(g, 'circle', { cx: 240, cy: 107, r: 9, class: 'part' });
  shape(g, 'rect', { x: 188, y: 138, width: 24, height: 12, class: 'part' });
  shape(g, 'rect', { x: 158, y: 148, width: 84, height: 88, rx: 18, class: 'part' });
  shape(g, 'circle', { cx: 200, cy: 182, r: 10, class: 'eye' });
  shape(g, 'path', { d: 'M150 164 L122 204 L142 244 M250 164 L278 204 L258 244', class: 'limb' });
  shape(g, 'path', { d: 'M178 236 V284 M222 236 V284', class: 'limb' });
}
function drawPerson(g) {
  shape(g, 'path', { d: 'M166 108 Q160 56 200 56 Q240 56 234 108 Z', class: 'hair' });
  shape(g, 'ellipse', { cx: 200, cy: 104, rx: 29, ry: 36, class: 'part' });
  shape(g, 'path', { d: 'M171 96 Q186 74 229 94 Q226 62 200 62 Q174 62 171 96 Z', class: 'hair' });
  shape(g, 'circle', { cx: 189, cy: 106, r: 3.5, class: 'eye' }); shape(g, 'circle', { cx: 211, cy: 106, r: 3.5, class: 'eye' });
  shape(g, 'path', { d: 'M190 122 Q200 130 210 122', class: 'smile' });
  shape(g, 'path', { d: 'M188 136 H212 V152 Q262 156 268 204 L276 284 H124 L132 204 Q138 156 188 152 Z', class: 'part' });
}
/* Mean horizontal and vertical gaze deviation, Table VII of the 2025 paper. Two units are drawn as one. */
const strayed = { robot: [202.5, 156.1], person: [213.3, 162.7] };
let points = [], pointAt = 0;
function gazeScene(robot) {
  gazeSvg.replaceChildren();
  seed = 7;
  shape(gazeSvg, 'rect', { x: 1, y: 1, width: 398, height: 388, rx: 6, class: 'frame' });
  (robot ? drawRobot : drawPerson)(shape(gazeSvg, 'g', { class: 'who' }));
  shape(gazeSvg, 'path', { d: 'M40 284 H360 L388 336 H12 Z', class: 'desk' });
  const [now, other] = robot ? [strayed.robot, strayed.person] : [strayed.person, strayed.robot];
  shape(gazeSvg, 'ellipse', { cx: 200, cy: 170, rx: now[0] / 2, ry: now[1] / 2, class: 'area' });
  shape(gazeSvg, 'ellipse', { cx: 200, cy: 170, rx: other[0] / 2, ry: other[1] / 2, class: 'other' });
  const spots = Array.from({ length: 23 }, () => [bell(), bell()]).flatMap(([x, y]) => [[x, y], [-x, -y]]);
  points = spots.map(([x, y]) => shape(gazeSvg, 'circle', {
    cx: 200 + now[0] / 2 * Math.max(-1.7, Math.min(1.7, 1.5 * x)),
    cy: 170 + now[1] / 2 * Math.max(-1.7, Math.min(1.7, 1.5 * y)),
    r: 5, class: calm ? 'look' : 'look off' }));
  pointAt = calm ? points.length : 0;
}
const gazeText = [
  "With the robot, the children's gaze strayed less: 202.5 units sideways and 156.1 up and down, on average.",
  'With a human therapist it strayed 4 to 5% more: 213.3 and 162.7. This suggests that the children focused better on the robot.'
];
choices($('partner'), ['With the robot', 'With a therapist'], 0, i => { gazeScene(i === 0); $('gazesay').textContent = gazeText[i]; });
let wait = 0;
if (!calm) whileSeen(gazeSvg, dt => {
  wait += dt;
  while (wait > 38 && pointAt < points.length) { wait -= 38; points[pointAt++].setAttribute('class', 'look'); }
  if (pointAt >= points.length) wait = 0;
});

/* Attack traffic */
const net = $('net'), NH = 270;
let W = 0, flow = [], mode = 2, clock = 0, tally = { ok: 0, flood: 0, sql: 0 }, layer, counts;
const gate = [0.36, 0.64];
function netScene() {
  const w = Math.round(net.clientWidth);
  if (!w || w === W) return;
  W = w;
  net.setAttribute('viewBox', `0 0 ${W} ${NH}`);
  net.replaceChildren();
  const small = W < 520;
  shape(net, 'line', { x1: 0, x2: W * 0.9, y1: 130, y2: 130, class: 'road' });
  layer = shape(net, 'g', {});
  gate.forEach((g, i) => {
    shape(net, 'rect', { x: W * g - 5, y: 52, width: 10, height: 156, rx: 3, class: 'gate' });
    shape(net, 'text', { x: W * g, y: 36, 'text-anchor': 'middle' }, small ? ['Traffic', 'Input'][i] : ['Traffic check', 'Input check'][i]);
  });
  const sx = W - (small ? 52 : 92), sw = small ? 46 : 74;
  [0, 1, 2].forEach(i => {
    shape(net, 'rect', { x: sx, y: 82 + i * 34, width: sw, height: 28, rx: 5, class: 'server' });
    shape(net, 'circle', { cx: sx + 13, cy: 96 + i * 34, r: 4, class: 'lamp' });
  });
  shape(net, 'text', { x: sx + sw, y: 66, 'text-anchor': 'end' }, 'Server');
  counts = [
    shape(net, 'text', { x: W * gate[0], y: 256, 'text-anchor': 'middle', class: 'bad' }),
    shape(net, 'text', { x: W * gate[1], y: 256, 'text-anchor': 'middle', class: 'bad' }),
    shape(net, 'text', { x: sx + sw, y: 256, 'text-anchor': 'end', class: 'good' })];
  resetNet();
}
/* Starts with traffic already on the road, so the picture is never empty */
function resetNet() {
  flow = []; clock = 0;
  if (!layer) return;
  layer.replaceChildren();
  for (let i = 0; i < 330; i++) moveNet(30);
  tally = { ok: 0, flood: 0, sql: 0 };
  if (calm) for (let i = 0; i < 260; i++) moveNet(30); else showCounts();
}
function showCounts() {
  const small = W < 520;
  counts[0].textContent = tally.flood ? `${tally.flood} ${small ? '' : 'stopped'}` : '';
  counts[1].textContent = tally.sql ? `${tally.sql} ${small ? '' : 'stopped'}` : '';
  counts[2].textContent = `${tally.ok} ${small ? '' : 'served'}`;
}
function send(kind) {
  const y = kind === 'flood' ? 130 + 62 * bell() : 130 + 30 * bell();
  const g = shape(layer, 'g', { class: kind });
  if (kind === 'sql') { shape(g, 'rect', { x: -34, y: -13, width: 68, height: 26, rx: 4 }); shape(g, 'text', { y: 5, 'text-anchor': 'middle' }, 'OR 1=1'); }
  else shape(g, 'circle', { r: kind === 'flood' ? 5 : 7 });
  flow.push({ kind, x: -20, y: Math.max(68, Math.min(192, y)), vy: 0, node: g, hit: false, speed: (kind === 'flood' ? 0.3 : 0.14) * Math.max(0.55, W / 1100), life: 1 });
}
const every = (dt, ms) => Math.floor((clock + dt) / ms) > Math.floor(clock / ms);
function moveNet(dt) {
  if (!W) return;
  if (every(dt, 520)) send('ok');
  if ((mode === 0 || mode === 2) && every(dt, 85)) send('flood');
  if ((mode === 1 || mode === 2) && every(dt, 1700)) send('sql');
  clock += dt;
  flow = flow.filter(p => {
    const stop = p.kind === 'flood' ? W * gate[0] - 12 : p.kind === 'sql' ? W * gate[1] - 42 : Infinity;
    if (!p.hit && p.x + p.speed * dt >= stop) { p.hit = true; p.x = stop; p.vy = -0.05; tally[p.kind]++; }
    if (p.hit) { p.vy += 0.0006 * dt; p.y += p.vy * dt; p.x -= 0.03 * dt; p.life -= dt / 650; }
    else p.x += p.speed * dt;
    const home = p.kind === 'ok' && p.x > W - (W < 520 ? 56 : 98);
    if (home) tally.ok++;
    if (home || p.life <= 0) { p.node.remove(); return false; }
    p.node.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    p.node.setAttribute('opacity', Math.max(0, p.life).toFixed(2));
    return true;
  });
  showCounts();
}
const netText = [
  'A flood of requests is stopped at the first check, so normal visitors still get through.',
  'An injected command looks like normal traffic, so the second check reads what was typed.',
  'Each check catches what the other cannot see. That is why we put them in one system.'
];
choices($('attack'), ['DDoS flood', 'SQL injection', 'Both at once'], 2, i => { mode = i; $('netsay').textContent = netText[i]; resetNet(); });
new ResizeObserver(netScene).observe(net);
if (!calm) whileSeen(net, moveNet);

/* Accuracy bars from the 2021 paper */
const models = [['KNN', 99.7, 81], ['Decision tree', 99.6, 80], ['Random forest', 95, 75]];
const bars = models.map(([name]) => {
  const row = el('div', '', { className: 'row' }), track = el('div', '', { className: 'rail' }), fill = el('i', ''), val = el('b', '');
  track.append(fill); row.append(el('span', name), track, val); $('bars').append(row);
  return { fill, val };
});
function showBars() {
  const k = $('fresh').checked ? 2 : 1;
  bars.forEach((b, i) => { b.fill.style.width = models[i][k] + '%'; b.val.textContent = models[i][k] + '%'; });
  $('bars').classList.toggle('low', k === 2);
  $('barsay').textContent = k === 2
    ? 'On unseen data the best model fell from 99.7% to 81%. The same question, whether a score holds for new cases, runs through my stroke work.'
    : 'In cross-validation on the training data, two of the three models look almost perfect.';
}
$('fresh').addEventListener('change', showBars);
showBars();

/* Numbers count up the first time they are seen */
if (!calm) {
  const seenOnce = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    seenOnce.unobserve(e.target);
    const node = e.target, full = node.textContent, goal = Number(node.dataset.up), places = (node.dataset.up.split('.')[1] || '').length;
    const rest = full.slice(node.dataset.up.length), start = performance.now();
    const step = now => {
      const u = Math.min(1, (now - start) / 900);
      node.textContent = u < 1 ? (goal * (1 - (1 - u) ** 3)).toFixed(places) + rest : full;
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), { threshold: 0.6 });
  document.querySelectorAll('[data-up]').forEach(n => seenOnce.observe(n));
}

/* BibTeX */
const bib = [
`@article{hassan2025automated,
  title={Automated Autism Assessment With Multimodal Data and Ensemble Learning: A Scalable and Consistent Robot-Enhanced Therapy Framework},
  author={Hassan, I. and Nahid, N. and Islam, M. and Hossain, S. and Schuller, B. and Ahad, M. A. R.},
  journal={IEEE Transactions on Neural Systems and Rehabilitation Engineering},
  volume={33}, pages={1191--1201}, year={2025}, doi={10.1109/TNSRE.2025.3546519}
}`,
`@inproceedings{hassan2022sensor,
  title={Sensor-based Severity Estimation of Autism Spectrum Disorder to Aid Robot-enhanced Therapy},
  author={Hassan, Iqbal and Islam, Minhajul and Nahid, Nazmun and Hossain, Shahera and Ahad, Md Atiqur Rahman},
  booktitle={Proceedings of the Annual Conference of Biomedical Fuzzy Systems Association},
  volume={35}, pages={D-4}, year={2022}, doi={10.24466/pacbfsa.35.0_D-4}
}`,
`@article{hashem2021proposed,
  title={A Proposed Technique for Simultaneously Detecting DDoS and SQL Injection Attacks},
  author={Hashem, Istiaque and Islam, Minhajul and Haque, Shazid Morshedul and Jabed, Zobaidul Islam and Sakib, Nazmus},
  journal={International Journal of Computer Applications},
  volume={183}, number={11}, pages={50--57}, year={2021}, doi={10.5120/ijca2021921428}
}`];
document.querySelectorAll('[data-bib]').forEach(b => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(bib[Number(b.dataset.bib)]); b.textContent = 'Copied'; }
  catch { b.textContent = 'Copy failed'; }
  setTimeout(() => { b.textContent = 'Copy BibTeX'; }, 1800);
}));

/* Jump menu */
const places = [
  ['Test report', '#run'], ['Research questions', '#research'], ['Large language models (LLMs)', '#llm'], ['Stroke rehabilitation', '#stroke'], ['Autism assessment', '#autism'], ['DDoS and SQL injection', '#attacks'],
  ['Publications', '#publications'], ['Software and education', '#background'], ['Contact', '#contact'],
  ['CV', $('cv').href], ...[...document.querySelectorAll('.links a:not(#cv)')].map(a => [a.textContent, a.href]),
  ...[...document.querySelectorAll('.pubs h3 a')].map(a => [a.textContent, a.href])
];
let hits = [], at = 0;
function list() {
  const q = $('find').value.trim().toLowerCase();
  hits = places.filter(p => p[0].toLowerCase().includes(q));
  at = Math.max(0, Math.min(at, hits.length - 1));
  $('hits').replaceChildren(...(hits.length ? hits.map(([name, href], i) => {
    const li = el('li', ''), a = el('a', name, { href });
    if (i === at) a.className = 'at';
    a.append(el('span', href.startsWith('#') || href.includes(location.href.split('#')[0] + '#') ? 'section' : 'link'));
    a.addEventListener('click', () => $('pal').close());
    li.append(a);
    return li;
  }) : [el('li', 'Nothing matches. Try "autism" or "CV".', { className: 'fine' })]));
}
function openMenu() { if ($('pal').open) return; $('find').value = ''; at = 0; list(); $('pal').showModal(); $('find').focus(); }
$('open').addEventListener('click', openMenu);
$('find').addEventListener('input', () => { at = 0; list(); });
$('pal').addEventListener('click', e => { if (e.target === $('pal')) $('pal').close(); });
$('pal').addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!hits.length) return;
    at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
    list();
    $('hits').children[at].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter' && e.target === $('find') && hits.length) { e.preventDefault(); $('hits').querySelector('.at').click(); }
});
document.addEventListener('keydown', e => {
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); openMenu(); }
});
