// Fly Brain desktop shell: navigation, motion, the model frames, game control and settings.
import { DRIVES, PRESETS, defaultProfile, readDrives, resolveConflicts, KeyEngine, codeToVk, vkName, sanitizeProfile } from './drives.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const native = window.native || previewNative();

// ---------------- settings ----------------
const DEFAULTS = { gpu: true, vision: true, flies: '0', countdown: true, focusGame: true, capFps: '20', reduceMotion: false, fov: 120, gameVision: true, preset: 'wasd', profile: null, sidebar: true, lastWindow: '' };
const settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem('fb.settings') || '{}') };
settings.profile = sanitizeProfile(settings.profile || defaultProfile());
const save = () => localStorage.setItem('fb.settings', JSON.stringify(settings));

const root = document.documentElement;
const params = new URLSearchParams(location.search);
root.classList.toggle('mica', params.get('mica') === '1');
const MAC = params.get('os') === 'darwin';
root.classList.toggle('mac', MAC);
// One set of words for both apps: on a Mac, say Mac and show Mac shortcuts.
if (MAC) {
  const words = [[/for Windows/g, 'for Mac'], [/your PC/g, 'your Mac'], [/Ctrl ?\+? ?([KB])\b/g, '⌘$1']];
  const fix = s => words.reduce((t, [re, to]) => t.replace(re, to), s);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) n.nodeValue = fix(n.nodeValue);
  for (const el of document.querySelectorAll('[title]')) el.title = fix(el.title);
}
// keep the title bar's own controls clear of the Windows minimise/maximise/close buttons
const wco = navigator.windowControlsOverlay;
const fitTitlebar = () => { const r = wco?.visible && wco.getTitlebarAreaRect(); if (r && r.width > 0) root.style.setProperty('--wco-right', `${Math.max(0, innerWidth - r.x - r.width)}px`); };
fitTitlebar(); wco?.addEventListener('geometrychange', fitTitlebar); addEventListener('resize', fitTitlebar);
const applyMotion = () => root.classList.toggle('reduce', settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches);
applyMotion();

// ---------------- toast ----------------
let toastTimer = 0;
function toast(text, ms = 2600) {
  const t = $('#toast');
  t.innerHTML = '<i></i>'; t.append(text);
  t.classList.add('on'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), ms);
}

// ---------------- navigation ----------------
const TITLES = { home: 'Home', arena: 'Arena', connectome: 'Connectome', structures: 'Structures', fly: '3D fly', textbook: 'Textbook', play: 'Game control', keys: 'Key mappings', settings: 'Settings' };
let current = 'home';
$$('.page').forEach(p => $$('.rv', p).forEach((el, i) => el.style.setProperty('--i', i)));

function moveHighlight(page = current) {
  const a = $(`#nav a[data-page="${page}"]`), hl = $('#pillHl');
  hl.style.transform = `translateY(${a.offsetTop}px)`; hl.style.height = a.offsetHeight + 'px';
}
function go(page) {
  if (!TITLES[page]) return;
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.page === page));
  moveHighlight(page);
  $('#crumb').textContent = TITLES[page];
  if (page === current) return;
  const from = $(`.page[data-page="${current}"]`), to = $(`.page[data-page="${page}"]`);
  from.classList.add('leaving'); from.classList.remove('on');
  setTimeout(() => from.classList.remove('leaving'), 360);
  to.classList.add('on');
  current = page;
  if (to.classList.contains('frame')) loadFrame(page);
  markHidden();
  if (page === 'home') onHome();
  if (page === 'play') refreshWindows();
  updateBarShadow();
}
$$('#nav a').forEach(a => a.addEventListener('click', () => go(a.dataset.page)));
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { go(g.dataset.go); if (g.dataset.run) ensureArena(true); }
  const h = e.target.closest('[data-href]'); if (h) native.open(h.dataset.href);
});
function updateBarShadow() {
  const p = $(`.page[data-page="${current}"]`);
  $('#bar').classList.toggle('scrolled', p.scrollTop > 4 || p.classList.contains('frame'));
}
$$('.page').forEach(p => p.addEventListener('scroll', updateBarShadow, { passive: true }));

function setSidebar(open) {
  settings.sidebar = open; save();
  $('#app').classList.toggle('noside', !open);
}
setSidebar(settings.sidebar);
$('#toggleSide').onclick = () => setSidebar(!settings.sidebar);
addEventListener('resize', moveHighlight);

