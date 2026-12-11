/** Draws Santa's reply onto his stationery as a PNG, in the browser. */
import { asset } from '@/lib/asset';
import type { Reply } from '@/lib/letters/compose';

const W = 1200;
const H = 1800;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the letter paper. Check your connection and try again.'));
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  // Break any single word wider than the line (a child's "aaaaaaaa…") into pieces.
  const words = text.split(/\s+/).flatMap((w) => {
    if (ctx.measureText(w).width <= maxWidth) return [w];
    const pieces: string[] = [];
    let cur = '';
    for (const ch of w) {
      if (ctx.measureText(cur + ch).width > maxWidth && cur) { pieces.push(cur); cur = ch; } else cur += ch;
    }
    return cur ? [...pieces, cur] : pieces;
  });
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      out.push(line);
      line = w;
    } else line = test;
  }
  if (line) out.push(line);
  return out;
}

export async function drawReply(reply: Reply, fontFamily: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw pictures. Try another browser.');
  const [paper, deer] = await Promise.all([
    loadImage(asset('/img/reply-paper.webp')),
    loadImage(asset(`/img/reindeer-${reply.ps.who.toLowerCase()}.webp`)),
  ]);
  ctx.drawImage(paper, 0, 0, W, H);

  const left = 170;
  const maxWidth = W - left - 240; // clear of the holly in the top-right corner
  ctx.fillStyle = '#8b1426';
  ctx.font = `700 26px system-ui, sans-serif`;
  ctx.fillText('FROM THE DESK OF SANTA CLAUS · NORTH POLE', left, 250);

  // Shrink the writing until the whole letter fits above the reindeer P.S.
  let size = 44;
  let blocks: string[][] = [];
  for (; size >= 26; size -= 2) {
    ctx.font = `${size}px ${fontFamily}`;
    blocks = reply.parts.map((p) => wrap(ctx, p.text, maxWidth));
    const lines = blocks.reduce((n, b) => n + b.length, 0);
    if (300 + lines * size * 1.25 + blocks.length * size * 0.5 + size * 2.5 < H - 420) break;
  }
  if (size < 26) {
    // Nothing fit: use the smallest size, measured at that size.
    size = 26;
    ctx.font = `${size}px ${fontFamily}`;
    blocks = reply.parts.map((p) => wrap(ctx, p.text, maxWidth));
  }
  ctx.fillStyle = '#2b1a0c';
  let y = 320;
  for (const b of blocks) {
    for (const l of b) {
      ctx.fillText(l, left, y);
      y += size * 1.25;
    }
    y += size * 0.5;
  }
  ctx.fillStyle = '#8b1426';
  ctx.font = `${size + 18}px ${fontFamily}`;
  ctx.fillText('Love, Santa', left, y + size);

  // P.S. sits just under the signature, never over the wax seal at the bottom.
  const psTop = Math.min(H - 400, y + size * 2.2);
  ctx.drawImage(deer, left - 10, psTop, 150, 150);
  ctx.fillStyle = '#2b1a0c';
  ctx.font = `${Math.min(size, 34)}px ${fontFamily}`;
  wrap(ctx, reply.ps.text, maxWidth - 170).forEach((l, i) => ctx.fillText(l, left + 160, psTop + 50 + i * 42));

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the picture. Try again?'))), 'image/png'),
  );
}
