// STAND-IN: replaced by the real build.
const root = document.getElementById('paperaudit-root');
const out = document.getElementById('pa-out');
document.getElementById('pa-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const pdfjs = await import(/* @vite-ignore */ root.dataset.vendor + 'pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = root.dataset.vendor + 'pdfjs/pdf.worker.min.mjs';
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  let chars = 0;
  for (let i = 1; i <= pdf.numPages; i++) chars += (await (await pdf.getPage(i)).getTextContent()).items.map((t) => t.str || '').join('').length;
  out.textContent = `Read ${pdf.numPages} pages, ${chars} characters.`;
});
