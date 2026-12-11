// Key output for game control. A long-lived PowerShell helper (keys.ps1) owns SendInput; this side
// speaks a tiny line protocol to it:
//   T <hwnd>    target window (0 = any window except Fly Brain)      O <hwnd>  Fly Brain's own window
//   S <vk,...>  the full set of virtual keys that should be held now  R         release everything
//   F           bring the target window to the front                 X         exit
// The helper answers "ready", "fg 1"/"fg 0" (whether keys can reach the target) and "err <text>".
const { spawn } = require('child_process');
const fs = require('fs');
const readline = require('readline');

const validCode = c => Number.isInteger(c) && c > 0 && c < 255;

class KeySender {
  constructor(script, onStatus) {
    this.script = script;
    this.onStatus = onStatus;
    this.available = process.platform === 'win32' && fs.existsSync(script);
    this.proc = null;
    this.active = false;
    this.ownHwnd = '0';
  }
  start() {
    if (this.proc || !this.available) return;
    this.proc = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', this.script], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    readline.createInterface({ input: this.proc.stdout }).on('line', line => {
      const [word, ...rest] = line.trim().split(' ');
      if (word === 'fg') this.onStatus({ state: 'focus', focused: rest[0] === '1' });
      else if (word === 'ready') this.onStatus({ state: 'ready' });
      else if (word === 'err') this.onStatus({ state: 'error', message: rest.join(' ') });
    });
    this.proc.stderr.on('data', d => this.onStatus({ state: 'error', message: String(d).slice(0, 300) }));
    this.proc.on('exit', () => { this.proc = null; this.active = false; this.onStatus({ state: 'stopped' }); });
    this.write(`O ${this.ownHwnd}`);
  }
  write(line) { if (this.proc && this.proc.stdin.writable) this.proc.stdin.write(line + '\n'); }
  setOwnWindow(buf) {
    // HWNDs fit in 32 bits even on 64-bit Windows; read the low word of the handle buffer.
    this.ownHwnd = buf && buf.length >= 4 ? String(buf.readUInt32LE(0)) : '0';
    this.write(`O ${this.ownHwnd}`);
  }
  target(sourceId) {
    this.start();
    const m = /^window:(\d+):/.exec(String(sourceId || ''));
    const hwnd = m ? m[1] : '0';
    this.write(`T ${hwnd}`);
    this.active = this.available;
    return { ok: this.available, hwnd: Number(hwnd) };
  }
  hold(codes) {
    if (!this.active || !Array.isArray(codes)) return;
    this.write(`S ${[...new Set(codes.filter(validCode))].sort((a, b) => a - b).join(',')}`);
  }
  release() { this.active = false; this.write('R'); }
  focus() { this.write('F'); }
  dispose() {
    this.release();
    this.write('X');
    const p = this.proc;
    if (p) setTimeout(() => { try { p.kill(); } catch {} }, 400);
  }
}

module.exports = { KeySender, validCode };
