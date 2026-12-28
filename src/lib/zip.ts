/**
 * Minimal ZIP writer: stored entries only, no compression, UTF-8 names.
 *
 * A vault wants one note per card, and a browser can only hand over one file at
 * a time, so the export is packaged here rather than pulled in as a dependency.
 * Stored entries keep the format readable by `unzip`, Finder and Explorer; the
 * markdown is already small enough that compression would mostly add a library.
 */

export interface ZipFile {
  name: string;
  content: string;
  mtime?: number;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** MS-DOS timestamp pair, clamped to the 1980–2107 range the ZIP header supports. */
function dosStamp(ts: number): { time: number; date: number } {
  const d = new Date(ts);
  const year = d.getFullYear();
  if (year < 1980) {
    return { time: 0, date: (1 << 5) | 1 };
  }
  if (year > 2107) {
    return { time: (23 << 11) | (59 << 5) | 29, date: ((2107 - 1980) << 9) | (12 << 5) | 31 };
  }
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

export function createZip(files: ZipFile[], now = Date.now()): Uint8Array {
  const encoder = new TextEncoder();

  const entries = files.map((f) => {
    const name = encoder.encode(f.name);
    const data = encoder.encode(f.content);
    const stamp = dosStamp(f.mtime ?? now);
    return { name, data, crc: crc32(data), offset: 0, time: stamp.time, date: stamp.date };
  });

  let size = 22;
  for (const e of entries) size += 30 + e.name.length + e.data.length + 46 + e.name.length;

  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  let p = 0;

  const u16 = (v: number) => { view.setUint16(p, v, true); p += 2; };
  const u32 = (v: number) => { view.setUint32(p, v >>> 0, true); p += 4; };
  const bytes = (b: Uint8Array) => { out.set(b, p); p += b.length; };

  // Local file headers + data
  for (const e of entries) {
    e.offset = p;
    u32(0x04034b50);
    u16(20);                 // version needed
    u16(0x0800);             // UTF-8 name flag
    u16(0);                  // method: stored
    u16(e.time);
    u16(e.date);
    u32(e.crc);
    u32(e.data.length);
    u32(e.data.length);
    u16(e.name.length);
    u16(0);                  // extra field length
    bytes(e.name);
    bytes(e.data);
  }

  // Central directory
  const cdStart = p;
  for (const e of entries) {
    u32(0x02014b50);
    u16(0x0014);             // made by: MS-DOS, version 2.0
    u16(20);
    u16(0x0800);
    u16(0);
    u16(e.time);
    u16(e.date);
    u32(e.crc);
    u32(e.data.length);
    u32(e.data.length);
    u16(e.name.length);
    u16(0);                  // extra
    u16(0);                  // comment
    u16(0);                  // disk
    u16(0);                  // internal attributes
    u32(0);                  // external attributes
    u32(e.offset);
    bytes(e.name);
  }
  const cdSize = p - cdStart;

  // End of central directory
  u32(0x06054b50);
  u16(0);
  u16(0);
  u16(entries.length);
  u16(entries.length);
  u32(cdSize);
  u32(cdStart);
  u16(0);

  return out;
}