// ---------------- model frames ----------------
const frames = {};
const LOADER_TITLES = { arena: 'Waking the brain', connectome: 'Loading the connectome', structures: 'Loading structures', fly: 'Loading the 3D fly', textbook: 'Opening the textbook' };
function frameUrl(page) {
  const sec = $(`.page[data-page="${page}"]`);
  const u = new URL(sec.dataset.src, location.origin);
  if (page === 'arena') {
    if (+settings.flies > 0) u.searchParams.set('flies', settings.flies);
    if (!settings.gpu) u.searchParams.set('gpu', '0');
    if (!settings.vision) u.searchParams.set('vision', '0');
  }
  return u.toString();
}
function loadFrame(page, reload = false) {
  const sec = $(`.page[data-page="${page}"]`);
  let f = frames[page];
  if (f && !reload) return f;
  if (f) { f.iframe.remove(); f.loader.remove(); }
  const loader = document.createElement('div');
  loader.className = 'loader';
  loader.innerHTML = `<div class="spin"></div><b>${LOADER_TITLES[page]}</b><span></span><div class="track"><i></i></div>`;
  const iframe = document.createElement('iframe');
  iframe.title = TITLES[page];
  iframe.allow = 'cross-origin-isolated; fullscreen';
  iframe.src = frameUrl(page);
  sec.append(loader, iframe);
  f = frames[page] = { iframe, loader, ready: false, page };
  iframe.addEventListener('load', () => { skin(iframe); checkFrame(f); });
  return f;
}
// The model pages get the app's look: one stylesheet injected as early as the document exists.
function skin(iframe) {
  const doc = iframe.contentDocument, w = iframe.contentWindow;
  if (!doc || !doc.head || doc.getElementById('fb-skin')) return;
  const l = doc.createElement('link'); l.id = 'fb-skin'; l.rel = 'stylesheet'; l.href = '/skin/model.css';
  doc.head.append(l);
  // Hidden pages stop drawing (the arena keeps 4 frames a second), so the GPU and the app's one main thread
  // stay free for the page you're on and for your game. The arena's simulation runs in workers, unaffected.
  if (!w.__fbPatched) {
    const raf = w.requestAnimationFrame.bind(w), queue = [];
    w.requestAnimationFrame = cb => { if (!w.__fbHidden) return raf(cb); if (w.__fbSlow) return w.setTimeout(() => raf(cb), 250); queue.push(cb); return 0; };
    w.__fbResume = () => { for (const cb of queue.splice(0)) raf(cb); };
    w.__fbPatched = true;
  }
  w.__fbSlow = iframe.closest('.page').dataset.page === 'arena';
  w.__fbHidden = iframe.closest('.page') !== $(`.page[data-page="${current}"]`);
  // app shortcuts keep working while a model page has focus
  doc.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && /^[kb]$/i.test(e.key)) { e.preventDefault(); dispatchEvent(new KeyboardEvent('keydown', { key: e.key, ctrlKey: true })); } });
}
function markHidden() {
  for (const f of Object.values(frames)) { const w = f.iframe.contentWindow; if (!w) continue; w.__fbHidden = f.page !== current; if (!w.__fbHidden) w.__fbResume?.(); }
}
function checkFrame(f) {
  const doc = f.iframe.contentDocument; if (!doc) return;
  skin(f.iframe);
  const loading = doc.getElementById('loading'), st = doc.getElementById('status');
  if (st && !f.ready) f.loader.querySelector('span').textContent = st.textContent.replace(/…$/, '').replace(/^./, c => c.toUpperCase());
  if (!f.ready && doc.readyState === 'complete' && doc.contentType !== 'text/html') {
    // the bundled model file is missing: say so instead of spinning forever
    f.loader.querySelector('.spin').style.display = 'none'; f.loader.querySelector('.track').style.display = 'none';
    f.loader.querySelector('b').textContent = 'This part of Fly Brain is missing';
    f.loader.querySelector('span').textContent = 'Reinstall the app from fly-brain-web.vercel.app to get it back.';
    return;
  }
  const ready = doc.readyState === 'complete' && (!loading || loading.classList.contains('done'));
  if (ready && !f.ready) { f.ready = true; f.loader.classList.add('done'); f.iframe.classList.add('ready'); if (f.page === 'arena') onArenaReady(); }
}
setInterval(() => { for (const f of Object.values(frames)) checkFrame(f); }, 120);

