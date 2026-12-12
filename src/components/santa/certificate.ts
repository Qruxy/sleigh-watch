import { asset } from '@/lib/asset';

/**
 * The Official Sleigh Spotter certificate, drawn on a canvas in the browser.
 * The child's name never leaves the device: the PNG is made locally and
 * handed straight to the download link or print window.
 */

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, start: number, family: string, weight = '700') {
  let size = start;
  do {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 4;
  } while (size > 24);
  return size;
}

export async function drawCertificate(name: string, place: string): Promise<Blob> {
  const W = 1200, H = 1800;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser');

  const [frame, lead, badge] = await Promise.all([
    loadImage(asset('/img/certificate-frame.webp')),
    loadImage(asset('/img/reindeer-rudolph.webp')),
    loadImage(asset('/img/icon-star.webp')),
  ]);
  ctx.drawImage(frame, 0, 0, W, H);

  const serif = 'Georgia, "Times New Roman", serif';
  const display = '"Fredoka", "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0B3D91';
  ctx.font = `700 40px ${display}`;
  ctx.fillText('THE NORTH POLE FLIGHT DESK', W / 2, 360);
  ctx.fillStyle = '#7a5a12';
  ctx.font = `italic 38px ${serif}`;
  ctx.fillText('proudly names', W / 2, 440);

  ctx.drawImage(badge, W / 2 - 90, 470, 180, 180);

  ctx.fillStyle = '#8b1426';
  const size = fitText(ctx, name, 820, 150, serif, '700');
  ctx.font = `700 ${size}px ${serif}`;
  ctx.fillText(name, W / 2, 800);

  ctx.fillStyle = '#0B3D91';
  ctx.font = `800 64px ${display}`;
  ctx.fillText('Official Sleigh Spotter', W / 2, 910);

  ctx.fillStyle = '#2a2a2a';
  ctx.font = `34px ${serif}`;
  const lines = [
    'for keeping watch for the sleigh on Christmas Eve',
    `from ${place} on Christmas Eve 2026,`,
    'helping Santa\'s sleigh find its way home.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 1000 + i * 52));

  ctx.drawImage(lead, W / 2 - 140, 1170, 280, 280);
  ctx.fillStyle = '#0B3D91';
  ctx.font = `italic 34px ${serif}`;
  ctx.fillText('Signed with a glowing nose by Rudolph', W / 2, 1500);
  ctx.fillStyle = '#555';
  ctx.font = `26px ${display}`;
  ctx.fillText('Sleigh Watch', W / 2, 1560);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the certificate image'))), 'image/png'),
  );
}
