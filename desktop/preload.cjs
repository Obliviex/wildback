const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  chooseApp: () => ipcRenderer.invoke('apps:choose'),
  openApps: (paths) => ipcRenderer.invoke('apps:open', paths),
  openOutside: (url) => ipcRenderer.send('open:outside', url),
  running: (on) => ipcRenderer.send('timer:running', on),
  onTick: (f) => ipcRenderer.on('timer:tick', () => f()),
  update: { status: () => ipcRenderer.invoke('update:status'), check: () => ipcRenderer.invoke('update:check'), install: () => ipcRenderer.invoke('update:install'), onNews: (f) => ipcRenderer.on('update:news', (_e, news) => f(news)) },
  onPopup: (f) => ipcRenderer.on('window:popup', (_e, url) => f(url))
})
