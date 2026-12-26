// Bespoke minimalist database-table grid icon for SQL Sandbox (no external deps).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}
function lerp(a, b, t) { return Math.round(a + (b - a) * t); }

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const bg = [0x2f, 0x5a, 0x4a];   // serene botanical green
  const fg = [0xf5, 0xf3, 0xec];   // warm paper off-white
  const accent = [0x9f, 0xc3, 0xb2]; // muted sage highlight

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      const v = (y + 0.5) / n;

      // Centered minimal rounded grid table representing SQL rows/columns
      const left = 0.22, right = 0.78, top = 0.24, bottom = 0.76;
      const stroke = 0.044;
      const r = 0.07;

      // Signed distance to rounded box
      const cx = Math.max(left + r, Math.min(right - r, u));
      const cy = Math.max(top + r, Math.min(bottom - r, v));
      const dist = Math.hypot(u - cx, v - cy) - r;

      let rgb = bg;
      const onOuter = dist >= -stroke && dist <= 0;
      const inBox = dist <= 0;

      // Header bar fill + divider lines
      const isHeader = inBox && v >= top && v <= top + 0.16;
      const isRow1 = inBox && Math.abs(v - (top + 0.16)) < stroke * 0.5;
      const isRow2 = inBox && Math.abs(v - (top + 0.34)) < stroke * 0.42;
      const isCol1 = inBox && v > top + 0.16 && Math.abs(u - 0.47) < stroke * 0.42;
      // Subtle cursor/prompt mark inside header
      const isDot1 = Math.hypot(u - 0.31, v - (top + 0.08)) < 0.025;
      const isDot2 = Math.hypot(u - 0.39, v - (top + 0.08)) < 0.025;
      // Tiny highlight bar representing selected cell
      const isCell = inBox && u > 0.51 && u < 0.72 && v > top + 0.21 && v < top + 0.29;

      if (onOuter || isRow1 || isRow2 || isCol1) rgb = fg;
      else if (isHeader && (isDot1 || isDot2)) rgb = bg;
      else if (isHeader) rgb = fg;
      else if (isCell) rgb = accent;

      // Slight vertical depth tint on background corners
      if (rgb === bg) {
        const shade = (v - 0.5) * 0.12;
        rgb = bg.map(c => Math.max(0, Math.min(255, Math.round(c * (1 - shade)))));
      }

      const off = y * (n * 3 + 1) + 1 + x * 3;
      data[off] = lerp(rgb[0], rgb[0], 0);
      data[off + 1] = rgb[1];
      data[off + 2] = rgb[2];
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated SQL Sandbox icons (180, 192, 512)');
