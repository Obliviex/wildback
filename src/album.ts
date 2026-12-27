// Your photos, kept on this Mac in the app's own storage. They are too big for the place where the rest is saved.
import type { Moment } from './wildlife.ts'
import type { Species } from './world/creatures.ts'

export type Photo = { id: number; at: number; kind: Species | null; stars: number; moments: Moment[]; city: string; picture: Blob }
let opened: Promise<IDBDatabase> | undefined
const open = () => opened ??= new Promise<IDBDatabase>((yes, no) => {
  const r = indexedDB.open('wildback-photos', 2)
  r.onupgradeneeded = (e) => { if (e.oldVersion < 1) r.result.createObjectStore('photos', { keyPath: 'id', autoIncrement: true }); if (e.oldVersion < 2) r.result.createObjectStore('cards', { keyPath: 'week' }) }
  r.onsuccess = () => yes(r.result); r.onerror = () => { opened = undefined; no(r.error) }
})
async function run<T>(mode: IDBTransactionMode, go: (s: IDBObjectStore) => IDBRequest<T>, store = 'photos'): Promise<T> {
  const t = (await open()).transaction(store, mode), r = go(t.objectStore(store))
  return new Promise((yes, no) => { t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error) })
}
export const keep = (p: Omit<Photo, 'id'>) => run('readwrite', (s) => s.add(p)) as Promise<number>
export const all = () => run<Photo[]>('readonly', (s) => s.getAll()).then((l) => l.reverse())
export const drop = (id: number) => run('readwrite', (s) => s.delete(id))
/** A weekly postcard: `week` is its Monday, `each` how long you focused on every day of it. */
export type Card = { week: string; start: number; city: string; ms: number; days: number; each: number[]; pieces: number; came: string[]; picture: Blob }
export const keepCard = (c: Card) => run('readwrite', (s) => s.put(c), 'cards')
export const cards = () => run<Card[]>('readonly', (s) => s.getAll(), 'cards')
