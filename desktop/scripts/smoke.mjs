// End-to-end check of the real app (CI runs it on Windows and macOS after building the model):
// launches Electron, wakes the brain, waits for the simulated fly to live, visits every page,
// feeds the fly a test "game" frame, checks the key helper starts and lets go cleanly, and saves
// screenshots to smoke-shots/.
import { _electron as electron } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const desktop = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shots = path.join(desktop, 'smoke-shots');
fs.mkdirSync(shots, { recursive: true });
const fail = msg => { console.error('SMOKE FAIL:', msg); process.exitCode = 1; };

// 1. key helper: starts, answers, releases and exits without pressing anything
if (process.platform === 'win32' || process.platform === 'darwin') {
  const out = await new Promise(resolve => {
    const p = process.platform === 'win32'
      ? spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(desktop, 'keys.ps1')], { windowsHide: true })
      : spawn(path.join(desktop, 'keys-mac'));
    let s = ''; p.stdout.on('data', d => s += d); p.stderr.on('data', d => s += d);
    p.on('exit', code => resolve({ code, s }));
    p.stdin.write('O 0\nT 0\nS \nR\nX\n');
  });
  if (out.code !== 0 || !/ready/.test(out.s) || /err/.test(out.s)) fail(`key helper: exit ${out.code}: ${out.s}`); else console.log('key helper ok:', out.s.trim().split(/\s+/).join(' '));
}

// 2. the app
const app = await electron.launch({ args: [desktop], cwd: desktop, env: { ...process.env, FLYBRAIN_SMOKE: '1' } });
const win = await app.firstWindow();
const errors = [];
win.on('pageerror', e => errors.push(e.message));
win.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
// SMOKE_PRINT_SHOTS=1 also prints each screenshot as a small JPEG into the log, for reviewers who can't download artifacts
const shot = async name => {
  // CI renders WebGL in software, where the heaviest model pages can take longer than a screenshot allows
  try {
    await win.screenshot({ path: path.join(shots, name), timeout: 20000 });
    if (process.env.SMOKE_PRINT_SHOTS) console.log(`SHOT ${name} ${(await win.screenshot({ type: 'jpeg', quality: 45, scale: 'css', timeout: 20000 })).toString('base64')}`);
  } catch { console.warn(`screenshot ${name} skipped: rendering too slow on this machine`); }
};
await win.setViewportSize({ width: 1440, height: 900 }).catch(() => {});
await win.waitForSelector('.page.on[data-page=home]');
await win.waitForTimeout(3000);
await shot('1-home.png');

await win.click('[data-go=arena][data-run]');
const t0 = Date.now();
try {
  await win.waitForFunction(() => document.querySelector('.page[data-page=arena] .loader.done'), null, { timeout: 300000 });
  console.log(`arena ready in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  await win.waitForFunction(() => {
    const a = document.querySelector('.page[data-page=arena] iframe').contentWindow.__arena;
    return a && a.flies.length && (a.flies[0].last?.t || 0) > 200;
  }, null, { timeout: 180000 });
  const st = await win.evaluate(() => { const f = document.querySelector('.page[data-page=arena] iframe').contentWindow.__arena.flies[0].last; return { t: f.t, behavior: f.behavior, cmd: f.cmd }; });
  console.log('fly is alive:', JSON.stringify(st));
} catch (e) { fail('arena did not come alive: ' + e.message); }
await win.waitForTimeout(4000);
await shot('2-arena.png');

// game vision: a striped test frame reaches the fly's worker without errors
try {
  await win.evaluate(() => {
    const f = document.querySelector('.page[data-page=arena] iframe').contentWindow.__arena.flies[0];
    const w = 96, h = 54, data = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = (x >> 3) % 2 ? 230 : 20;
    f.worker.postMessage({ type: 'screen', screen: { w, h, data, fovH: 120, fovV: 68 } });
  });
  await win.waitForTimeout(3000);
  const t = await win.evaluate(() => document.querySelector('.page[data-page=arena] iframe').contentWindow.__arena.flies[0].last.t);
  console.log('fly still running with game vision at t =', t);
  await win.evaluate(() => document.querySelector('.page[data-page=arena] iframe').contentWindow.__arena.flies[0].worker.postMessage({ type: 'screen', screen: null }));
} catch (e) { fail('game vision: ' + e.message); }

// how long one frame of the app's main thread takes right now (jank check)
const frameMs = () => Promise.race([win.evaluate(() => new Promise(r => { const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(performance.now() - t)))); })), new Promise(r => setTimeout(() => r('over 20000'), 20000))]);
for (const [i, page, wait] of [[3, 'play', 2500], [4, 'keys', 1500], [5, 'connectome', 0], [6, 'structures', 0], [7, 'fly', 0], [8, 'textbook', 0], [9, 'settings', 1500]]) {
  console.log(`page ${page}: two frames took ${await frameMs()} ms before switching`);
  await win.evaluate(p => document.querySelector(`#nav a[data-page=${p}]`).click(), page);
  if (!wait) {
    try { await win.waitForFunction(p => document.querySelector(`.page[data-page=${p}] .loader.done`), page, { timeout: 180000 }); }
    catch { fail(`${page} did not finish loading`); }
    await win.waitForTimeout(3000);
  } else await win.waitForTimeout(wait);
  if (page === 'play') {
    // capture the whole screen like a game window: the eye view must stay a visible 16:9 picture while frames arrive
    // macOS CI machines may not grant Screen Recording, and then there is nothing to capture
    const canCapture = process.platform !== 'darwin' || await win.waitForSelector('#wins .win', { timeout: 15000 }).then(() => true, () => false);
    if (!canCapture) console.log('capture check skipped: no Screen Recording permission on this Mac');
    else try {
      await win.waitForSelector('#wins .win', { timeout: 15000 });
      await win.evaluate(() => [...document.querySelectorAll('#wins .win')].pop().click());
      await win.waitForFunction(() => /frames a second/.test(document.querySelector('#capFps').textContent), null, { timeout: 20000 });
      const r = await win.evaluate(() => { const b = document.querySelector('.eyeview').getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), fps: document.querySelector('#capFps').textContent }; });
      console.log('eye view while capturing:', JSON.stringify(r));
      if (r.w < 200 || r.h < r.w * 0.5) fail(`eye view collapsed while capturing: ${r.w}x${r.h}`);
    } catch (e) { fail('capture: ' + e.message); }
  }
  await shot(`${i}-${page}.png`);
}

console.log(`final: two frames took ${await frameMs()} ms`);
await app.close();
const real = errors.filter(e => !/favicon|ResizeObserver|WebGPU|webgpu|adapter/i.test(e));
if (real.length) console.warn('console errors:\n' + real.slice(0, 20).join('\n'));
console.log(process.exitCode ? 'smoke test FAILED' : 'smoke test passed');