// ---------------- arena + brain status ----------------
const arena = () => frames.arena?.ready ? frames.arena.iframe.contentWindow.__arena : null;
const arenaDoc = () => frames.arena?.iframe.contentDocument;
const arenaRunning = () => /pause/i.test(arenaDoc()?.getElementById('play')?.textContent || '');
let wantRun = false;
function ensureArena(run) {
  if (run) wantRun = true;
  loadFrame('arena');
  if (frames.arena.ready) onArenaReady();
}
function onArenaReady() {
  if (wantRun && !arenaRunning()) arenaDoc()?.getElementById('play')?.click();
  wantRun = false;
}
function arenaClick(id) { ensureArena(false); const b = arenaDoc()?.getElementById(id); if (b) b.click(); else toast('The arena is still waking up'); }

function brainStatus() {
  const a = arena(), chip = $('#brainChip'), txt = $('span', chip);
  let title, sub;
  if (!frames.arena) { chip.className = 'chip'; title = 'Brain asleep'; $('#liveSim').textContent = 'Asleep'; sub = 'Wake the brain to watch it run'; }
  else if (!a) { chip.className = 'chip busy'; title = 'Waking the brain'; $('#liveSim').textContent = 'Waking…'; sub = frames.arena.loader.querySelector('span').textContent || 'Loading the connectome'; }
  else {
    const running = arenaRunning(), n = a.flies.length;
    const t = Math.max(0, ...a.flies.map(f => f.last?.t || 0)) / 1000;
    const rt = arenaDoc().getElementById('rt')?.textContent || '–';
    chip.className = running ? 'chip on' : 'chip';
    title = running ? `Brain awake · ${n} fl${n === 1 ? 'y' : 'ies'}` : 'Brain paused';
    $('#liveSim').textContent = running ? `${t.toFixed(1)} s lived` : 'Paused';
    sub = `${n} fl${n === 1 ? 'y' : 'ies'} · ${rt}× real time`;
  }
  txt.textContent = title; $('#liveSub').textContent = sub;
  $('#arenaDot').hidden = !(a && arenaRunning());
  // fly picker on the Play page
  if (a) {
    const sel = $('#flyPick'), have = sel.options.length;
    if (have !== a.flies.length && a.flies.length) {
      const v = sel.value;
      sel.innerHTML = a.flies.map((f, i) => `<option value="${i}">Fly ${i + 1}${f.sex === 'f' ? ' (female)' : ''}</option>`).join('');
      sel.value = v < a.flies.length ? v : '0';
    }
  }
}
setInterval(brainStatus, 500);
$('#brainChip').onclick = () => go('arena');

