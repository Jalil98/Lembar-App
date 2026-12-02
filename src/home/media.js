// Foto latar disimpan di IndexedDB.
const DB = 'lembar-media';
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction('files', mode);
    const req = fn(t.objectStore('files'));
    t.oncomplete = () => resolve(req && req.result);
    t.onerror = () => reject(t.error);
  });
}

export const media = {
  async get(key) { try { return await tx('readonly', (s) => s.get(key)); } catch (e) { return null; } },
  async set(key, val) { try { await tx('readwrite', (s) => s.put(val, key)); return true; } catch (e) { return false; } },
  async del(key) { try { await tx('readwrite', (s) => s.delete(key)); } catch (e) { /* abaikan */ } },
};
