// Writes a plain ZIP file (no compression), so "Download all" needs no library.
let T = null;
const table = () => T ||= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(b) { const t = table(); let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
const bytes = async d => typeof d === 'string' ? new TextEncoder().encode(d) : d instanceof Blob ? new Uint8Array(await d.arrayBuffer()) : new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d);

// files: [{ name, data }], data is text, a Blob or bytes. Returns a Blob.
export async function zip(files, when = new Date()) {
  const out = [], dir = []; let at = 0, size = 0;
  const time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1, day = when.getFullYear() - 1980 << 9 | when.getMonth() + 1 << 5 | when.getDate();
  for (const f of files) {
    const n = new TextEncoder().encode(f.name), d = await bytes(f.data), c = crc32(d);
    const head = (central) => { const v = new DataView(new ArrayBuffer(central ? 46 : 30)); let i = 0; const u2 = x => { v.setUint16(i, x, true); i += 2; }, u4 = x => { v.setUint32(i, x, true); i += 4; }; u4(central ? 0x02014b50 : 0x04034b50); if (central) u2(20); u2(20); u2(0x0800); u2(0); u2(time); u2(day); u4(c); u4(d.length); u4(d.length); u2(n.length); u2(0); if (central) { u2(0); u2(0); u2(0); u4(0); u4(at); } return new Uint8Array(v.buffer); };
    dir.push(head(true), n); size += 46 + n.length; const l = head(false); out.push(l, n, d); at += l.length + n.length + d.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...out, ...dir, e], { type: 'application/zip' });
}
