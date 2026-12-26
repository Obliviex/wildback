// Keeps the app up to date by itself: looks at the public GitHub releases, fetches and checks a new version in the background,
// and trades places with it when you press "Restart to update", or else the next time the app opens.
import { app, ipcMain, net, powerMonitor, shell } from 'electron'
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { promisify } from 'node:util'
import fs from 'node:fs'
import path from 'node:path'

const LATEST = 'https://api.github.com/repos/Obliviex/wildback/releases/latest'
const FILES = 'https://github.com/Obliviex/wildback/releases/download/'
const ASSET = 'Wildback.dmg', STAGE = '.wildback-update-'
const EVERY = 30 * 60_000, SOON = 5 * 60_000 // GitHub allows 60 looks an hour
const sh = promisify(execFile), { promises: disk } = fs

/** state: none, loading, ready, or error (could not look). `manual` means the app can't replace itself from where it is. */
let status = { state: 'none', current: app.getVersion(), version: null, manual: false }
let ready = null, looking = null, installing = null, last = 0, tell = () => {}
const set = (more) => { status = { ...status, ...more }; tell(status) }

export function isNewer(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0)
  return false
}
const folder = () => path.join(app.getPath('userData'), 'updates'), note = () => path.join(folder(), 'ready.json')
async function sha256(file) { const hash = createHash('sha256'); for await (const chunk of fs.createReadStream(file)) hash.update(chunk); return hash.digest('hex') }

async function newest() {
  const res = await net.fetch(LATEST, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(15000) })
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
  const release = await res.json(), version = String(release.tag_name).replace(/^v/, ''), asset = release.assets?.find((a) => a.name === ASSET)
  if (!/^\d+\.\d+\.\d+$/.test(version) || !asset?.browser_download_url.startsWith(FILES) || !/^sha256:[0-9a-f]{64}$/.test(asset.digest)) return null
  return isNewer(version, app.getVersion()) ? { version, url: asset.browser_download_url, sum: asset.digest.slice(7) } : null
}
async function fetchIt({ version, url, sum }) {
  const file = path.join(folder(), `Wildback-${version}.dmg`)
  await disk.rm(folder(), { recursive: true, force: true }); await disk.mkdir(folder(), { recursive: true })
  const res = await net.fetch(url), hash = createHash('sha256'), out = await disk.open(`${file}.part`, 'w')
  try {
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
    for await (const chunk of res.body) { hash.update(chunk); await out.writeFile(chunk) }
  } finally { await out.close() }
  if (hash.digest('hex') !== sum) { await disk.rm(folder(), { recursive: true, force: true }); throw new Error('the download was damaged') }
  await disk.rename(`${file}.part`, file)
  await disk.writeFile(note(), JSON.stringify({ version, sum }))
  return { version, file }
}
/** A finished download from an earlier day, if it is still whole and still newer. */
async function kept() {
  try {
    const { version, sum } = JSON.parse(await disk.readFile(note(), 'utf8')), file = path.join(folder(), `Wildback-${version}.dmg`)
    return /^\d+\.\d+\.\d+$/.test(version) && isNewer(version, app.getVersion()) && await sha256(file) === sum ? { version, file } : null
  } catch { return null }
}
function look() {
  last = Date.now()
  return looking ||= (async () => {
    try {
      const found = await newest()
      if (!found) { if (!ready) set({ state: 'none', version: null }); return }
      if (ready?.version === found.version && fs.existsSync(ready.file)) return
      ready = null
      set({ state: 'loading', version: found.version, manual: !(await canReplace()) })
      ready = await fetchIt(found)
      set({ state: 'ready' })
    } catch (e) { console.error('Update check failed:', e.message); if (!ready) set({ state: 'error' }) }
  })().finally(() => { looking = null })
}

/** The .app this runs from, or null where it can't be replaced: macOS runs some downloads from a read-only copy, and so does the DMG itself. */
function bundle() {
  if (process.platform !== 'darwin' || !app.isPackaged) return null
  const own = path.resolve(app.getPath('exe'), '../../..')
  return !own.endsWith('.app') || own.includes('/AppTranslocation/') || own.startsWith('/Volumes/') ? null : own
}
const canReplace = async () => { const own = bundle(); return !!own && disk.access(path.dirname(own), fs.constants.W_OK).then(() => true, () => false) }
/** Electron's own file functions stumble over the packed files inside an app, so the system does this. */
const clear = (at) => sh('/bin/rm', ['-rf', at])
const plist = async (at, key) => (await sh('/usr/bin/plutil', ['-extract', key, 'raw', path.join(at, 'Contents/Info.plist')])).stdout.trim()

