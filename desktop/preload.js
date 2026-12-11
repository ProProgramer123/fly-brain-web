// The only bridge between the shell UI and the native side. Everything here is a narrow, typed call.
const { contextBridge, ipcRenderer } = require('electron');

const on = (ch, fn) => { const h = (_e, ...a) => fn(...a); ipcRenderer.on(ch, h); return () => ipcRenderer.removeListener(ch, h); };

contextBridge.exposeInMainWorld('native', {
  info: () => ipcRenderer.invoke('app:info'),
  open: url => ipcRenderer.invoke('app:open', String(url)),
  privacy: pane => ipcRenderer.invoke('app:privacy', String(pane)),
  onFocus: fn => on('app:focus', fn),
  capture: {
    list: () => ipcRenderer.invoke('capture:list'),
    choose: id => ipcRenderer.invoke('capture:choose', String(id)),
  },
  keys: {
    target: sourceId => ipcRenderer.invoke('keys:target', String(sourceId || '')),
    hold: codes => ipcRenderer.send('keys:hold', Array.from(codes || [], Number)),
    release: () => ipcRenderer.invoke('keys:release'),
    focus: () => ipcRenderer.invoke('keys:focus'),
    trusted: prompt => ipcRenderer.invoke('keys:trusted', !!prompt),
    onStatus: fn => on('keys:status', fn),
  },
  onHotkey: fn => on('hotkey:toggle', fn),
  update: {
    check: () => ipcRenderer.invoke('update:check'),
    install: () => ipcRenderer.invoke('update:install'),
    onStatus: fn => on('update:status', fn),
  },
});
