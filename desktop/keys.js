// Key output for game control. A long-lived helper owns the OS input API: keys.ps1 (SendInput) on
// Windows, keys-mac (CGEvent, from keys-mac.swift) on macOS. This side speaks a tiny line protocol to it:
//   T <hwnd>    target window (0 = any window except Fly Brain)      O <hwnd>  Fly Brain's own window
//   S <vk,...>  the full set of virtual keys that should be held now  R         release everything
//   F           bring the target window to the front                 X         exit
// The helper answers "ready", "fg 1"/"fg 0" (whether keys can reach the target), "err <text>", and on
// macOS "ax 0" when Fly Brain doesn't have the Accessibility permission yet (keys are dropped until it does).
// Window ids are HWNDs on Windows and CGWindowIDs on macOS, as desktopCapturer gives them.
const { spawn } = require('child_process');
const fs = require('fs');
const readline = require('readline');

const validCode = c => Number.isInteger(c) && c > 0 && c < 255;

class KeySender {
  constructor(script, onStatus) {
    this.script = script;
    this.onStatus = onStatus;
    this.available = ['win32', 'darwin'].includes(process.platform) && fs.existsSync(script);
    this.proc = null;
    this.active = false;
    this.ownHwnd = '0';
  }
  start() {
    if (this.proc || !this.available) return;
    this.proc = process.platform === 'win32'
      ? spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', this.script], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
      : spawn(this.script, [], { stdio: ['pipe', 'pipe', 'pipe'] });
    readline.createInterface({ input: this.proc.stdout }).on('line', line => {
      const [word, ...rest] = line.trim().split(' ');
      if (word === 'fg') this.onStatus({ state: 'focus', focused: rest[0] === '1' });
      else if (word === 'ready') this.onStatus({ state: 'ready' });
      else if (word === 'err') this.onStatus({ state: 'error', message: rest.join(' ') });
      else if (word === 'ax') this.onStatus({ state: 'permission', granted: rest[0] === '1' });
    });
    this.proc.stderr.on('data', d => this.onStatus({ state: 'error', message: String(d).slice(0, 300) }));
    this.proc.on('exit', () => { this.proc = null; this.active = false; this.onStatus({ state: 'stopped' }); });
    this.write(`O ${this.ownHwnd}`);
  }
  write(line) { if (this.proc && this.proc.stdin.writable) this.proc.stdin.write(line + '\n'); }
  setOwnWindow(buf) {
    if (process.platform !== 'win32') return; // macOS: the helper knows Fly Brain as its parent process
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
