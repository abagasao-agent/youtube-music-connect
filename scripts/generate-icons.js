// Renders the app icon (red disc with a white play triangle) to PNG and ICO without dependencies.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.join(__dirname, '..', 'icons');
const PNG_SIZES = [16, 32, 48, 128, 256];
const SAMPLES = 4;

function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typed = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typed));
  return Buffer.concat([len, typed, crc]);
}

function encodePng(size, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function insideTriangle(x, y) {
  // Play triangle in unit coordinates, nudged right so it looks optically centred.
  const ax = 0.41, ay = 0.31, bx = 0.41, by = 0.69, cx = 0.72, cy = 0.5;
  const d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by);
  const d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy);
  const d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

function render(size) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let disc = 0, white = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const x = (px + (sx + 0.5) / SAMPLES) / size;
          const y = (py + (sy + 0.5) / SAMPLES) / size;
          if ((x - 0.5) ** 2 + (y - 0.5) ** 2 <= 0.47 ** 2) {
            disc++;
            if (insideTriangle(x, y)) white++;
          }
        }
      }
      const total = SAMPLES * SAMPLES;
      const alpha = disc / total;
      const w = disc ? white / disc : 0;
      const i = (py * size + px) * 4;
      rgba[i] = Math.round(255 * (1 - w) + 255 * w);
      rgba[i + 1] = Math.round(0 * (1 - w) + 255 * w);
      rgba[i + 2] = Math.round(51 * (1 - w) + 255 * w);
      rgba[i + 3] = Math.round(255 * alpha);
    }
  }
  return encodePng(size, rgba);
}

function encodeIco(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + i * 16;
    header[e] = size >= 256 ? 0 : size;
    header[e + 1] = size >= 256 ? 0 : size;
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const pngs = PNG_SIZES.map((size) => ({ size, data: render(size) }));
for (const { size, data } of pngs) {
  if ([16, 48, 128].includes(size)) fs.writeFileSync(path.join(OUT_DIR, `icon${size}.png`), data);
}
fs.writeFileSync(path.join(OUT_DIR, 'app.ico'), encodeIco(pngs.filter((p) => p.size !== 128)));
console.log(`Icons written to ${OUT_DIR}`);
