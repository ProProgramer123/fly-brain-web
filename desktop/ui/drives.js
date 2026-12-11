// Neural drives -> keys. Pure logic, shared by the app and its tests.
// A drive is a 0..1 level read from the fly's motor readout (src/sim/motor.js in the model): the
// descending-neuron commands that move its legs and wings. Each mapping presses its key when the
// level rises past `press` and lets go when it falls below `release` (hysteresis, so keys don't chatter).

export const DRIVES = [
  { id: 'forward',  label: 'Walk forward',  source: 'Forward walking descending neurons', read: p => Math.max(0, p.cmd?.v || 0) },
  { id: 'backward', label: 'Walk backward', source: 'Moonwalker descending neurons',      read: p => Math.min(1, Math.max(0, -(p.cmd?.v || 0)) / 0.35) },
  { id: 'left',     label: 'Turn left',     source: 'Left steering neurons (DNa02 and others)',  read: p => Math.min(1, Math.max(0, p.cmd?.turn || 0) / 0.6) },
  { id: 'right',    label: 'Turn right',    source: 'Right steering neurons (DNa02 and others)', read: p => Math.min(1, Math.max(0, -(p.cmd?.turn || 0)) / 0.6) },
  { id: 'flight',   label: 'Take flight',   source: 'Takeoff neurons and the flight state', read: p => (p.flying || p.takeoffPending) ? 1 : Math.min(1, (p.cmd?.takeoff || 0) / 70) },
  { id: 'groom',    label: 'Groom',         source: 'Grooming descending neurons',  read: p => p.cmd?.grooming ? 1 : Math.min(1, (p.cmd?.groom || 0) / 80) },
];

const m = (key, press, release, on = true) => ({ key, press, release, on });
export const PRESETS = {
  wasd:   { label: 'WASD',       map: { forward: m(0x57, .2, .08), backward: m(0x53, .2, .08), left: m(0x41, .2, .08), right: m(0x44, .2, .08), flight: m(0x20, .65, .35), groom: m(0x45, .7, .4, false) } },
  arrows: { label: 'Arrow keys', map: { forward: m(0x26, .2, .08), backward: m(0x28, .2, .08), left: m(0x25, .2, .08), right: m(0x27, .2, .08), flight: m(0x20, .65, .35), groom: m(0x0D, .7, .4, false) } },
};
export const defaultProfile = () => structuredClone(PRESETS.wasd.map);

/** Read every drive level from a pose message. Missing fields read as 0. */
export function readDrives(pose) {
  const out = {};
  for (const d of DRIVES) out[d.id] = pose ? Math.max(0, Math.min(1, d.read(pose) || 0)) : 0;
  return out;
}

/** Hysteresis: returns the set of virtual-key codes to hold, given the current levels. */
export class KeyEngine {
  constructor() { this.down = new Set(); }
  update(levels, profile) {
    const keys = new Set();
    for (const d of DRIVES) {
      const p = profile[d.id];
      if (!p || !p.on || !p.key) { this.down.delete(d.id); continue; }
      const lv = levels[d.id] || 0;
      if (this.down.has(d.id) ? lv >= p.release : lv >= p.press) this.down.add(d.id); else this.down.delete(d.id);
      if (this.down.has(d.id)) keys.add(p.key);
    }
    return keys;
  }
  reset() { this.down.clear(); }
}

/** Opposing drives (forward/back, left/right) cancel instead of mashing both keys. */
export function resolveConflicts(levels) {
  const l = { ...levels };
  for (const [a, b] of [['forward', 'backward'], ['left', 'right']]) { if (l[a] >= l[b]) l[b] = 0; else l[a] = 0; }
  return l;
}

const CODE_VK = { Space: 0x20, Enter: 0x0D, Tab: 0x09, Escape: 0x1B, Backspace: 0x08, CapsLock: 0x14,
  ArrowLeft: 0x25, ArrowUp: 0x26, ArrowRight: 0x27, ArrowDown: 0x28, Insert: 0x2D, Delete: 0x2E, Home: 0x24, End: 0x23, PageUp: 0x21, PageDown: 0x22,
  ShiftLeft: 0xA0, ShiftRight: 0xA1, ControlLeft: 0xA2, ControlRight: 0xA3, AltLeft: 0xA4, AltRight: 0xA5,
  Minus: 0xBD, Equal: 0xBB, BracketLeft: 0xDB, BracketRight: 0xDD, Semicolon: 0xBA, Quote: 0xDE, Comma: 0xBC, Period: 0xBE, Slash: 0xBF, Backquote: 0xC0, Backslash: 0xDC };
const VK_NAME = { 0x20: 'Space', 0x0D: 'Enter', 0x09: 'Tab', 0x1B: 'Esc', 0x08: 'Backspace', 0x14: 'Caps', 0x25: '←', 0x26: '↑', 0x27: '→', 0x28: '↓',
  0x2D: 'Ins', 0x2E: 'Del', 0x24: 'Home', 0x23: 'End', 0x21: 'PgUp', 0x22: 'PgDn', 0xA0: 'Shift', 0xA1: 'R Shift', 0xA2: 'Ctrl', 0xA3: 'R Ctrl', 0xA4: 'Alt', 0xA5: 'R Alt',
  0xBD: '-', 0xBB: '=', 0xDB: '[', 0xDD: ']', 0xBA: ';', 0xDE: "'", 0xBC: ',', 0xBE: '.', 0xBF: '/', 0xC0: '`', 0xDC: '\\', 1: 'Left click', 2: 'Right click', 4: 'Middle click' };
export const STOP_VK = 0x77; // F8 is the stop key, so it can't be bound

/** KeyboardEvent.code -> Windows virtual-key code, or 0 if unsupported. */
export function codeToVk(code) {
  if (/^Key[A-Z]$/.test(code)) return code.charCodeAt(3);
  if (/^Digit\d$/.test(code)) return 0x30 + +code[5];
  if (/^Numpad\d$/.test(code)) return 0x60 + +code[6];
  const f = /^F(\d{1,2})$/.exec(code); if (f && +f[1] >= 1 && +f[1] <= 12) { const vk = 0x6F + +f[1]; return vk === STOP_VK ? 0 : vk; }
  return CODE_VK[code] || 0;
}
export function vkName(vk) {
  if (!vk) return 'None';
  if ((vk >= 0x41 && vk <= 0x5A) || (vk >= 0x30 && vk <= 0x39)) return String.fromCharCode(vk);
  if (vk >= 0x60 && vk <= 0x69) return 'Num ' + (vk - 0x60);
  if (vk >= 0x70 && vk <= 0x7B) return 'F' + (vk - 0x6F);
  return VK_NAME[vk] || `Key ${vk}`;
}

/** Validate an imported profile; unknown or malformed entries fall back to the defaults. */
export function sanitizeProfile(raw) {
  const base = defaultProfile();
  if (!raw || typeof raw !== 'object') return base;
  for (const d of DRIVES) {
    const r = raw[d.id]; if (!r || typeof r !== 'object') continue;
    const num = (x, lo, hi, dflt) => Number.isFinite(+x) ? Math.max(lo, Math.min(hi, +x)) : dflt;
    const key = Number.isInteger(r.key) && r.key > 0 && r.key < 255 && r.key !== STOP_VK ? r.key : base[d.id].key;
    const press = num(r.press, 0.02, 1, base[d.id].press), release = num(r.release, 0, press, Math.min(press, base[d.id].release));
    base[d.id] = { key, press, release, on: r.on !== false };
  }
  return base;
}
