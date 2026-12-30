// Photos live in IndexedDB (one record per image, linked to any number of categories); progress in localStorage.
const DB = 'ttl-album', KEY = 'ttl-progress';
let dbp;
const db = () => (dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
}));
const tx = async (mode, fn) => {
  const t = (await db()).transaction('photos', mode), q = fn(t.objectStore('photos'));
  return new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
};

export const store = {
  photos: [], progress: { found: {} }, persistent: true,
  async load() {
    try { this.progress = JSON.parse(localStorage.getItem(KEY)) || { found: {} }; } catch { /* storage blocked */ }
    try { this.photos = (await tx('readonly', (s) => s.getAll())).sort((a, b) => b.time - a.time); } catch { this.persistent = false; }
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.progress)); } catch { this.persistent = false; } },
  async write(p) { try { await tx('readwrite', (s) => s.put(p)); } catch { this.persistent = false; } },
  async add(p) { this.photos.unshift(p); await this.write(p); return p; },
  photo(id) { return this.photos.find((p) => p.id === id); },
  async remove(id) {
    this.photos = this.photos.filter((p) => p.id !== id);
    for (const [k, f] of Object.entries(this.progress.found)) if (f.cover === id) f.cover = this.photos.find((p) => p.subjects.includes(k))?.id || null;
    this.save();
    try { await tx('readwrite', (s) => s.delete(id)); } catch { this.persistent = false; }
  },
  isFound(id) { return !!this.progress.found[id]; },
  discover(id, cover) { this.progress.found[id] = { time: Date.now(), cover }; this.save(); },
  setCover(id, cover) { if (this.progress.found[id]) { this.progress.found[id].cover = cover; this.save(); } },
  cover(id) { return this.photo(this.progress.found[id]?.cover); },
};
