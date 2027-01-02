// Finished results of a batch, kept in this browser so that a refresh does not lose them. The PDF files are never stored.
// Each open tab has its own list. A tab that opens later takes over the lists of tabs that are closed.
const DB = 'paperaudit-batch', DAY = 864e5, mine = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const req = r => new Promise((y, n) => { r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
let db = null; const mem = new Map();
const open = () => db ||= new Promise((y, n) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('rows', { keyPath: 'id' }); r.result.createObjectStore('text'); }; r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); r.onblocked = () => n(new Error('blocked')); });
const act = async (mode, f) => { const t = (await open()).transaction(['rows', 'text'], mode), done = new Promise((y, n) => { t.oncomplete = y; t.onabort = t.onerror = () => n(t.error); }); const v = await f(t.objectStore('rows'), t.objectStore('text')); await done; return v; };
const hold = navigator.locks ? name => new Promise(y => { navigator.locks.request(name, { ifAvailable: true }, l => { y(!!l); return l ? new Promise(() => {}) : undefined; }).catch(() => y(true)); }) : async () => true;

export const store = {
  saved: true,
  async put(row, text) { const v = { ...row, tab: mine, at: Date.now() }; try { await act('readwrite', (r, t) => { r.put(v); if (text) t.put(text, row.id); }); } catch { this.saved = false; if (text) mem.set(row.id, text); } },
  async text(id) { if (mem.has(id)) return mem.get(id); return act('readonly', (r, t) => req(t.get(id))); },
  async drop(ids) { for (const i of ids) mem.delete(i); try { await act('readwrite', (r, t) => { for (const i of ids) { r.delete(i); t.delete(i); } }); } catch { /* nothing was stored */ } },
  async restore() {
    try {
      await hold(DB + mine); let all = await act('readonly', r => req(r.getAll())); if (!all.length) return [];
      const old = all.filter(x => Date.now() - x.at > DAY); if (old.length) await this.drop(old.map(x => x.id));
      all = all.filter(x => !old.includes(x)); const got = [];
      for (const tab of new Set(all.map(x => x.tab))) { let ok = await hold(DB + tab); if (!ok) { await new Promise(r => setTimeout(r, 400)); ok = await hold(DB + tab); } if (ok) got.push(...all.filter(x => x.tab === tab)); }
      if (got.length) await act('readwrite', r => { for (const x of got) r.put({ ...x, tab: mine }); });
      return got.sort((a, b) => a.n - b.n);
    } catch { return []; }
  }
};
