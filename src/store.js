/** Big things (scanned cars, ghosts) live in the browser's database, by name. */
let open = null; const NAME = 'car-tune';
const db = () => (open ??= new Promise((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { for (const s of ['scans', 'ghosts']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); open = null; }; ok(r.result); }; r.onerror = () => { open = null; no(r.error); }; r.onblocked = () => no(new Error('The store is in use by another tab.')); }));
const run = async (store, mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(store, mode), q = f(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error ?? new Error('The store refused.')); }); };
export const get = (store, key) => run(store, 'readonly', (s) => s.get(key));
export const put = (store, key, value) => run(store, 'readwrite', (s) => s.put(value, key));
export const del = (store, key) => run(store, 'readwrite', (s) => s.delete(key));
export const keys = (store) => run(store, 'readonly', (s) => s.getAllKeys());
/** Asks the browser not to clear this when space gets short. */
export const settle = async () => { try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; } };