// ---------------- home ----------------
let brainStarted = false, counted = false;
function onHome() {
  if (!brainStarted) {
    brainStarted = true;
    import('./brain.js').then(({ makeBrain }) => makeBrain($('#heroBrain'), { intro: true, zoom: 0.92 }).setMode('all')).catch(e => console.error(e));
  }
  if (!counted) {
    counted = true;
    for (const el of $$('[data-count]')) {
      const target = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now(), dur = root.classList.contains('reduce') ? 1 : 1500;
      const step = now => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(2, -10 * p); el.textContent = Math.round(target * (p === 1 ? 1 : e)).toLocaleString('en-US') + suf; if (p < 1) requestAnimationFrame(step); };
      setTimeout(() => requestAnimationFrame(step), 350);
    }
  }
}
$$('.card').forEach(c => c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`); }));
onHome();
// entrance: let the first page animate in like every other
{ const home = $('.page[data-page="home"]'); home.classList.remove('on'); requestAnimationFrame(() => requestAnimationFrame(() => home.classList.add('on'))); }

// ---------------- game control: windows + vision ----------------
let windows = [], picked = null, stream = null, video = null, capTimer = 0;
const SMALL_W = 96, SMALL_H = 54;
const small = new OffscreenCanvas(SMALL_W, SMALL_H), sctx = small.getContext('2d', { willReadFrequently: true });
let lastLum = null, capCount = 0, capT0 = performance.now();

async function refreshWindows() {
  const btn = $('#refreshWins'); btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin');
  try { windows = await native.capture.list(); } catch (e) { windows = []; console.error(e); }
  const box = $('#wins');
  if (!windows.length) {
    box.innerHTML = MAC
      ? '<p class="empty">No windows to show. Open your game, and allow Fly Brain under Screen Recording in System Settings, then quit and reopen Fly Brain. <a id="openScreenPrivacy">Open Screen Recording settings</a></p>'
      : '<p class="empty">No windows to show. Open your game, then refresh.</p>';
    $('#openScreenPrivacy')?.addEventListener('click', () => native.privacy('ScreenCapture'));
    return;
  }
  box.innerHTML = '';
  windows.sort((a, b) => a.screen - b.screen).forEach((w, i) => {
    const b = document.createElement('button');
    b.className = 'win' + (picked?.id === w.id ? ' sel' : ''); b.style.setProperty('--i', i); b.title = w.name;
    b.innerHTML = `<img class="th" alt=""><span class="nm">${w.icon ? '<img alt="">' : ''}<span></span></span><i class="ck"><svg><use href="#i-check"/></svg></i>`;
    $('img.th', b).src = w.thumb; if (w.icon) $('.nm img', b).src = w.icon;
    $('.nm span', b).textContent = w.screen ? `Whole screen: ${w.name}` : w.name;
    b.onclick = () => pickWindow(w);
    box.append(b);
  });
  // re-pick the last window if it is still open
  if (!picked && settings.lastWindow) { const w = windows.find(x => x.name === settings.lastWindow && !x.screen); if (w) pickWindow(w, true); }
}
$('#refreshWins').onclick = refreshWindows;

async function pickWindow(w, quiet = false) {
  if (running) await stopControl();
  picked = w; settings.lastWindow = w.screen ? '' : w.name; save();
  $$('#wins .win').forEach(b => b.classList.toggle('sel', b.title === w.name));
  stopCapture();
  try {
    await native.capture.choose(w.id);
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false });
    video = document.createElement('video'); video.muted = true; video.srcObject = stream; await video.play();
    stream.getVideoTracks()[0].addEventListener('ended', () => { stopCapture(); toast(`${w.name} closed`); setRun(); });
    startCapture();
    if (!quiet) toast(`The fly is watching ${w.screen ? 'your screen' : w.name}`);
  } catch (e) { console.error(e); toast("Couldn't capture that window"); picked = null; }
  setRun();
}
function startCapture() {
  clearInterval(capTimer);
  capTimer = setInterval(captureTick, 1000 / +settings.capFps);
  capCount = 0; capT0 = performance.now(); // so the first reading isn't averaged over the time before capture started
  $('.eyeview').classList.add('capturing');
}
function stopCapture() {
  clearInterval(capTimer); capTimer = 0;
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null; video = null; lastLum = null;
  sendScreen(null);
  $('.eyeview').classList.remove('capturing'); $('#capFps').textContent = 'Not capturing';
}
function captureTick() {
  if (!video || video.readyState < 2) return;
  sctx.drawImage(video, 0, 0, SMALL_W, SMALL_H);
  const px = sctx.getImageData(0, 0, SMALL_W, SMALL_H).data, lum = new Uint8Array(SMALL_W * SMALL_H);
  for (let i = 0, j = 0; i < lum.length; i++, j += 4) lum[i] = (px[j] * 54 + px[j + 1] * 183 + px[j + 2] * 19) >> 8;
  lastLum = lum;
  if (settings.gameVision) sendScreen(lum);
  capCount++;
  const now = performance.now();
  if (now - capT0 > 1000) { $('#capFps').textContent = `${Math.round(capCount * 1000 / (now - capT0))} frames a second`; capCount = 0; capT0 = now; }
  if (current === 'play') drawEye();
}
let screenSentTo = null;
function sendScreen(lum) {
  const f = arena()?.flies[+$('#flyPick').value];
  // a different fly was picked: give the previous one its own eyes back
  if (screenSentTo && screenSentTo !== f) { screenSentTo.worker.postMessage({ type: 'screen', screen: null }); screenSentTo = null; }
  if (!f?.ready) return;
  const fovH = +settings.fov, fovV = Math.min(170, fovH * SMALL_H / SMALL_W);
  f.worker.postMessage({ type: 'screen', screen: lum ? { w: SMALL_W, h: SMALL_H, data: lum, fovH, fovV } : null });
  screenSentTo = lum ? f : null;
}
// What the fly sees: the frame resampled onto a hexagonal lattice of ommatidia.
const eye = $('#eyeCanvas'), ectx = eye.getContext('2d');
function drawEye() {
  const W = eye.width, H = eye.height, r = 7.2, dx = r * 1.75, dy = r * 1.52;
  ectx.clearRect(0, 0, W, H);
  for (let row = 0, y = r; y < H; row++, y += dy) for (let x = row % 2 ? r + dx / 2 : r; x < W; x += dx) {
    const v = lastLum ? lastLum[Math.min(SMALL_H - 1, (y / H * SMALL_H) | 0) * SMALL_W + Math.min(SMALL_W - 1, (x / W * SMALL_W) | 0)] / 255 : 0.08;
    const cx = (x - W / 2) / (W / 2), cy = (y - H / 2) / (H / 2), vig = Math.max(0, 1 - 0.35 * (cx * cx + cy * cy));
    ectx.fillStyle = `rgba(${150 + 105 * v | 0},${235 + 20 * v | 0},${215 + 40 * v | 0},${(0.06 + 0.94 * v) * vig})`;
    ectx.beginPath(); ectx.arc(x, y, r * 0.86, 0, 6.283); ectx.fill();
  }
}
drawEye();
$('#optVision').checked = settings.gameVision;
$('#optVision').onchange = e => { settings.gameVision = e.target.checked; save(); if (!settings.gameVision) sendScreen(null); };
const fov = $('#optFov');
const showFov = () => { $('#fovLabel').textContent = `${settings.fov}° wide`; fov.style.setProperty('--p', `${(settings.fov - 60) / 1.4}%`); };
fov.value = settings.fov; showFov();
fov.oninput = () => { settings.fov = +fov.value; save(); showFov(); };

// ---------------- game control: drives -> keys ----------------
const engine = new KeyEngine();
let running = false, counting = 0, focused = true;
function renderDriveCards() {
  $('#drives').innerHTML = DRIVES.map(d => `<div class="drive" data-d="${d.id}"><div class="top"><b>${d.label}</b><span class="cap"></span></div><div class="meter"><i></i><u></u></div><small></small></div>`).join('');
  syncDriveCards();
}
function syncDriveCards() {
  for (const d of DRIVES) {
    const el = $(`.drive[data-d="${d.id}"]`), p = settings.profile[d.id];
    el.classList.toggle('off', !p.on);
    $('.cap', el).textContent = p.on ? vkName(p.key) : 'Off';
    $('.meter u', el).style.setProperty('--th', `${p.press * 100}%`);
  }
}
renderDriveCards();
function driveTick() {
  const f = arena()?.flies[+$('#flyPick').value];
  const levels = resolveConflicts(readDrives(f?.last));
  const keys = running ? engine.update(levels, settings.profile) : new Set();
  if (running) native.keys.hold([...keys]);
  if (current !== 'play') return;
  for (const d of DRIVES) {
    const el = $(`.drive[data-d="${d.id}"]`), v = levels[d.id];
    $('.meter i', el).style.setProperty('--v', v.toFixed(3));
    $('small', el).textContent = `${Math.round(v * 100)}% · ${d.source}`;
    el.classList.toggle('down', running && keys.has(settings.profile[d.id].key) && engine.down.has(d.id));
  }
}
setInterval(driveTick, 50);

function setRun() {
  const bar = $('#runbar'), btn = $('#runBtn'), name = picked ? (picked.screen ? 'your screen' : picked.name) : '';
  bar.classList.remove('ready', 'running', 'waiting');
  if (running) {
    bar.classList.add(focused ? 'running' : 'waiting');
    $('#runTitle').textContent = focused ? 'The fly is playing' : 'Waiting for the game';
    $('#runSub').textContent = focused ? `Pressing keys in ${name}. F8 stops it from anywhere.` : `Keys are paused until ${name} is in front.`;
    btn.className = 'btn danger lg'; $('span', btn).textContent = 'Stop'; $('use', btn).setAttribute('href', '#i-pause');
  } else {
    if (picked) bar.classList.add('ready');
    $('#runTitle').textContent = picked ? 'Ready to play' : 'Ready when you are';
    $('#runSub').textContent = picked ? `The fly will drive ${name}.` : 'Pick a window below, then start.';
    btn.className = 'btn primary lg'; $('span', btn).textContent = 'Start'; $('use', btn).setAttribute('href', '#i-play');
  }
  $('#gameChip').hidden = !running; $('#playDot').hidden = !running;
}
async function startControl() {
  if (running || counting) return;
  if (!picked) { go('play'); toast('Pick a window for the fly to play first'); return; }
  // macOS: posting keys needs Accessibility; ask before the countdown, not mid-game
  if (MAC && !(await native.keys.trusted(true))) {
    toast('Allow Fly Brain under Accessibility in System Settings, then press Start again', 6000);
    native.privacy('Accessibility');
    return;
  }
  ensureArena(true);
  if (settings.countdown) {
    const my = ++counting; const cd = $('#countdown'), num = $('#cdNum');
    cd.hidden = false;
    for (const n of [3, 2, 1]) {
      num.textContent = n; num.classList.remove('tick'); void num.offsetWidth; num.classList.add('tick');
      $('#cdSub').textContent = n === 3 ? `Get ready: the fly takes over ${picked.screen ? 'your screen' : picked.name}` : 'Press F8 any time to stop';
      if (n === 1 && settings.focusGame) native.keys.focus();
      await sleep(900); if (counting !== my) return;
    }
    cd.hidden = true; counting = 0;
  }
  const r = await native.keys.target(picked.id);
  if (settings.focusGame) native.keys.focus();
  engine.reset(); focused = true; running = true; setRun();
  if (!r.ok) toast("Key output isn't available on this computer. The fly still sees and drives the meters.", 4200);
  else toast('The fly is playing. Press F8 to stop.');
}
async function stopControl() {
  if (counting) { counting = 0; $('#countdown').hidden = true; }
  if (!running) return;
  running = false; engine.reset();
  await native.keys.release();
  setRun(); toast('Game control stopped');
}
$('#runBtn').onclick = () => running ? stopControl() : startControl();
$('#gameChip').onclick = stopControl;
native.onHotkey(({ stop } = {}) => { if (stop || running || counting) stopControl(); else startControl(); });
native.keys.onStatus(s => {
  if (s.state === 'focus') { focused = s.focused; if (running) setRun(); }
  else if (s.state === 'error') console.warn('keys:', s.message);
  else if (s.state === 'permission' && !s.granted && running) toast('Keys are blocked until Fly Brain is allowed under Accessibility in System Settings', 6000);
  else if (s.state === 'stopped' && running) { running = false; setRun(); toast('Key output stopped'); }
});
setRun();

// ---------------- key mappings ----------------
let listening = null;
function renderMaps() {
  const box = $('#maps');
  box.innerHTML = DRIVES.map(d => `<div class="map" data-d="${d.id}">
    <input type="checkbox" class="sw">
    <span class="nm"><b>${d.label}</b><small>${d.source}</small></span>
    <button class="th"></button>
    <button class="keycap"></button>
    <div class="more"><div>
      <label>Press at <input type="range" min="2" max="100" step="1" data-k="press"><output></output></label>
      <label>Release at <input type="range" min="0" max="100" step="1" data-k="release"><output></output></label>
    </div></div></div>`).join('');
  for (const d of DRIVES) {
    const row = $(`.map[data-d="${d.id}"]`), p = () => settings.profile[d.id];
    $('.sw', row).onchange = e => { p().on = e.target.checked; changed(); };
    $('.th', row).onclick = () => row.classList.toggle('open');
    // While listening, clicking the cap itself binds that mouse button (left, right or middle).
    let justBound = false;
    $('.keycap', row).onclick = e => { e.stopPropagation(); if (justBound) { justBound = false; return; } listen(d.id); };
    $('.keycap', row).addEventListener('mousedown', e => { if (listening !== d.id) return; e.preventDefault(); justBound = e.button === 0; bind(d.id, { 0: 1, 1: 4, 2: 2 }[e.button] || 1); });
    $('.keycap', row).addEventListener('contextmenu', e => e.preventDefault());
    for (const r of $$('input[type=range]', row)) r.oninput = () => {
      const k = r.dataset.k; p()[k] = +r.value / 100;
      if (k === 'press' && p().release > p().press) p().release = p().press;
      if (k === 'release' && p().release > p().press) p().press = p().release;
      changed(false);
    };
  }
  syncMaps();
}
function syncMaps() {
  for (const d of DRIVES) {
    const row = $(`.map[data-d="${d.id}"]`), p = settings.profile[d.id];
    $('.sw', row).checked = p.on;
    $('.th', row).textContent = `${Math.round(p.press * 100)}% press · ${Math.round(p.release * 100)}% release`;
    const cap = $('.keycap', row);
    cap.classList.toggle('listen', listening === d.id);
    cap.textContent = listening === d.id ? 'Press a key or click' : vkName(p.key);
    for (const r of $$('input[type=range]', row)) { const v = Math.round(p[r.dataset.k] * 100); if (+r.value !== v) r.value = v; r.style.setProperty('--p', `${v}%`); r.nextElementSibling.textContent = `${v}%`; }
  }
  $$('#presetSeg button').forEach(b => b.classList.toggle('on', b.dataset.preset === settings.preset));
  const on = $('#presetSeg button.on'), hl = $('#presetSeg .seg-hl');
  if (on) { hl.style.width = on.offsetWidth + 'px'; hl.style.transform = `translateX(${on.offsetLeft}px)`; }
  syncDriveCards();
}
function changed(custom = true) { if (custom) settings.preset = 'custom'; save(); syncMaps(); }
function listen(id) { listening = listening === id ? null : id; syncMaps(); }
function bind(id, vk) { settings.profile[id].key = vk; settings.profile[id].on = true; listening = null; settings.preset = 'custom'; save(); syncMaps(); }
addEventListener('keydown', e => {
  if (!listening) return;
  e.preventDefault(); e.stopPropagation();
  if (e.code === 'Escape') { listening = null; syncMaps(); return; }
  const vk = codeToVk(e.code);
  if (!vk) { toast(e.code === 'F8' ? 'F8 is the stop key, so it stays free' : "That key can't be used"); return; }
  bind(listening, vk);
}, true);
addEventListener('mousedown', e => { if (listening && !e.target.closest('.keycap')) { listening = null; syncMaps(); } }, true);
$$('#presetSeg button').forEach(b => b.onclick = () => {
  const k = b.dataset.preset; settings.preset = k;
  if (PRESETS[k]) settings.profile = structuredClone(PRESETS[k].map);
  save(); syncMaps();
});
$('#resetMap').onclick = () => { settings.preset = 'wasd'; settings.profile = defaultProfile(); save(); syncMaps(); toast('Mappings reset to WASD'); };
$('#exportMap').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'Fly Brain', kind: 'key-profile', version: 1, profile: settings.profile }, null, 2)], { type: 'application/json' }));
  a.download = 'fly-brain-keys.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$('#importMap').onclick = () => $('#importFile').click();
$('#importFile').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try { const j = JSON.parse(await file.text()); settings.profile = sanitizeProfile(j.profile || j); settings.preset = 'custom'; save(); syncMaps(); toast('Profile imported'); }
  catch { toast("That file isn't a Fly Brain key profile"); }
};
renderMaps();

// ---------------- settings ----------------
const ARENA_KEYS = ['gpu', 'vision', 'flies'];
for (const el of $$('[data-set]')) {
  const k = el.dataset.set;
  if (el.type === 'checkbox') el.checked = !!settings[k]; else el.value = settings[k];
  el.onchange = () => {
    settings[k] = el.type === 'checkbox' ? el.checked : el.value; save();
    if (k === 'reduceMotion') applyMotion();
    if (k === 'capFps' && capTimer) startCapture();
    if (ARENA_KEYS.includes(k) && frames.arena) { const was = arenaRunning(); if (running) stopControl(); loadFrame('arena', true); if (was) wantRun = true; toast('Restarting the arena with the new setting'); }
  };
}
native.info().then(info => {
  $('#verLabel').textContent = info.version;
  if (info.model?.commit) $('#modelCommit').textContent = `Built from commit ${info.model.commit.slice(0, 7)}.`;
});
let updReady = false;
$('#updBtn').onclick = async () => {
  if (updReady) return native.update.install();
  $('#updText').textContent = 'Checking for updates…';
  const r = await native.update.check();
  if (r.state === 'unavailable') $('#updText').textContent = 'Updates are available in the installed app.';
  if (r.state === 'update-not-available') $('#updText').textContent = "You're up to date.";
  if (r.state === 'manual') { // Mac beta: no self-update yet, so the button opens the download page
    updReady = true; $('#updText').textContent = `Version ${r.version} is out. Download it to update.`;
    $('#updBtn').textContent = 'Download update'; $('#updBtn').classList.add('primary'); $('#updDot').hidden = false;
  }
  if (r.state === 'error') $('#updText').textContent = "Couldn't check for updates right now.";
};
native.update.onStatus(s => {
  const t = $('#updText');
  if (s.state === 'checking-for-update') t.textContent = 'Checking for updates…';
  else if (s.state === 'update-available') t.textContent = `Downloading version ${s.version}…`;
  else if (s.state === 'download-progress') t.textContent = `Downloading the update… ${Math.round(s.percent || 0)}%`;
  else if (s.state === 'update-not-available') t.textContent = "You're up to date.";
  else if (s.state === 'error') t.textContent = "Couldn't check for updates right now.";
  else if (s.state === 'update-downloaded') {
    updReady = true; t.textContent = `Version ${s.version} is ready to install.`;
    $('#updBtn').textContent = 'Restart to update'; $('#updBtn').classList.add('primary'); $('#updDot').hidden = false;
    toast(`Fly Brain ${s.version} is ready. Restart from Settings to update.`, 5000);
  }
});

// ---------------- command palette ----------------
const ICON = { home: 'i-home', arena: 'i-arena', connectome: 'i-brain', structures: 'i-hex', fly: 'i-fly', textbook: 'i-book', play: 'i-game', keys: 'i-keys', settings: 'i-gear' };
const actions = () => [
  ...Object.entries(TITLES).map(([k, t]) => ({ t, hint: 'Page', icon: ICON[k], run: () => go(k) })),
  { t: arenaRunning() ? 'Pause the brain' : 'Wake the brain', hint: 'Arena', icon: 'i-play', run: () => { if (frames.arena?.ready) arenaClick('play'); else { go('arena'); ensureArena(true); } } },
  { t: running ? 'Stop game control' : 'Start game control', hint: 'F8', icon: 'i-game', run: () => running ? stopControl() : startControl() },
  { t: 'Add a fly', hint: 'Arena', icon: 'i-fly', run: () => arenaClick('addFly') },
  { t: 'Add a female fly', hint: 'Arena', icon: 'i-fly', run: () => arenaClick('addFemale') },
  { t: 'Launch a looming threat', hint: 'Arena', icon: 'i-arena', run: () => arenaClick('threat') },
  { t: settings.sidebar ? 'Hide the sidebar' : 'Show the sidebar', hint: MAC ? '⌘B' : 'Ctrl B', icon: 'i-side', run: () => setSidebar(!settings.sidebar) },
  { t: 'Check for updates', hint: 'Settings', icon: 'i-refresh', run: () => { go('settings'); $('#updBtn').click(); } },
];
let palItems = [], palSel = 0;
function openPalette() { const p = $('#palette'); p.hidden = false; $('#palInput').value = ''; renderPalette(); $('#palInput').focus(); }
function closePalette() { $('#palette').hidden = true; }
function renderPalette() {
  const q = $('#palInput').value.trim().toLowerCase();
  palItems = actions().filter(a => !q || a.t.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q));
  palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
  $('#palList').innerHTML = palItems.map((a, i) => `<button class="${i === palSel ? 'on' : ''}" data-i="${i}"><svg><use href="#${a.icon}"/></svg>${a.t}<small>${a.hint}</small></button>`).join('') || '<p class="empty">Nothing matches.</p>';
}
$('#palInput').oninput = () => { palSel = 0; renderPalette(); };
$('#palList').onclick = e => { const b = e.target.closest('button'); if (b) { closePalette(); palItems[+b.dataset.i].run(); } };
$('#palette').onclick = e => { if (e.target.id === 'palette') closePalette(); };
$('#openPalette').onclick = openPalette;
addEventListener('keydown', e => {
  if (listening) return;
  const pal = !$('#palette').hidden;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal ? closePalette() : openPalette(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); setSidebar(!settings.sidebar); return; }
  if (e.key === 'Escape') { if (counting) stopControl(); if (pal) closePalette(); return; }
  if (!pal) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palItems.length) % Math.max(1, palItems.length); renderPalette(); $('#palList button.on')?.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter' && palItems[palSel]) { e.preventDefault(); closePalette(); palItems[palSel].run(); }
});

requestAnimationFrame(() => { moveHighlight(); syncMaps(); });

// ---------------- preview without Electron (design checks in a plain browser) ----------------
function previewNative() {
  const noop = () => () => {};
  const thumb = (a, b) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="16" height="9" fill="url(#g)"/></svg>`)}`;
  return {
    info: async () => ({ version: '2.0.0', platform: 'preview', keys: false, model: {} }),
    open: async url => window.open(url, '_blank'),
    onFocus: noop,
    capture: { list: async () => [['Minecraft', '#3a7d44', '#7cb342'], ['Hollow Knight', '#1b2735', '#4a6b8a'], ['Celeste', '#5b2a86', '#e94e77'], ['Notepad', '#ddd', '#aaa']].map(([n, a, b], i) => ({ id: 'window:' + (i + 1) + ':0', name: n, screen: false, thumb: thumb(a, b), icon: null })).concat([{ id: 'screen:0:0', name: 'Display 1', screen: true, thumb: thumb('#111', '#333') }]), choose: async () => true },
    privacy: async () => {},
    keys: { target: async () => ({ ok: false }), hold: () => {}, release: async () => {}, focus: async () => {}, trusted: async () => true, onStatus: noop },
    onHotkey: noop,
    update: { check: async () => ({ state: 'unavailable' }), install: async () => {}, onStatus: noop },
  };
}
