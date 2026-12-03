// News image entry for 3 December 2026: copies the front-page PNG beside this
// file to the grader's output path. The picture itself is the entry; this
// program only moves it and reports if it breaks the size limits.
//
// Local check (run from this folder):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs the same file with no output env var, writing to /output.

import { copyFileSync, closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

const sourceImage = new URL('./entry.png', import.meta.url);
const destDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
copyFileSync(sourceImage, join(destDir, 'entry.png'));

// --- size check (same limits the gate enforces) ---
const MAX_BYTES = 1048576;
const MAX_DIM = 1024;

function pngOrJpegSize(buf: Buffer): { w: number; h: number } | null {
  const u16 = (i: number) => (buf[i] << 8) | buf[i + 1];
  const u32 = (i: number) => ((buf[i] << 24) | (buf[i + 1] << 16) | (buf[i + 2] << 8) | buf[i + 3]) >>> 0;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length >= 24 && sig.every((v, i) => buf[i] === v) && buf.toString('ascii', 12, 16) === 'IHDR') {
    return { w: u32(16), h: u32(20) };
  }
  if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= buf.length && buf[at] === 0xff) {
    const marker = buf[at + 1];
    if (marker === 0xff) at += 1;
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) at += 2;
    else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { w: u16(at + 7), h: u16(at + 5) };
    } else if (marker === 0xd9 || marker === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}

const fd = openSync(sourceImage, 'r');
try {
  const bytes = fstatSync(fd).size;
  const head = Buffer.alloc(Math.min(bytes, 4 * 1024 * 1024));
  const read = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  const size = pngOrJpegSize(read);
  const problems: string[] = [];
  if (bytes > MAX_BYTES) problems.push(`entry.png is ${bytes} bytes (max ${MAX_BYTES})`);
  if (size === null) problems.push('entry.png is not a readable PNG or JPEG');
  else if (size.w > MAX_DIM || size.h > MAX_DIM) problems.push(`entry.png is ${size.w}x${size.h} (max ${MAX_DIM}x${MAX_DIM})`);
  if (problems.length > 0) {
    console.error('main.ts: entry.png breaks the gate limits:');
    for (const p of problems) console.error(`  ${p}`);
  }
} finally {
  closeSync(fd);
}
