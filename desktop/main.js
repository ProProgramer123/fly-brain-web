// Fly Brain desktop: the Electron main process.
// Serves the shell UI and the bundled fly-brain model from one privileged scheme (flybrain://app/)
// with the cross-origin isolation headers the simulation needs, and owns everything native:
// window capture sources, key output to games, the F8 hotkey and updates.
const { app, BrowserWindow, protocol, net, ipcMain, desktopCapturer, globalShortcut, shell, nativeTheme, session, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const { KeySender } = require('./keys');

const SCHEME = 'flybrain';
const ORIGIN = `${SCHEME}://app`;
const UI_DIR = path.join(__dirname, 'ui');
const MODEL_DIR = app.isPackaged ? path.join(process.resourcesPath, 'model') : path.join(__dirname, 'model');
const KEYS_PS1 = app.isPackaged ? path.join(process.resourcesPath, 'keys.ps1') : path.join(__dirname, 'keys.ps1');

protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();
nativeTheme.themeSource = 'dark';
// Keep timers and capture running at full rate while you are in your game and Fly Brain is in the background.
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.xml': 'application/xml',
  '.pdf': 'application/pdf', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2',
};
const ISOLATION = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' };

// Map flybrain://app/<path> to a file: /model/* from the bundled model, everything else from ui/.
// Returns null for anything that escapes its root.
function resolveFile(urlPath) {
  let p = decodeURIComponent(urlPath);
  let root = UI_DIR;
  if (p === '/model' || p.startsWith('/model/')) { root = MODEL_DIR; p = p.slice('/model'.length) || '/'; }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(root, p));
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  return file;
}

async function serve(request) {
  const url = new URL(request.url);
  const file = resolveFile(url.pathname);
  if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return new Response('Not found', { status: 404, headers: ISOLATION });
  const res = await net.fetch(pathToFileURL(file).toString());
  const headers = { ...ISOLATION, 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' };
  return new Response(res.body, { status: 200, headers });
}

// ---------- window ----------
const STATE_FILE = () => path.join(app.getPath('userData'), 'window.json');
function loadBounds() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE(), 'utf8'));
    const visible = screen.getAllDisplays().some(d => s.x < d.bounds.x + d.bounds.width && s.x + s.width > d.bounds.x && s.y < d.bounds.y + d.bounds.height && s.y + s.height > d.bounds.y);
    return visible ? s : null;
  } catch { return null; }
}
// Mica needs Windows 11 22H2 (build 22621) or newer; older Windows gets a solid dark window.
const supportsMica = () => process.platform === 'win32' && Number(os.release().split('.')[2] || 0) >= 22621;

let win = null;
function createWindow() {
  const saved = loadBounds();
  const mica = supportsMica();
  win = new BrowserWindow({
    width: saved?.width || 1360, height: saved?.height || 880, x: saved?.x, y: saved?.y,
    minWidth: 980, minHeight: 640, show: false, title: 'Fly Brain',
    backgroundColor: mica ? '#00000000' : '#0b0b0d',
    ...(mica ? { backgroundMaterial: 'mica' } : {}),
    titleBarStyle: 'hidden',
    titleBarOverlay: process.platform === 'darwin' ? undefined : { color: mica ? '#00000000' : '#0b0b0d', symbolColor: '#f5f5f7', height: 44 },
    icon: path.join(__dirname, 'ui', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  if (saved?.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  const save = () => { if (!win || win.isDestroyed()) return; const b = win.getNormalBounds(); fs.writeFileSync(STATE_FILE(), JSON.stringify({ ...b, maximized: win.isMaximized() })); };
  win.on('close', save);
  win.on('focus', () => send('app:focus', true));
  win.on('blur', () => send('app:focus', false));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  keys.setOwnWindow(win.getNativeWindowHandle());
  win.loadURL(`${ORIGIN}/index.html?mica=${mica ? 1 : 0}`);
}
const send = (ch, ...a) => { if (win && !win.isDestroyed()) win.webContents.send(ch, ...a); };

// ---------- window capture (the fly's game vision) ----------
let lastSources = new Map(), chosenSource = null;
ipcMain.handle('capture:list', async () => {
  const sources = await desktopCapturer.getSources({ types: ['window', 'screen'], thumbnailSize: { width: 400, height: 225 }, fetchWindowIcons: true });
  const own = win ? win.getMediaSourceId() : '';
  lastSources = new Map(sources.map(s => [s.id, s]));
  return sources.filter(s => s.id !== own && s.name && !s.thumbnail.isEmpty()).map(s => ({
    id: s.id, name: s.name, screen: s.id.startsWith('screen:'),
    thumb: s.thumbnail.toDataURL(), icon: s.appIcon && !s.appIcon.isEmpty() ? s.appIcon.toDataURL() : null,
  }));
});
ipcMain.handle('capture:choose', (_e, id) => { chosenSource = lastSources.get(id) || null; return !!chosenSource; });

// ---------- keys ----------
const keys = new KeySender(KEYS_PS1, status => send('keys:status', status));
ipcMain.handle('keys:target', (_e, sourceId) => keys.target(sourceId));
ipcMain.on('keys:hold', (_e, codes) => keys.hold(codes));
ipcMain.handle('keys:release', () => keys.release());
ipcMain.handle('keys:focus', () => keys.focus());

// ---------- app ----------
ipcMain.handle('app:info', () => {
  let model = {};
  try { model = JSON.parse(fs.readFileSync(path.join(MODEL_DIR, 'model-info.json'), 'utf8')); } catch {}
  return { version: app.getVersion(), platform: process.platform, keys: keys.available, model, mica: supportsMica() };
});
ipcMain.handle('app:open', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });

// ---------- updates ----------
let updater = null;
function setupUpdater() {
  if (!app.isPackaged) return;
  try { updater = require('electron-updater').autoUpdater; } catch { return; }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  for (const ev of ['checking-for-update', 'update-available', 'update-not-available', 'download-progress', 'update-downloaded', 'error'])
    updater.on(ev, info => send('update:status', { state: ev, version: info?.version, percent: info?.percent, message: ev === 'error' ? String(info?.message || info) : undefined }));
  setTimeout(() => updater.checkForUpdates().catch(() => {}), 8000);
}
ipcMain.handle('update:check', async () => {
  if (!updater) return { state: 'unavailable' };
  try { await updater.checkForUpdates(); return { state: 'checking' }; } catch (e) { return { state: 'error', message: String(e.message || e) }; }
});
ipcMain.handle('update:install', () => { if (updater) updater.quitAndInstall(); });

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  protocol.handle(SCHEME, serve);
  // getDisplayMedia() in the shell captures whichever window the person picked on the Play page.
  session.defaultSession.setDisplayMediaRequestHandler((_req, cb) => { if (chosenSource) cb({ video: chosenSource }); else cb({}); });
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(['media', 'display-capture', 'clipboard-sanitized-write', 'fullscreen'].includes(perm)));
  createWindow();
  // F8 anywhere: start or stop game control. A stop releases every key here first, so it never depends on the UI.
  globalShortcut.register('F8', () => { const stop = keys.active; if (stop) keys.release(); send('hotkey:toggle', { stop }); });
  setupUpdater();
});
app.on('will-quit', () => { globalShortcut.unregisterAll(); keys.dispose(); });
app.on('window-all-closed', () => app.quit());

