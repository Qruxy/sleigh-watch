/**
 * Saving North Pole Cam clips: a video of the whole tape (recorded from a
 * canvas as it plays, so it takes as long as the tape) and a small GIF of
 * one scene for sharing in messages. Both are made on this device.
 */
import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { END_SECS, clipLength, drawClip, type DrawOptions, type ReadyClip } from './clip';

export function videoType(): { mime: string; ext: string } | null {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return null;
  for (const [mime, ext] of [
    ['video/mp4;codecs=avc1', 'mp4'],
    ['video/mp4', 'mp4'],
    ['video/webm;codecs=vp9', 'webm'],
    ['video/webm;codecs=vp8', 'webm'],
    ['video/webm', 'webm'],
  ] as const) {
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  }
  return null;
}

/** Record the clips one after another into a single video. */
export async function recordTape(
  clips: ReadyClip[],
  opts: DrawOptions,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<{ blob: Blob; ext: string }> {
  const type = videoType();
  if (!type) throw new Error('This browser cannot save video.');
  const canvas = document.createElement('canvas');
  canvas.width = 1280; canvas.height = 854;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw video.');
  const stream = canvas.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: type.mime, videoBitsPerSecond: 5_000_000 });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const stopped = new Promise<void>((r) => { rec.onstop = () => r(); });

  const lengths = clips.map((c) => clipLength(c.def));
  const total = lengths.reduce((a, b) => a + b, 0);
  drawClip(ctx, clips[0], 0, opts);
  rec.start(500);
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      if (signal?.aborted) { resolve(); return; }
      let t = (performance.now() - t0) / 1000;
      if (t >= total) { resolve(); return; }
      onProgress(t / total);
      let i = 0;
      while (i < clips.length - 1 && t >= lengths[i]) { t -= lengths[i]; i++; }
      drawClip(ctx, clips[i], t, opts);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  await stopped;
  stream.getTracks().forEach((tr) => tr.stop());
  canvas.width = canvas.height = 0;
  if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
  onProgress(1);
  return { blob: new Blob(parts, { type: type.mime.split(';')[0] }), ext: type.ext };
}

/** A small looping GIF of the best moment of one scene: Santa holds the letter up and the camera zooms in (about 2-4 MB). */
export async function makeGif(clip: ReadyClip, opts: DrawOptions, onProgress: (fraction: number) => void): Promise<Blob> {
  const W = 420, H = 280, FPS = 9;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This browser cannot draw pictures.');
  const gif = GIFEncoder();
  const last = clip.def.beats[clip.def.beats.length - 1];
  const from = clipLength(clip.def) - END_SECS - last.secs;
  const frames = Math.ceil((last.secs + END_SECS) * FPS);
  for (let f = 0; f < frames; f++) {
    drawClip(ctx, clip, from + f / FPS, opts);
    const { data } = ctx.getImageData(0, 0, W, H);
    const palette = quantize(data, 256, { format: 'rgb565' });
    gif.writeFrame(applyPalette(data, palette, 'rgb565'), W, H, { palette, delay: 1000 / FPS });
    onProgress((f + 1) / frames);
    // Give the page a breath every few frames so it stays responsive.
    if (f % 4 === 3) await new Promise((r) => setTimeout(r, 0));
  }
  gif.finish();
  canvas.width = canvas.height = 0;
  return new Blob([gif.bytes() as Uint8Array<ArrayBuffer>], { type: 'image/gif' });
}
