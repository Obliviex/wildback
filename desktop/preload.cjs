const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  chooseApp: () => ipcRenderer.invoke('apps:choose'),
  openApps: (paths) => ipcRenderer.invoke('apps:open', paths),
  openOutside: (url) => ipcRenderer.send('open:outside', url),
  running: (on) => ipcRenderer.send('timer:running', on),
  onTick: (f) => ipcRenderer.on('timer:tick', () => f()),
  onPopup: (f) => ipcRenderer.on('window:popup', (_e, url) => f(url))
})
