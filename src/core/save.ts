/** Saves live in IndexedDB; if the browser refuses it, fall back to localStorage, then to memory for the session. */
import { DEMO } from './demo';
const DB = 'unbound-northbound-3' + (DEMO ? '-forge' : ''),
  ST = 'saves';
const mem = new Map<string, any>();
let dbp: Promise<IDBDatabase | null> | null = null;
export let storageKind = 'indexeddb';
function open(): Promise<IDBDatabase | null> {
  return (dbp ??= new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST);
      r.onsuccess = () => res(r.result);
      r.onerror = () => {
        storageKind = 'local';
        res(null);
      };
      setTimeout(() => res(null), 2500);
    } catch {
      storageKind = 'local';
      res(null);
    }
  }));
}
export async function put(k: string, v: any) {
  mem.set(k, structuredClone(v));
  const db = await open();
  if (db)
    try {
      await new Promise<void>((ok, no) => {
        const t = db.transaction(ST, 'readwrite');
        t.objectStore(ST).put(v, k);
        t.oncomplete = () => ok();
        t.onerror = () => no(t.error);
      });
      return true;
    } catch {
      /* fall through */
    }
  try {
    localStorage.setItem((DEMO ? 'ubf.' : 'ub3.') + k, JSON.stringify(v));
    return true;
  } catch {
    storageKind = 'memory';
    return false;
  }
}
export async function get(k: string) {
  const db = await open();
  if (db)
    try {
      const v = await new Promise<any>((ok, no) => {
        const r = db.transaction(ST).objectStore(ST).get(k);
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      });
      if (v) return v;
    } catch {
      /* fall through */
    }
  try {
    const s = localStorage.getItem((DEMO ? 'ubf.' : 'ub3.') + k);
    if (s) return JSON.parse(s);
  } catch {
    /* ignore */
  }
  return mem.get(k) ?? null;
}
export async function del(k: string) {
  mem.delete(k);
  const db = await open();
  if (db)
    try {
      db.transaction(ST, 'readwrite').objectStore(ST).delete(k);
    } catch {
      /* ignore */
    }
  try {
    localStorage.removeItem((DEMO ? 'ubf.' : 'ub3.') + k);
  } catch {
    /* ignore */
  }
}
export const SLOTS = ['auto', 'slot1', 'slot2', 'slot3'];
export async function list() {
  const o: Record<string, any> = {};
  for (const s of SLOTS) o[s] = await get(s);
  return o;
}
