import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// CRC32 lookup table for valid PNG chunk encoding
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(typeStr, dataBuf) {
  const typeBuf = Buffer.from(typeStr, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(dataBuf.length, 0);
  const crcInput = Buffer.concat([typeBuf, dataBuf]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, dataBuf, crcBuf]);
}

function encodeRgbaToPng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter type 0 (None)
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Draws a crisp 32x32 pixel-art icon for PIXEL PHASE HOLD'EM:
 * A glowing boss card framed in gold & crimson with a blazing pixel spade-eye emblem,
 * scaled nearest-neighbor to targetSize (256 or 512).
 */
function renderPixelIcon(targetSize) {
  const G = 32;
  const grid = Array.from({ length: G }, () =>
    Array.from({ length: G }, () => [0, 0, 0, 0])
  );

  const setPx = (x, y, hex, a = 255) => {
    if (x < 0 || x >= G || y < 0 || y >= G) return;
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    grid[y][x] = [r, g, b, a];
  };

  const rect = (x0, y0, w, h, hex) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        setPx(x, y, hex);
      }
    }
  };

  // Outer rounded pixel badge background (deep obsidian purple)
  rect(2, 1, 28, 30, '#120d24');
  rect(1, 2, 30, 28, '#120d24');

  // Blazing golden pixel border (Phase 3 boss card frame)
  rect(3, 2, 26, 2, '#ffd166');
  rect(3, 28, 26, 2, '#fb8500');
  rect(2, 3, 2, 26, '#ffd166');
  rect(28, 3, 2, 26, '#fb8500');

  // Inner dark crimson battle arena
  rect(4, 4, 24, 24, '#240b1c');
  rect(4, 18, 24, 10, '#3d0c24');

  // Corner 4-color suit pixels (Red Heart, Blue Diamond, Green Club, Violet Spade)
  rect(5, 5, 3, 3, '#ff3b5c');
  rect(24, 5, 3, 3, '#38bdf8');
  rect(5, 24, 3, 3, '#4ade80');
  rect(24, 24, 3, 3, '#c084fc');

  // Center Pixel Spade silhouette fused with glowing Boss Eye!
  const spadeRows = [
    [15, 16],
    [14, 17],
    [13, 18],
    [12, 19],
    [11, 20],
    [10, 21],
    [9, 22],
    [9, 22],
    [9, 22],
    [10, 21],
    [11, 14, 17, 20],
  ];
  spadeRows.forEach((row, idx) => {
    const y = 7 + idx;
    if (row.length === 2) {
      for (let x = row[0]; x <= row[1]; x++) {
        setPx(x, y, idx < 4 ? '#fff3b0' : '#ff4d6d');
      }
    } else {
      for (let x = row[0]; x <= row[1]; x++) setPx(x, y, '#e63946');
      for (let x = row[2]; x <= row[3]; x++) setPx(x, y, '#e63946');
    }
  });
  // Spade stem / pedestal
  rect(15, 17, 2, 5, '#ffd166');
  rect(13, 22, 6, 2, '#ffd166');

  // Glowing boss eye inside the spade
  rect(13, 12, 6, 3, '#10002b');
  rect(14, 12, 4, 3, '#80ffdb');
  rect(15, 13, 2, 1, '#10002b');

  // Scale 32x32 -> targetSize x targetSize (nearest neighbor)
  const scale = Math.floor(targetSize / G);
  const rgba = Buffer.alloc(targetSize * targetSize * 4);
  for (let y = 0; y < targetSize; y++) {
    const gy = Math.min(G - 1, Math.floor(y / scale));
    for (let x = 0; x < targetSize; x++) {
      const gx = Math.min(G - 1, Math.floor(x / scale));
      const [r, g, b, a] = grid[gy][gx];
      const offset = (y * targetSize + x) * 4;
      rgba[offset] = r;
      rgba[offset + 1] = g;
      rgba[offset + 2] = b;
      rgba[offset + 3] = a;
    }
  }
  return encodeRgbaToPng(targetSize, targetSize, rgba);
}

function wrapPngInIco(png256Buffer) {
  const header = Buffer.alloc(22);
  // ICONDIR
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(1, 4); // 1 image
  // ICONDIRENTRY (256x256 encoded as 0, 0)
  header[6] = 0;
  header[7] = 0;
  header[8] = 0;
  header[9] = 0;
  header.writeUInt16LE(1, 10); // color planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png256Buffer.length, 14);
  header.writeUInt32LE(22, 18); // offset
  return Buffer.concat([header, png256Buffer]);
}

const outDir = path.resolve('build');
fs.mkdirSync(outDir, { recursive: true });

const png256 = renderPixelIcon(256);
const png512 = renderPixelIcon(512);
const ico256 = wrapPngInIco(png256);

fs.writeFileSync(path.join(outDir, 'icon.png'), png512);
fs.writeFileSync(path.join(outDir, 'icon.ico'), ico256);

console.log('Generated build/icon.png (512x512) and build/icon.ico (256x256)');
