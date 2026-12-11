// Builds the open-source fly brain (github.com/Lulzx/fly-brain, MIT) into desktop/model/, so the app
// ships the whole simulation and its data and runs offline. Pinned to one commit for reproducible builds.
// Two small patches add game vision: the worker accepts a 'screen' frame, and each eye column inside
// the screen's field of view sees that frame's brightness instead of the arena.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'https://github.com/Lulzx/fly-brain.git';
const COMMIT = 'ba0b4f815c00e81a2ef1f36165df2b1891e5e39c';
const here = path.dirname(fileURLToPath(import.meta.url));
const desktop = path.resolve(here, '..');
const work = path.join(desktop, '.model-src');
const out = path.join(desktop, 'model');

const run = (cmd, args, cwd, extra = {}) => execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, ...extra } });

if (!fs.existsSync(path.join(work, '.git'))) {
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  run('git', ['init', '-q'], work);
  run('git', ['remote', 'add', 'origin', REPO], work);
}
run('git', ['fetch', '-q', '--depth', '1', 'origin', COMMIT], work);
run('git', ['-c', 'core.autocrlf=false', 'checkout', '-q', '-f', COMMIT], work);   // exact upstream bytes on Windows too
run('git', ['clean', '-qfdx', '-e', 'node_modules'], work);

// ---- patches (fail loudly if upstream moved) ----
function patch(file, anchor, insert, where = 'after') {
  const p = path.join(work, file);
  const src = fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');   // Windows checkouts may have CRLF
  const n = src.split(anchor).length - 1;
  if (n !== 1) throw new Error(`patch anchor found ${n} times in ${file}: ${anchor.slice(0, 60)}`);
  fs.writeFileSync(p, src.replace(anchor, where === 'after' ? anchor + insert : insert + anchor));
}
patch('src/sim/fly.worker.js', "  else if (m.type === 'others')",
  "  else if (m.type === 'screen') { if (env) env.screen = m.screen; }   // Fly Brain desktop: game window as vision\n", 'before');
patch('src/sim/vision.js', '    this.vec = new Array(this.n * 3).fill(0);',
  '\n    this.dirsT = this.sides.flatMap(sd => fvmap.eyes[sd].dirs);   // thorax frame: x forward, y left, z up');
patch('src/sim/vision.js', '    this.lumEye[0].set(this.lum.subarray(0, this.nCol)); this.lumEye[1].set(this.lum.subarray(this.nCol));\n  }',
  `    // Fly Brain desktop: a captured game window fills the frontal field of view (env.screen = { w, h, data: Uint8Array
    // luminance, fovH, fovV } in degrees). Columns outside it see a dim, uniform surround, so only the game moves.
    const S = env.screen;
    if (S && S.data && S.w > 0 && S.h > 0) {
      const hh = S.fovH * Math.PI / 360, hv = S.fovV * Math.PI / 360;
      for (let r = 0; r < n; r++) {
        const d = this.dirsT[r], az = Math.atan2(d[1], d[0]), el = Math.atan2(d[2], Math.hypot(d[0], d[1]));
        if (Math.abs(az) <= hh && Math.abs(el) <= hv) {
          const x = Math.min(S.w - 1, ((0.5 - az / (2 * hh)) * S.w) | 0), y = Math.min(S.h - 1, ((0.5 - el / (2 * hv)) * S.h) | 0);
          this.lum[r] = Math.min(1, env.light.sky * S.data[y * S.w + x] / 255);
        } else this.lum[r] = 0.2 * env.light.sky;
      }
    }
`, 'before');

// ---- build ----
run('npm', ['ci', '--no-audit', '--no-fund'], work);
run('npx', ['vite', 'build'], work, { BASE_PATH: '/model/' });

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(work, 'dist'), out, { recursive: true });
fs.writeFileSync(path.join(out, 'model-info.json'), JSON.stringify({ repo: 'https://github.com/Lulzx/fly-brain', commit: COMMIT, license: 'MIT', builtAt: new Date().toISOString() }, null, 2));
const size = dir => fs.readdirSync(dir, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? size(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
console.log(`model built into ${out} (${(size(out) / 1e6).toFixed(1)} MB)`);