/** Swaps in the new app. If anything goes wrong the current one stays as it was. */
async function swap({ version, file }) {
  const own = bundle()
  if (!own) throw new Error('the app cannot replace itself from here')
  // a folder beside the app, so that swapping is a rename and can't half-finish
  const stage = await disk.mkdtemp(path.join(path.dirname(own), STAGE)), mount = await disk.mkdtemp(path.join(app.getPath('temp'), 'wildback-')), fresh = path.join(stage, 'new.app'), old = path.join(stage, 'old.app')
  let mounted = false
  try {
    await sh('/usr/bin/hdiutil', ['attach', '-nobrowse', '-readonly', '-noautoopen', '-mountpoint', mount, file]); mounted = true
    const source = (await disk.readdir(mount)).find((f) => f.endsWith('.app'))
    if (!source) throw new Error('no app in the download')
    await sh('/usr/bin/ditto', [path.join(mount, source), fresh])
    await sh('/usr/bin/codesign', ['--verify', '--deep', '--strict', fresh])
    if (await plist(fresh, 'CFBundleIdentifier') !== await plist(own, 'CFBundleIdentifier') || await plist(fresh, 'CFBundleShortVersionString') !== version) throw new Error('not the expected app')
    await disk.rename(own, old)
    try { await disk.rename(fresh, own) } catch (e) { await disk.rename(old, own); throw e }
  } catch (e) {
    if (fs.existsSync(own)) await clear(stage).catch(() => {}) // never while it holds the only copy
    throw e
  } finally {
    if (mounted) await sh('/usr/bin/hdiutil', ['detach', '-force', mount]).catch(() => {})
    await disk.rmdir(mount).catch(() => {})
  }
  await disk.rm(folder(), { recursive: true, force: true }).catch(() => {})
  return own
}
/** Waits for this process to end, then opens the app again. */
function reopen(own) {
  const script = 'i=0; while kill -0 "$1" 2>/dev/null && [ $i -lt 300 ]; do sleep 0.1; i=$((i+1)); done; for n in 1 2 3 4 5; do /usr/bin/open "$2" && exit 0; sleep 1; done'
  spawn('/bin/sh', ['-c', script, 'reopen', String(process.pid), own], { detached: true, stdio: 'ignore' }).unref()
}
async function install() {
  if (!ready) return false
  installing ||= swap(ready).finally(() => { installing = null })
  try { reopen(await installing); app.quit(); return true } catch (e) { console.error('Update not installed:', e.message); return false }
}
/** The replaced version stays until the new one has started. */
async function tidy() {
  const own = bundle()
  if (!own) return
  const dir = path.dirname(own)
  for (const f of await disk.readdir(dir)) if (f.startsWith(STAGE) && fs.existsSync(path.join(dir, f, 'old.app'))) await clear(path.join(dir, f))
}

/** Before the window opens: puts in a version that was fetched last time. True means the app is on its way out to reopen. */
export async function updateAtStart() {
  await tidy().catch(() => {})
  ready = await kept()
  if (!ready) return false
  const own = await canReplace()
  set({ state: 'ready', version: ready.version, manual: !own })
  return own && install()
}
/** `send` passes news to the window; `ours` says whether a message really comes from the app's own page. */
export function keepUpdated(send, ours) {
  tell = send
  ipcMain.handle('update:status', (e) => (ours(e) ? status : null))
  ipcMain.handle('update:check', async (e) => { if (!ours(e)) return null; await look(); return status })
  ipcMain.handle('update:install', async (e) => {
    if (!ours(e) || !ready) return false
    if (!status.manual && await install()) return true
    // it can't be done from here: open the download, so the app can be dragged over by hand
    const file = path.join(app.getPath('downloads'), path.basename(ready.file))
    try { await disk.copyFile(ready.file, file) } catch { return false }
    if (await shell.openPath(file)) return false
    app.quit()
    return true
  })
  const again = () => { if (Date.now() - last > SOON) void look() }
  setTimeout(look, 4000)
  setInterval(look, EVERY)
  app.on('browser-window-focus', again)
  powerMonitor.on('resume', () => setTimeout(again, 8000)) // give the network a moment to come back
}
