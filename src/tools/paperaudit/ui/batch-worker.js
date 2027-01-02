// One background worker: takes a paper, reports progress, returns the summary and the text.
import { reader } from './batch-job.js';
let read = null;
self.addEventListener('message', async e => {
  const m = e.data; if (m.init) { read = reader({ ...m.init, worker: true }); return; } if (!m.job) return;
  try { const out = await read(m.job.file, m.job.packs, (k, a, b, t) => self.postMessage({ say: k, a, b, t })); self.postMessage({ done: out }, [out.text.buffer]); }
  catch (x) { if (!x?.code) console.error(x); self.postMessage({ fail: typeof x?.code === 'string' ? x.code : 'other' }); }
});
self.postMessage({ ready: true });
