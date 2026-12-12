'use client';

/**
 * North Pole Cam: "security camera" photos of Santa and the elves holding
 * the child's own letter. The letter is the one written on this site or a
 * photo of a handwritten one; every picture is made on this device.
 */
import NextImage from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { CAM_SHOTS, drawTypedLetter, preloadCam, renderCam, type CamShot, type TypedLetter } from '@/lib/cam/composite';
import { LetterScanner, readPhoto } from './letter-scanner';
import dynamic from 'next/dynamic';
import { GrownOnly, GrownUpLink } from '@/components/grown-up-gate';

// The tape player and its GIF maker load only once there are pictures to play.
const CamTapes = dynamic(() => import('./cam-tapes').then((m) => m.CamTapes), { ssr: false });
import type { Letter } from '@/lib/letters/compose';
import { useDialogFocus } from '@/components/use-dialog';

const LETTER_KEY = 'sleighwatch-letter-v1';
const UNLOCK_KEY = 'sleighwatch-cam-unlocked';
/** When set, full-size pictures are a small paid extra (honour system, see README). */
const PAY_URL = process.env.NEXT_PUBLIC_CAM_PAY_URL ?? '';

interface Feed { shot: CamShot; url: string; blob: Blob }
type Scene = 'choose' | 'adjust' | 'connecting' | 'feeds';

