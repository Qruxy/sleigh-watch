'use client';
/**
 * The North Pole Cam tapes: short security-camera clips of Santa opening,
 * reading and showing the child's own letter. Plays on the page (Santa and an
 * elf can read the letter aloud along with it), and saves as a video of the
 * whole tape or a GIF of one scene. Everything is made on this device.
 */
import { GrownUpLink } from '@/components/grown-up-gate';
import { useEffect, useRef, useState } from 'react';
import { CLIPS, clipLength, drawClip, prepareClip, releaseClip, type ReadyClip } from '@/lib/cam/clip';
import { makeGif, recordTape, videoType } from '@/lib/cam/export';
import { letterScript } from '@/lib/letters/voice-script';
import type { Letter } from '@/lib/letters/compose';
import { canSpeak, onSpeech, speak, stopSpeaking } from '@/lib/voice';

interface Props {
  page: HTMLCanvasElement;
  name: string;
  letter: Letter | null;
  preview: boolean;
  payUrl: string;
  reducedMotion: boolean;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

async function saveFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  // Phones: the share sheet saves straight to Photos or Messages.
  if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: 'North Pole Cam' }); return; } catch { /* closed the share sheet */ return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function CamTapes({ page, name, letter, preview, payUrl, reducedMotion }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [clips, setClips] = useState<ReadyClip[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [which, setWhich] = useState(0);
  const [playing, setPlaying] = useState(!reducedMotion);
  const [visible, setVisible] = useState(true);
  const [talking, setTalking] = useState(false);
  const [busy, setBusy] = useState<{ what: 'video' | 'gif'; p: number } | null>(null);
  const [note, setNote] = useState('');
  const start = useRef(0);
  const abort = useRef<AbortController | null>(null);

  // Make the frames once for this letter.
  useEffect(() => {
    let live = true;
    const made: ReadyClip[] = [];
    (async () => {
      try {
        for (const [i, def] of CLIPS.entries()) made.push(await prepareClip(def, page, 20 + i * 5));
        if (live) setClips(made); else made.forEach(releaseClip);
      } catch (err) {
        console.error('North Pole Cam tapes failed', err);
        made.forEach(releaseClip);
        if (live) setFailed(true);
      }
    })();
    return () => { live = false; };
  }, [page]);
  useEffect(() => () => { clips?.forEach(releaseClip); }, [clips]);

  useEffect(() => onSpeech((s) => setTalking(s.id === 'cam-tape')), []);
  useEffect(() => () => { abort.current?.abort(); stopSpeaking(); }, []);

  // Only animate while the player is on screen.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => setVisible(es.some((e) => e.isIntersecting)), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The playback loop.
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !clips) return;
    const clip = clips[which];
    const len = clipLength(clip.def);
    const opts = { name, preview };
    if (!playing || !visible) {
      // A still: the moment the letter fills the screen.
      drawClip(ctx, clip, playing ? 0 : len - 2.6, opts);
      return;
    }
    let raf = 0;
    start.current = performance.now();
    const tick = () => {
      const t = ((performance.now() - start.current) / 1000) % len;
      drawClip(ctx, clip, t, opts);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clips, which, playing, visible, name, preview]);

  const listen = () => {
    if (talking) { stopSpeaking(); return; }
    setPlaying(true);
    start.current = performance.now();
    const l: Letter = letter ?? { name, town: '', deed: '', wishes: [], note: '' };
    const lines = letter
      ? letterScript(l)
      : [
          { who: 'elf' as const, text: `Santa! Santa! A handwritten letter${name ? ` from ${name}` : ''}!` },
          { who: 'santa' as const, text: 'Ho ho ho! What lovely handwriting. Let me read every word of this one slowly.' },
          { who: 'santa' as const, text: `Thank you${name ? `, ${name}` : ''}. This one is going on the big letter board. Merry Christmas!` },
        ];
    void speak('cam-tape', lines);
  };

  const saveVideo = async () => {
    if (!clips) return;
    setNote('');
    abort.current = new AbortController();
    setBusy({ what: 'video', p: 0 });
    try {
      const { blob, ext } = await recordTape(clips, { name, preview }, (p) => setBusy({ what: 'video', p }), abort.current.signal);
      await saveFile(blob, `north-pole-cam-tape${name ? `-${slug(name)}` : ''}.${ext}`);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setNote('The video could not be saved in this browser. The GIF should still work.');
    } finally { setBusy(null); }
  };

  const saveGif = async () => {
    if (!clips) return;
    setNote('');
    setBusy({ what: 'gif', p: 0 });
    try {
      const blob = await makeGif(clips[which], { name, preview }, (p) => setBusy({ what: 'gif', p }));
      await saveFile(blob, `north-pole-cam-${clips[which].def.id}${name ? `-${slug(name)}` : ''}.gif`);
    } catch (err) {
      console.error(err);
      setNote('The GIF could not be made in this browser.');
    } finally { setBusy(null); }
  };

  if (failed) return null;
  const canVideo = typeof window !== 'undefined' && !!videoType();

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-mono text-sm font-bold tracking-widest text-red-300">
          <span aria-hidden="true" className="cam-rec h-2.5 w-2.5 rounded-full bg-red-500" /> THE TAPES
        </p>
        <div role="tablist" aria-label="Camera" className="flex gap-1 rounded-full bg-white/5 p-1">
          {CLIPS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={which === i}
              onClick={() => setWhich(i)}
              className={`min-h-[40px] rounded-full px-4 text-sm font-bold transition-colors ${which === i ? 'bg-amber-300 text-[#1b1300]' : 'text-slate-200 hover:bg-white/10'}`}
            >
              {c.title}
            </button>
          ))}
        </div>
      </div>

      <div ref={box} className="relative mt-3 overflow-hidden rounded-2xl border border-white/10 bg-black shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
        <canvas
          ref={canvas}
          width={1152}
          height={768}
          role="img"
          aria-label={`Camera clip: Santa opens, reads and shows ${name ? `${name}’s` : 'your'} letter in ${CLIPS[which].title}`}
          className="block aspect-[3/2] w-full"
        />
        {!clips && (
          <div className="cam-static absolute inset-0 grid place-items-center font-mono text-sm font-bold tracking-widest text-emerald-300" role="status">
            REWINDING THE TAPE…
          </div>
        )}
        {clips && (
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause the tape' : 'Play the tape'}
            className="absolute bottom-3 left-1/2 grid h-11 w-11 -translate-x-1/2 place-items-center rounded-full bg-black/55 text-white backdrop-blur hover:bg-black/75 sm:bottom-4"
          >
            {playing ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
            )}
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {canSpeak() && (
          <button type="button" onClick={listen} disabled={!clips} aria-pressed={talking} className="press inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[#b3122b] px-6 font-display text-lg font-bold text-white hover:bg-[#9c0f25] disabled:opacity-50">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M4 10v4h4l5 4V6L8 10H4z" /></svg>
            {talking ? 'Stop' : 'Hear Santa read it'}
          </button>
        )}
        {preview ? (
          <GrownUpLink href={payUrl} className="press inline-flex min-h-[52px] items-center gap-2 rounded-full bg-amber-300 px-6 font-display text-lg font-bold text-[#1b1300] hover:bg-amber-200">
            Get the tape without the PREVIEW stamp
          </GrownUpLink>
        ) : (
          <>
            {canVideo && (
              <button type="button" onClick={() => void saveVideo()} disabled={!clips || !!busy} className="press min-h-[52px] rounded-full bg-amber-300 px-6 font-display text-lg font-bold text-[#1b1300] hover:bg-amber-200 disabled:opacity-60">
                {busy?.what === 'video' ? `Recording the tape… ${Math.round(busy.p * 100)}%` : 'Save the video'}
              </button>
            )}
            <button type="button" onClick={() => void saveGif()} disabled={!clips || !!busy} className="press min-h-[52px] rounded-full border border-white/25 px-6 font-display text-base font-bold text-white hover:bg-white/10 disabled:opacity-60">
              {busy?.what === 'gif' ? `Making the GIF… ${Math.round(busy.p * 100)}%` : 'Save as GIF'}
            </button>
          </>
        )}
      </div>
      {note && <p role="status" className="mt-3 text-center text-amber-200">{note}</p>}
    </div>
  );
}
