// The Mac app: a window around the bay, plus what a web page can't do by itself — floating websites and opening Mac apps.
import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, session, shell } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { keepUpdated, updateAtStart } from './update.js'

// Your bay is stored per address, so this one must never change.
const ORIGIN = 'app://wildback'
const FILES = path.join(import.meta.dirname, 'app')
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'"
const web = (url) => /^https:\/\//i.test(url)

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])

function serveFiles() {
  protocol.handle('app', async (request) => {
    const { host, pathname } = new URL(request.url)
    const file = path.join(FILES, pathname === '/' ? 'index.html' : decodeURIComponent(pathname))
    if (host !== 'wildback' || !file.startsWith(FILES + path.sep)) return new Response(null, { status: 404 })
    try {
      const found = await net.fetch(pathToFileURL(file).href), headers = new Headers(found.headers)
      headers.set('Content-Security-Policy', CSP)
      return new Response(found.body, { status: found.status, headers })
    } catch { return new Response(null, { status: 404 }) }
  })
}

/** Websites get their own storage and none of the app's powers. */
function fenceWebsites() {
  const outside = session.fromPartition('persist:windows')
  // Sites like Notion see "Electron" in the browser's name, take the window for their own Mac app, and wait forever. Give the plain Chrome name instead.
  outside.setUserAgent(outside.getUserAgent().split(' ').filter((part) => !/\//.test(part) || /^(Mozilla|AppleWebKit|Chrome|Safari)\//.test(part)).join(' '))
  const allowed = ['fullscreen', 'clipboard-sanitized-write']
  outside.setPermissionRequestHandler((_page, wants, answer) => answer(allowed.includes(wants)))
  outside.setPermissionCheckHandler((_page, wants) => allowed.includes(wants))
  app.on('web-contents-created', (_e, page) => {
    if (page.session !== outside) return
    page.setWindowOpenHandler(({ url, disposition }) => {
      // sign-in boxes have to stay tied to the page that opened them, so they get a small window of their own
      if (disposition === 'new-window' && (web(url) || url === 'about:blank')) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 680, minimizable: false, fullscreenable: false, webPreferences: { partition: 'persist:windows', nodeIntegration: false, contextIsolation: true, sandbox: true, webviewTag: false } } }
      if (web(url)) (page.hostWebContents ?? home?.webContents)?.send('window:popup', url)
      return { action: 'deny' }
    })
    page.on('did-create-window', (box) => {
      // always show whose page it is, since there is no address bar
      const name = () => { try { box.setTitle(new URL(box.webContents.getURL()).host || 'Sign in') } catch { box.setTitle('Sign in') } }
      box.on('page-title-updated', (e) => { e.preventDefault(); name() })
      box.webContents.on('did-navigate', name)
      page.once('destroyed', () => { if (!box.isDestroyed()) box.close() })
    })
    for (const name of ['will-navigate', 'will-redirect']) page.on(name, (e) => { if (!/^https?:\/\//i.test(e.url)) e.preventDefault() })
  })
}

let home
function createWindow() {
  const win = home = new BrowserWindow({
    width: 1320, height: 840, minWidth: 720, minHeight: 540,
    titleBarStyle: 'hidden', trafficLightPosition: { x: 20, y: 13 },
    backgroundColor: '#0d1428',
    webPreferences: { preload: path.join(import.meta.dirname, 'preload.cjs'), webviewTag: true, autoplayPolicy: 'no-user-gesture-required' }
  })
  win.webContents.on('will-attach-webview', (event, prefs, params) => {
    delete prefs.preload
    Object.assign(prefs, { nodeIntegration: false, nodeIntegrationInSubFrames: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false })
    if (!web(params.src) || params.partition !== 'persist:windows') event.preventDefault()
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => { if (!e.url.startsWith(`${ORIGIN}/`)) e.preventDefault() })
  // macOS slows timers down in hidden windows, so the app sends its own steady beat during a session
  let beat
  const running = (e, on) => {
    if (e.sender !== win.webContents) return
    clearInterval(beat)
    if (on === true) beat = setInterval(() => win.webContents.send('timer:tick'), 1000)
  }
  ipcMain.on('timer:running', running)
  win.on('closed', () => { clearInterval(beat); ipcMain.off('timer:running', running) })
  win.loadURL(`${ORIGIN}/`)
}

const ours = (e) => e.senderFrame?.url.startsWith(`${ORIGIN}/`)
function registerApps() {
  ipcMain.handle('apps:choose', async (e) => {
    if (!ours(e)) return null
    const { filePaths: [file] } = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { title: 'Choose a Mac app', defaultPath: '/Applications', buttonLabel: 'Add', filters: [{ name: 'Apps', extensions: ['app'] }], properties: ['openFile'] })
    return file?.endsWith('.app') ? { name: path.basename(file, '.app'), path: file } : null
  })
  ipcMain.handle('apps:open', async (e, paths) => {
    if (!ours(e) || !Array.isArray(paths)) return []
    const failed = []
    for (const p of paths.slice(0, 12)) {
      if (typeof p !== 'string' || !path.isAbsolute(p) || !p.endsWith('.app') || !fs.existsSync(p) || (await shell.openPath(p))) failed.push(path.basename(String(p), '.app'))
    }
    return failed
  })
  ipcMain.on('open:outside', (e, url) => { if (ours(e) && web(url)) shell.openExternal(url) })
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  const show = () => { const win = home?.isDestroyed() ? null : home; if (win?.isMinimized()) win.restore(); if (win) win.show(); else createWindow() }
  app.on('second-instance', () => { if (home) show() })
  app.whenReady().then(async () => {
    if (await updateAtStart()) return
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { label: 'View', submenu: [{ role: 'togglefullscreen' }] }, { role: 'windowMenu' }]))
    serveFiles(); fenceWebsites(); registerApps(); keepUpdated((news) => { if (home && !home.isDestroyed()) home.webContents.send('update:news', news) }, ours); createWindow()
    app.on('activate', show)
  })
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
}