function readTypedLetter(): TypedLetter | null {
  try {
    const l = JSON.parse(localStorage.getItem(LETTER_KEY) ?? 'null') as (TypedLetter & { sent?: boolean }) | null;
    if (l && (l.wishes?.some((w) => w.trim()) || l.note?.trim() || l.deed?.trim())) return l;
  } catch { /* unreadable storage: no saved letter */ }
  return null;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not save the picture.'))), 'image/jpeg', 0.9));

export function NorthPoleCam({ name, reducedMotion }: { name: string; reducedMotion: boolean }) {
  const lightbox = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene>('choose');
  const [typed, setTyped] = useState<TypedLetter | null>(null);
  const [photo, setPhoto] = useState<ImageData | null>(null);
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [page, setPage] = useState<HTMLCanvasElement | null>(null);
  const [spoken, setSpoken] = useState<Letter | null>(null);
  const [online, setOnline] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  useDialogFocus(lightbox, open != null);
  const [error, setError] = useState('');
  const [unlocked, setUnlocked] = useState(!PAY_URL);
  const file = useRef<HTMLInputElement>(null);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const refresh = () => setTyped(readTypedLetter());
    refresh();
    window.addEventListener('sleighwatch-letter', refresh);
    window.addEventListener('focus', refresh);
    if (PAY_URL) {
      try {
        if (new URLSearchParams(window.location.search).get('cam') === 'thanks') localStorage.setItem(UNLOCK_KEY, '1');
        setUnlocked(localStorage.getItem(UNLOCK_KEY) === '1');
      } catch { /* blocked storage: stays a preview */ }
    }
    // Fetch the photos once the section is close to the screen.
    const el = section.current;
    const io = el ? new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { preloadCam(); io?.disconnect(); } }, { rootMargin: '600px' }) : null;
    if (el && io) io.observe(el);
    return () => { window.removeEventListener('sleighwatch-letter', refresh); window.removeEventListener('focus', refresh); io?.disconnect(); };
  }, []);

  useEffect(() => () => feeds.forEach((f) => URL.revokeObjectURL(f.url)), [feeds]);

  const connect = useCallback(async (page: HTMLCanvasElement, words: Letter | null = null) => {
    setScene('connecting');
    setPage(page);
    setSpoken(words);
    setError('');
    setOnline(0);
    section.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    const started = performance.now();
    const out: Feed[] = [];
    try {
      for (const [i, shot] of CAM_SHOTS.entries()) {
        const c = await renderCam(shot, page, { preview: !unlocked, seed: i + 11 });
        const blob = await toBlob(c);
        c.width = c.height = 0; // free the canvas memory (iOS Safari limit)
        out.push({ shot, blob, url: URL.createObjectURL(blob) });
        setOnline(i + 1);
        // Let the "connecting" screen breathe a little; it is part of the fun.
        await new Promise((r) => setTimeout(r, reducedMotion ? 0 : 280));
      }
      const wait = (reducedMotion ? 0 : 2600) - (performance.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      setFeeds(out);
      setScene('feeds');
    } catch (err) {
      console.error('North Pole Cam failed', err);
      out.forEach((f) => URL.revokeObjectURL(f.url));
      setError('The North Pole cameras could not connect in this browser. Try another browser, or a computer.');
      setScene('choose');
    }
  }, [reducedMotion, unlocked]);

  const useTyped = async () => {
    if (!typed) return;
    let words: Letter | null = null;
    try {
      const raw = JSON.parse(localStorage.getItem(LETTER_KEY) ?? 'null') as Partial<Letter> | null;
      words = { name: typed.name ?? '', town: raw?.town ?? '', deed: typed.deed ?? '', wishes: typed.wishes ?? [], note: typed.note ?? '' };
    } catch { words = { name: typed.name ?? '', town: '', deed: typed.deed ?? '', wishes: typed.wishes ?? [], note: typed.note ?? '' }; }
    try { await connect(await drawTypedLetter(typed), words); } catch (err) { console.error(err); setError('Could not draw the letter. Please try again.'); }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setError('');
    try {
      setPhoto(await readPhoto(f));
      setScene('adjust');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That photo could not be opened.');
    }
  };

  const download = (f: Feed) => {
    const a = document.createElement('a');
    a.href = f.url;
    a.download = `north-pole-cam-${f.shot.id.replace('cam-', '')}${name ? `-${name.toLowerCase().replace(/[^a-z]+/g, '-')}` : ''}.jpg`;
    a.click();
  };
  const share = async (list: Feed[]) => {
    const files = list.map((f) => new File([f.blob], `north-pole-cam-${f.shot.id.replace('cam-', '')}.jpg`, { type: 'image/jpeg' }));
    if (navigator.canShare?.({ files })) {
      try { await navigator.share({ files, title: 'North Pole Cam' }); } catch { /* closed the share sheet */ }
    } else list.forEach(download);
  };

  return (
    <section ref={section} id="cam" aria-labelledby="cam-title" className="scroll-mt-20 overflow-hidden rounded-3xl border border-emerald-300/15 bg-[#07101f]">
      <div className="flex flex-wrap items-center gap-4 border-b border-white/10 bg-gradient-to-r from-[#0d1a2f] to-[#07101f] px-5 py-5 sm:px-8">
        <NextImage src={asset('/img/icon-camera.webp')} alt="" width={72} height={72} className="h-14 w-14 sm:h-16 sm:w-16" />
        <div className="min-w-0 flex-1">
          <h2 id="cam-title" className="font-display text-2xl font-bold text-white sm:text-3xl">North Pole Cam</h2>
          <p className="text-base text-slate-300">The elves keep cameras all over the workshop. Send a letter, then catch Santa reading it.</p>
        </div>
        <p className="hidden items-center gap-2 rounded-full border border-red-400/30 bg-red-500/10 px-3 py-1.5 font-mono text-xs font-bold tracking-widest text-red-300 sm:flex">
          <span aria-hidden="true" className="cam-rec h-2.5 w-2.5 rounded-full bg-red-500" /> 6 CAMERAS
        </p>
      </div>

      <div className="p-5 sm:p-8">
        {/* Outside the scenes, so "choose another photo" works from any of them. */}
        <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        <AnimatePresence mode="wait" initial={false}>
          {scene === 'choose' && (
            <motion.div key="choose" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <div className="grid gap-4 md:grid-cols-2">
                <button
                  type="button"
                  onClick={typed ? useTyped : () => document.getElementById('write')?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' })}
                  className="press group flex items-center gap-4 rounded-2xl border border-amber-300/30 bg-gradient-to-br from-[#1b2b52] to-[#0e1a33] p-5 text-left hover:border-amber-300/70"
                >
                  <NextImage src={asset('/img/envelope.webp')} alt="" width={96} height={96} className="h-20 w-20 shrink-0 transition-transform group-enabled:group-hover:-rotate-6 group-enabled:group-hover:scale-105" />
                  <span>
                    <span className="block font-display text-xl font-bold text-white">{typed ? `Use ${typed.name ? `${typed.name}’s` : 'my'} letter` : 'Write your letter first'}</span>
                    <span className="mt-1 block text-sm text-slate-300">
                      {typed ? 'The one you sent to Santa on this page.' : 'Tap here to go to the letter. Once it is sent, Santa reads it on camera.'}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => file.current?.click()}
                  className="press group flex items-center gap-4 rounded-2xl border border-emerald-300/25 bg-gradient-to-br from-[#12302b] to-[#0b1d1d] p-5 text-left hover:border-emerald-300/60"
                >
                  <NextImage src={asset('/img/letter-paper.webp')} alt="" width={96} height={96} className="h-20 w-16 shrink-0 rotate-[-4deg] rounded object-cover shadow-lg transition-transform group-hover:rotate-2" />
                  <span>
                    <span className="block font-display text-xl font-bold text-white">Photo of a handwritten letter</span>
                    <span className="mt-1 block text-sm text-slate-300">Take a picture of the real letter or wish list. It stays on this device.</span>
                  </span>
                </button>
              </div>
              {error && <p role="alert" className="mt-4 text-center text-amber-200">{error}</p>}
              <CamPreviewStrip />
            </motion.div>
          )}

          {scene === 'adjust' && photo && (
            <motion.div key="adjust" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <LetterScanner photo={photo} onDone={(page) => void connect(page)} onCancel={() => { setScene('choose'); file.current?.click(); }} />
            </motion.div>
          )}

          {scene === 'connecting' && (
            <motion.div key="connecting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mx-auto max-w-2xl" role="status" aria-live="polite">
              <div className="cam-static relative aspect-[3/2] overflow-hidden rounded-2xl border border-white/10 bg-black">
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center font-mono">
                  <p className="text-lg font-bold tracking-widest text-emerald-300">CONNECTING TO THE NORTH POLE…</p>
                  <ul className="space-y-1 text-sm text-emerald-200/90">
                    {CAM_SHOTS.map((s, i) => (
                      <li key={s.id} className={i < online ? 'opacity-100' : 'opacity-30'}>
                        {s.label} {i < online ? '· ONLINE ✓' : '· …'}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.div>
          )}

          {scene === 'feeds' && (
            <motion.div key="feeds" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-center font-display text-xl font-bold text-white">
                Caught on camera! {name ? `Santa is reading ${name}’s letter.` : 'Santa is reading your letter.'}
              </p>
              {page && (
                <div className="mt-5">
                  <CamTapes page={page} name={name || spoken?.name || ''} letter={spoken} preview={!unlocked} payUrl={PAY_URL} reducedMotion={reducedMotion} />
                </div>
              )}
              <h3 className="mt-10 text-center font-display text-lg font-bold text-slate-200">Six more cameras caught it too</h3>
              <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
                {feeds.map((f, i) => (
                  <motion.li key={f.shot.id} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: reducedMotion ? 0 : i * 0.12 }}>
                    <button type="button" onClick={() => setOpen(i)} className="press group relative block w-full overflow-hidden rounded-xl border border-white/10 bg-black text-left focus-visible:ring-2 focus-visible:ring-amber-300">
                      {/* eslint-disable-next-line @next/next/no-img-element -- local blob made on this device */}
                      <img src={f.url} alt={`${f.shot.title}: Santa's camera picture with the letter`} className="cam-feed block aspect-[3/2] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                      <span aria-hidden="true" className="cam-scan pointer-events-none absolute inset-0" />
                      <span className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-6 text-sm font-semibold text-white">{f.shot.title}</span>
                    </button>
                  </motion.li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {unlocked ? (
                  <>
                    <button type="button" onClick={() => void share(feeds)} className="press min-h-[52px] rounded-full bg-amber-300 px-6 text-lg font-bold text-[#1b1300] hover:bg-amber-200">
                      Save all 6 pictures
                    </button>
                  </>
                ) : (
                  <GrownUpLink href={PAY_URL} className="press inline-flex min-h-[52px] items-center gap-2 rounded-full bg-amber-300 px-6 text-lg font-bold text-[#1b1300] hover:bg-amber-200">
                    Get all 6 without the PREVIEW stamp
                  </GrownUpLink>
                )}
                <button type="button" onClick={() => { setScene('choose'); setFeeds([]); setPage(null); }} className="press min-h-[52px] rounded-full border border-white/20 px-6 font-semibold text-slate-200 hover:bg-white/5">
                  Try another letter
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <GrownOnly>
          <p className="mt-6 text-center text-xs text-slate-400">
            Grown-ups: the pictures are made right here in your browser. Your photo and letter are never uploaded.
          </p>
        </GrownOnly>
      </div>

      <AnimatePresence>
        {open != null && feeds[open] && (
          <motion.div
            ref={lightbox}
            role="dialog"
            aria-modal="true"
            aria-label={feeds[open].shot.title}
            className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/90 p-3 sm:p-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(null)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(null);
              if (e.key === 'ArrowRight') setOpen((o) => (o == null ? o : (o + 1) % feeds.length));
              if (e.key === 'ArrowLeft') setOpen((o) => (o == null ? o : (o - 1 + feeds.length) % feeds.length));
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob made on this device */}
            <img src={feeds[open].url} alt={`${feeds[open].shot.title}: Santa's camera picture with the letter`} className="max-h-[78vh] w-auto max-w-full rounded-lg shadow-2xl" onClick={(e) => e.stopPropagation()} />
            <div className="mt-4 flex flex-wrap justify-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setOpen((o) => (o! - 1 + feeds.length) % feeds.length)} className="press min-h-[48px] rounded-full border border-white/25 px-5 font-semibold text-white">‹ Back</button>
              {unlocked && <button type="button" autoFocus onClick={() => download(feeds[open])} className="press min-h-[48px] rounded-full bg-amber-300 px-6 font-bold text-[#1b1300]">Download</button>}
              <button type="button" onClick={() => setOpen((o) => (o! + 1) % feeds.length)} className="press min-h-[48px] rounded-full border border-white/25 px-5 font-semibold text-white">Next ›</button>
              <button type="button" autoFocus={!unlocked} onClick={() => setOpen(null)} className="press min-h-[48px] rounded-full border border-white/25 px-5 font-semibold text-white">Close</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** A peek at three camera rooms before a letter is sent. */
function CamPreviewStrip() {
  const picks = CAM_SHOTS.filter((s) => ['cam-desk', 'cam-stable', 'cam-sleigh'].includes(s.id));
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-3" aria-hidden="true">
      {picks.map((s, i) => (
        <div key={s.id} className={`relative overflow-hidden rounded-xl border border-white/10 bg-black ${i > 0 ? 'hidden sm:block' : ''}`}>
          <NextImage src={asset(`/cam/${s.id}.webp`)} alt="" width={512} height={341} className="cam-feed aspect-[3/2] w-full object-cover opacity-70 blur-[1.5px] grayscale-[35%]" />
          <span className="cam-scan pointer-events-none absolute inset-0" />
          <span className="absolute left-2 top-2 flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-white/90 sm:text-xs">
            <span className="cam-rec h-2 w-2 rounded-full bg-red-500" />{s.label.split(' · ')[0]}
          </span>
          <span className="absolute inset-x-0 bottom-2 text-center font-mono text-[10px] tracking-widest text-emerald-200/90 sm:text-xs">WAITING FOR A LETTER</span>
        </div>
      ))}
    </div>
  );
}
