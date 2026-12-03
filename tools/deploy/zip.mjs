// A small zip writer, so the deploy needs no `zip` binary (not every machine has one). Amplify takes a plain zip with
// index.html at the root. Entries are deflated unless that does not make them smaller (glb files are already packed).
import { closeSync, openSync, readFileSync, readdirSync, statSync, writeSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { deflateRawSync } from 'node:zlib';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosTime(date) {
  const year = Math.max(date.getFullYear(), 1980);
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

export function listFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) out.push(p);
      // Links and devices are not part of a site.
    }
  };
  walk(root);
  return out;
}

/** Writes every file under `dir` to `outFile`, names relative to `dir` with forward slashes. Returns file count and size. */
export function zipDirectory(dir, outFile) {
  const files = listFiles(dir);
  if (files.length > 0xfffe) throw new Error('too many files for a plain zip');
  const fd = openSync(outFile, 'w');
  let offset = 0;
  const central = [];
  const put = (buf) => {
    writeSync(fd, buf);
    offset += buf.length;
  };
  try {
    for (const file of files) {
      const name = relative(dir, file).split(sep).join('/');
      const nameBuf = Buffer.from(name, 'utf8');
      const data = readFileSync(file);
      if (data.length > 0xfffffffe) throw new Error(`${name} is too large for a plain zip`);
      const packed = deflateRawSync(data, { level: 6 });
      const stored = packed.length >= data.length;
      const body = stored ? data : packed;
      const method = stored ? 0 : 8;
      const crc = crc32(data);
      const { time, date } = dosTime(statSync(file).mtime);
      const flags = 0x0800; // names are UTF-8
      const local = Buffer.alloc(30);
      local.writeUInt32LE(0x04034b50, 0);
      local.writeUInt16LE(20, 4);
      local.writeUInt16LE(flags, 6);
      local.writeUInt16LE(method, 8);
      local.writeUInt16LE(time, 10);
      local.writeUInt16LE(date, 12);
      local.writeUInt32LE(crc, 14);
      local.writeUInt32LE(body.length, 18);
      local.writeUInt32LE(data.length, 22);
      local.writeUInt16LE(nameBuf.length, 26);
      const headerOffset = offset;
      put(local);
      put(nameBuf);
      put(body);
      central.push({ nameBuf, flags, method, time, date, crc, size: body.length, rawSize: data.length, headerOffset });
    }
    const centralStart = offset;
    for (const c of central) {
      const h = Buffer.alloc(46);
      h.writeUInt32LE(0x02014b50, 0);
      h.writeUInt16LE(20, 4);
      h.writeUInt16LE(20, 6);
      h.writeUInt16LE(c.flags, 8);
      h.writeUInt16LE(c.method, 10);
      h.writeUInt16LE(c.time, 12);
      h.writeUInt16LE(c.date, 14);
      h.writeUInt32LE(c.crc, 16);
      h.writeUInt32LE(c.size, 20);
      h.writeUInt32LE(c.rawSize, 24);
      h.writeUInt16LE(c.nameBuf.length, 28);
      h.writeUInt32LE(c.headerOffset, 42);
      put(h);
      put(c.nameBuf);
    }
    const centralSize = offset - centralStart;
    if (offset > 0xfffffffe) throw new Error('the site is too large for a plain zip');
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(central.length, 8);
    end.writeUInt16LE(central.length, 10);
    end.writeUInt32LE(centralSize, 12);
    end.writeUInt32LE(centralStart, 16);
    put(end);
  } finally {
    closeSync(fd);
  }
  return { files: files.length, bytes: offset };
}
