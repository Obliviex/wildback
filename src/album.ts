// Your photos, kept on this Mac in the app's own storage. They are too big for the place where the rest is saved.
import type { Moment } from './wildlife.ts'
import type { Species } from './world/creatures.ts'

export type Photo = { id: number; at: number; kind: Species | null; stars: number; moments: Moment[]; city: string; picture: Blob }
let opened: Promise<IDBDatabase> | undefined
const open = () => opened ??= new Promise<IDBDatabase>((yes, no) => {
  const r = indexedDB.open('wildback-photos', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id', autoIncrement: true })
  r.onsuccess = () => yes(r.result); r.onerror = () => { opened = undefined; no(r.error) }
})
async function run<T>(mode: IDBTransactionMode, go: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await open()).transaction('photos', mode), r = go(t.objectStore('photos'))
  return new Promise((yes, no) => { t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error) })
}
export const keep = (p: Omit<Photo, 'id'>) => run('readwrite', (s) => s.add(p)) as Promise<number>
export const all = () => run<Photo[]>('readonly', (s) => s.getAll()).then((l) => l.reverse())
export const drop = (id: number) => run('readwrite', (s) => s.delete(id))
