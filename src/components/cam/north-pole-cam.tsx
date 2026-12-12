'use client';

/**
 * North Pole Cam: "security camera" photos of Santa and the elves holding
 * the child's own letter. The letter is the one written on this site or a
 * photo of a handwritten one; every picture is made on this device.
 *
 * The Camera Room: a cosy elf security room. A wall of little monitors waits
 * for a letter; two big picture buttons on the wooden desk (my letter / a
 * photo of a letter). Pressing one switches the six monitors on one by one,
 * then the tapes play on the big set and the six pictures fill the wall.
 */
import NextImage from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { award } from '@/lib/postmarks';
import { goTo } from '@/lib/goto';
import { CAM_SHOTS, drawTypedLetter, preloadCam, renderCam, type CamShot, type TypedLetter } from '@/lib/cam/composite';
import { LetterScanner, readPhoto } from './letter-scanner';
import dynamic from 'next/dynamic';
import { GrownOnly, GrownUpLink } from '@/components/grown-up-gate';

// The tape player and its GIF maker load only once there are pictures to play.
const CamTapes = dynamic(() => import('./cam-tapes').then((m) => m.CamTapes), { ssr: false });
import type { Letter } from '@/lib/letters/compose';
import { useDialogFocus } from '@/components/use-dialog';
import { play } from '@/lib/sound';
import './north-pole-cam.css';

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
    play('whoosh');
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
      play('chime', 1046);
      award('cam');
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

  // The badge counts the monitors actually on the wall in this scene (none while a photo is being lined up).
  const camCount = scene === 'feeds' ? feeds.length : scene === 'connecting' ? CAM_SHOTS.length : scene === 'choose' ? PREVIEW_IDS.length : 0;

  return (
    <section ref={section} id="cam" aria-labelledby="cam-title" className={`npc ${reducedMotion ? 'npc-calm' : ''}`} data-scene={scene}>
      {/* The security room wall: the camera, the room's name and the wall of monitors. */}
      <div className="npc-wall">
        <div className="npc-head">
          <span className="npc-camera" aria-hidden="true">
            <img src={asset('/img/v7/enamel-camera.webp')} alt="" width={200} height={175} />
            <span className="npc-camera-led" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 id="cam-title" className="npc-title">North Pole Cam</h3>
            <p className="npc-sub">Send a letter, then catch Santa reading it.</p>
          </div>
          {camCount > 0 && <p className="npc-count"><span aria-hidden="true" className="cam-rec npc-count-dot" /> {camCount} {camCount === 1 ? 'camera' : 'cameras'}</p>}
        </div>

        {/* Outside the scenes, so "choose another photo" works from any of them. */}
        <input ref={file} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        <AnimatePresence mode="wait" initial={false}>
          {scene === 'choose' && (
            <motion.div key="choose" initial={{ opacity: 0, y: reducedMotion ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reducedMotion ? 0 : -10 }}>
              <CamPreviewStrip />
              <div className="npc-desk">
                <div className="npc-keys">
                  <button
                    type="button"
                    onClick={typed ? useTyped : () => goTo('write')}
                    className="npc-key npc-key-gold"
                  >
                    <span className="npc-key-pic"><NextImage src={asset('/img/envelope.webp')} alt="" width={96} height={96} className="npc-key-img" /></span>
                    <span className="npc-key-words">
                      <span className="npc-key-title">{typed ? `Use ${typed.name ? `${typed.name}’s` : 'my'} letter` : 'Write your letter first'}</span>
                      <span className="npc-key-sub">
                        {typed ? 'The one you sent to Santa on this page.' : 'Tap here to go to the letter. Once it is sent, Santa reads it on camera.'}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => file.current?.click()}
                    className="npc-key npc-key-green"
                  >
                    <span className="npc-key-pic"><NextImage src={asset('/img/letter-paper.webp')} alt="" width={96} height={96} className="npc-key-img npc-key-paper" /></span>
                    <span className="npc-key-words">
                      <span className="npc-key-title">Photo of a handwritten letter</span>
                      <span className="npc-key-sub">Take a picture of the real letter or wish list. It stays on this device.</span>
                    </span>
                  </button>
                </div>
                {error && <p role="alert" className="npc-error">{error}</p>}
              </div>
            </motion.div>
          )}

          {scene === 'adjust' && photo && (
            <motion.div key="adjust" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="npc-desk">
              <LetterScanner photo={photo} onDone={(page) => void connect(page)} onCancel={() => { setScene('choose'); file.current?.click(); }} />
            </motion.div>
          )}

          {scene === 'connecting' && (
            <motion.div key="connecting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="npc-connect" role="status" aria-live="polite">
              <p className="npc-connect-title">CONNECTING TO THE NORTH POLE…</p>
              <ul className="npc-monitors npc-monitors-six">
                {CAM_SHOTS.map((s, i) => (
                  <li key={s.id} className={`npc-monitor ${i < online ? 'on' : ''}`}>
                    <span className="npc-screen">
                      {i < online && <NextImage src={asset(`/cam/${s.id}.webp`)} alt="" width={512} height={341} className="npc-screen-img" />}
                      <span className="cam-static npc-screen-static" aria-hidden="true" />
                      <span className="npc-screen-label">{s.label} {i < online ? '· ONLINE ✓' : '· …'}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}

          {scene === 'feeds' && (
            <motion.div key="feeds" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="npc-caught">
                Caught on camera! {name ? `Santa is reading ${name}’s letter.` : 'Santa is reading your letter.'}
              </p>
              {page && (
                <div className="mt-4">
                  <CamTapes page={page} name={name || spoken?.name || ''} letter={spoken} preview={!unlocked} payUrl={PAY_URL} reducedMotion={reducedMotion} />
                </div>
              )}
              <h4 className="npc-more">Six more cameras caught it too</h4>
              <ul className="npc-monitors npc-monitors-six npc-feeds">
                {feeds.map((f, i) => (
                  <motion.li key={f.shot.id} className="npc-monitor on" initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: reducedMotion ? 0 : i * 0.12 }}>
                    <button type="button" onClick={() => setOpen(i)} className="npc-screen npc-screen-btn group">
                      {/* eslint-disable-next-line @next/next/no-img-element -- local blob made on this device */}
                      <img src={f.url} alt={`${f.shot.title}: Santa's camera picture with the letter`} className="cam-feed npc-screen-img transition-transform duration-500 group-hover:scale-[1.03]" />
                      <span aria-hidden="true" className="cam-scan pointer-events-none absolute inset-0" />
                      <span className="npc-screen-title">{f.shot.title}</span>
                    </button>
                  </motion.li>
                ))}
              </ul>
              <div className="npc-actions">
                {unlocked ? (
                  <button type="button" onClick={() => void share(feeds)} className="npc-btn npc-btn-gold">
                    Save all 6 pictures
                  </button>
                ) : (
                  <GrownUpLink href={PAY_URL} className="npc-btn npc-btn-gold">
                    Get all 6 without the PREVIEW stamp
                  </GrownUpLink>
                )}
                <button type="button" onClick={() => { setScene('choose'); setFeeds([]); setPage(null); }} className="npc-btn npc-btn-wood">
                  Try another letter
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <GrownOnly>
          <p className="npc-privacy">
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
            <img src={feeds[open].url} alt={`${feeds[open].shot.title}: Santa's camera picture with the letter`} className="max-h-[74vh] w-auto max-w-full rounded-lg border-[6px] border-[#5a3412] shadow-2xl" onClick={(e) => e.stopPropagation()} />
            <div className="mt-4 flex flex-wrap justify-center gap-2" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setOpen((o) => (o! - 1 + feeds.length) % feeds.length)} className="npc-btn npc-btn-wood">‹ Back</button>
              {unlocked && <button type="button" autoFocus onClick={() => download(feeds[open])} className="npc-btn npc-btn-gold">Download</button>}
              <button type="button" onClick={() => setOpen((o) => (o! + 1) % feeds.length)} className="npc-btn npc-btn-wood">Next ›</button>
              <button type="button" autoFocus={!unlocked} onClick={() => setOpen(null)} className="npc-btn npc-btn-wood">Close</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** The monitor wall before a letter is sent: three camera rooms, waiting. */
/** The three monitors shown before a letter is sent. */
const PREVIEW_IDS = ['cam-desk', 'cam-stable', 'cam-sleigh'];

function CamPreviewStrip() {
  const picks = CAM_SHOTS.filter((s) => PREVIEW_IDS.includes(s.id));
  return (
    <ul className="npc-monitors npc-monitors-three" aria-hidden="true">
      {picks.map((s) => (
        <li key={s.id} className="npc-monitor">
          <span className="npc-screen">
            <NextImage src={asset(`/cam/${s.id}.webp`)} alt="" width={512} height={341} className="cam-feed npc-screen-img npc-screen-wait" />
            <span className="cam-scan pointer-events-none absolute inset-0" />
            <span className="npc-screen-cam"><span className="cam-rec npc-rec" />{s.label.split(' · ')[0]}</span>
            <span className="npc-screen-waiting">WAITING<span className="npc-screen-waiting-more"> FOR A LETTER</span></span>
          </span>
        </li>
      ))}
    </ul>
  );
}
