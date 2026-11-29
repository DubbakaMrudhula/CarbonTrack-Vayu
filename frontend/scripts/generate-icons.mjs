import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '..', 'public');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const v0x = cx - ax;
  const v0y = cy - ay;
  const v1x = bx - ax;
  const v1y = by - ay;
  const v2x = px - ax;
  const v2y = py - ay;
  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;
  const invDenom = 1 / (dot00 * dot11 - dot01 * dot01);
  const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
  const v = (dot00 * dot12 - dot01 * dot02) * invDenom;
  return u >= 0 && v >= 0 && u + v <= 1;
}

function isInsideLetterV(nx, ny, inset) {
  const sx = (nx - 0.5) / inset + 0.5;
  const sy = (ny - 0.5) / inset + 0.5;
  const p = [
    [128 / 512, 136 / 512],
    [196 / 512, 136 / 512],
    [256 / 512, 312 / 512],
    [316 / 512, 136 / 512],
    [384 / 512, 136 / 512],
    [288 / 512, 388 / 512],
    [224 / 512, 388 / 512]
  ];
  const leftArm =
    pointInTriangle(sx, sy, p[0][0], p[0][1], p[1][0], p[1][1], p[2][0], p[2][1]) ||
    pointInTriangle(sx, sy, p[0][0], p[0][1], p[2][0], p[2][1], p[6][0], p[6][1]) ||
    pointInTriangle(sx, sy, p[2][0], p[2][1], p[5][0], p[5][1], p[6][0], p[6][1]);
  const rightArm =
    pointInTriangle(sx, sy, p[3][0], p[3][1], p[4][0], p[4][1], p[5][0], p[5][1]) ||
    pointInTriangle(sx, sy, p[2][0], p[2][1], p[3][0], p[3][1], p[5][0], p[5][1]);
  return leftArm || rightArm;
}

function generatePng(size, inset = 1.0) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const white = isInsideLetterV((x + 0.5) / size, (y + 0.5) / size, inset);
      if (white) {
        raw[idx] = 255;
        raw[idx + 1] = 255;
        raw[idx + 2] = 255;
        raw[idx + 3] = 255;
      } else {
        raw[idx] = 0x2f;
        raw[idx + 1] = 0x5d;
        raw[idx + 2] = 0x50;
        raw[idx + 3] = 255;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'icon-192.png'), generatePng(192, 1.0));
fs.writeFileSync(path.join(publicDir, 'icon-512.png'), generatePng(512, 1.0));
fs.writeFileSync(path.join(publicDir, 'icon-maskable-512.png'), generatePng(512, 0.78));
console.log('Generated icon-192.png, icon-512.png, and icon-maskable-512.png in public/');
