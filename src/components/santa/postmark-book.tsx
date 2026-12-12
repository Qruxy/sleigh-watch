'use client';

/**
 * The child's North Pole postmark book: one inked stamp for each thing they
 * really did on the site, a keepsake picture made on the device, and a small
 * celebration whenever a new stamp lands.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useId, useState } from 'react';
import { POSTMARKS, POSTMARK_NEW, usePostmarks, type PostmarkDef } from '@/lib/postmarks';
import { play } from '@/lib/sound';

function dayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(y, m - 1, d));
}

export function Stamp({ def, day, size = 132, tilt = 0 }: { def: PostmarkDef; day?: string; size?: number; tilt?: number }) {
  const id = useId().replace(/:/g, '');
  const earned = !!day;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={earned ? `${def.title} postmark, ${dayLabel(day!)}` : `${def.title}: not stamped yet`} style={{ transform: `rotate(${tilt}deg)` }} className="block">
      <defs>
        <path id={`${id}-ring`} d="M60 60 m-41 0 a41 41 0 1 1 82 0 a41 41 0 1 1 -82 0" />
        <filter id={`${id}-ink`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" />
          <feDisplacementMap in="SourceGraphic" scale="2.2" />
        </filter>
      </defs>
      {earned ? (
        <g filter={`url(#${id}-ink)`} fill="none" stroke={def.ink} opacity="0.92">
          <circle cx="60" cy="60" r="55" strokeWidth="3" />
          <circle cx="60" cy="60" r="49" strokeWidth="1.5" />
          <circle cx="60" cy="60" r="31" strokeWidth="1.5" />
          <text fill={def.ink} stroke="none" fontSize="11.5" fontWeight="800" letterSpacing="1.6" fontFamily="var(--font-display), system-ui">
            <textPath href={`#${id}-ring`} startOffset="2%">{`NORTH POLE ★ ${def.title.toUpperCase()} ★`}</textPath>
          </text>
          <path d={def.mark} transform="translate(46 44) scale(1.17)" stroke={def.ink} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill={def.id === 'stars' || def.id === 'stable' ? def.ink : 'none'} />
          <text x="60" y="84" textAnchor="middle" fill={def.ink} stroke="none" fontSize="9" fontWeight="700" fontFamily="var(--font-display), system-ui">{dayLabel(day!).toUpperCase()}</text>
        </g>
      ) : (
        <g fill="none" stroke="rgba(255,236,200,0.35)" strokeDasharray="4 5" strokeWidth="2">
          <circle cx="60" cy="60" r="52" />
          <text x="60" y="66" textAnchor="middle" fill="rgba(255,236,200,0.45)" stroke="none" fontSize="24" fontFamily="var(--font-display), system-ui">?</text>
        </g>
      )}
    </svg>
  );
}

const TILTS = [-8, 5, -3, 9, -6, 4, -10];

async function drawKeepsake(name: string, book: Record<string, string>): Promise<Blob> {
  const W = 1200, H = 900;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) throw new Error('This browser cannot draw pictures.');
  // Paper.
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fdf3dc'); bg.addColorStop(1, '#f4e2b8');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#b3122b'; g.lineWidth = 14; g.strokeRect(22, 22, W - 44, H - 44);
  g.strokeStyle = '#e2b54a'; g.lineWidth = 4; g.strokeRect(40, 40, W - 80, H - 80);
  const family = getComputedStyle(document.body).getPropertyValue('--font-display') || 'system-ui';
  g.fillStyle = '#8b1426'; g.textAlign = 'center';
  g.font = `700 64px ${family}, system-ui, sans-serif`;
  g.fillText(name ? `${name}'s North Pole Postmarks` : 'My North Pole Postmarks', W / 2, 135);
  g.fillStyle = '#5b3a1c'; g.font = `500 28px ${family}, system-ui, sans-serif`;
  const got = POSTMARKS.filter((p) => book[p.id]);
  g.fillText(`${got.length} of ${POSTMARKS.length} stamped · Christmas 2026`, W / 2, 185);
  // Stamps: render each SVG stamp to an image.
  const cols = 4, cell = 250, top = 230;
  for (let i = 0; i < POSTMARKS.length; i++) {
    const p = POSTMARKS[i];
    const x = 600 - (cols * cell) / 2 + (i % cols) * cell + (Math.floor(i / cols) === 1 ? cell / 2 : 0);
    const y = top + Math.floor(i / cols) * 300;
    if (book[p.id]) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="200" height="200">
        <g fill="none" stroke="${p.ink}" opacity="0.92"><circle cx="60" cy="60" r="55" stroke-width="3"/><circle cx="60" cy="60" r="49" stroke-width="1.5"/><circle cx="60" cy="60" r="31" stroke-width="1.5"/></g>
        <path d="${p.mark}" transform="translate(46 44) scale(1.17)" stroke="${p.ink}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="${p.id === 'stars' || p.id === 'stable' ? p.ink : 'none'}"/>
        <text x="60" y="84" text-anchor="middle" fill="${p.ink}" font-size="9" font-weight="700" font-family="sans-serif">${dayLabel(book[p.id]).toUpperCase()}</text></svg>`;
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await img.decode().catch(() => undefined);
      g.save(); g.translate(x + 125, y + 100); g.rotate((TILTS[i % TILTS.length] * Math.PI) / 180);
      g.drawImage(img, -100, -100, 200, 200); g.restore();
      g.fillStyle = p.ink; g.font = `700 26px ${family}, system-ui, sans-serif`;
      g.fillText(p.title, x + 125, y + 238);
    } else {
      g.setLineDash([10, 12]); g.strokeStyle = 'rgba(122,74,36,0.35)'; g.lineWidth = 4;
      g.beginPath(); g.arc(x + 125, y + 100, 88, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(122,74,36,0.45)'; g.font = `600 24px ${family}, system-ui, sans-serif`;
      g.fillText(p.title, x + 125, y + 238);
    }
  }
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the picture.'))), 'image/png'));
}

export function PostmarkBook({ name }: { name: string }) {
  const book = usePostmarks();
  const got = POSTMARKS.filter((p) => book[p.id]).length;
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const keep = async () => {
    setBusy(true); setNote('');
    try {
      const blob = await drawKeepsake(name, book);
      if (url) URL.revokeObjectURL(url);
      setUrl(URL.createObjectURL(blob));
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not make the picture.');
    } finally { setBusy(false); }
  };

  return (
    <section id="postmarks" aria-labelledby="postmarks-title" className="postmark-book relative mx-auto mt-10 max-w-3xl scroll-mt-40 rounded-3xl p-5 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200/90">North Pole Post Office</p>
          <h2 id="postmarks-title" className="font-display text-3xl font-bold text-white">{name ? `${name}'s postmark book` : 'My postmark book'}</h2>
          <p className="mt-1 text-amber-50/80">Every stamp is something you really did. {got} of {POSTMARKS.length} so far.</p>
        </div>
        {got > 0 && (
          <button type="button" onClick={keep} disabled={busy} className="press min-h-[48px] rounded-full bg-amber-300 px-5 font-bold text-[#1b1300] hover:bg-amber-200 disabled:opacity-60">
            {busy ? 'Printing…' : 'Make my keepsake'}
          </button>
        )}
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4" role="list">
        {POSTMARKS.map((p, i) => (
          <li key={p.id} className="flex flex-col items-center text-center">
            <Stamp def={p} day={book[p.id]} tilt={book[p.id] ? TILTS[i % TILTS.length] : 0} size={112} />
            <p className={`mt-1 font-display text-base font-bold ${book[p.id] ? 'text-white' : 'text-amber-50/60'}`}>{p.title}</p>
            <p className="text-xs leading-snug text-amber-50/70">{book[p.id] ? p.did : hint(p.id)}</p>
          </li>
        ))}
      </ul>
      {note && <p role="status" className="mt-3 text-amber-200">{note}</p>}
      {url && (
        <div className="mt-5 rounded-2xl border border-white/10 bg-[#060B16]/70 p-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL from the canvas */}
          <img src={url} alt="Postmark keepsake" className="mx-auto max-h-80 w-auto rounded-lg shadow-lg" />
          <a href={url} download={`north-pole-postmarks${name ? `-${name.toLowerCase().replace(/[^a-z]+/g, '-')}` : ''}.png`} className="press mt-3 inline-flex min-h-[48px] items-center rounded-full bg-primary px-6 font-bold text-white">
            Download to print or keep
          </a>
        </div>
      )}
    </section>
  );
}

function hint(id: string): string {
  switch (id) {
    case 'letter': return 'Send Santa a letter';
    case 'stars': return 'Find the sparkles hidden in the workshop picture at the top';
    case 'stable': return 'Feed every reindeer in the stable';
    case 'wave': return 'Wave at Santa on the globe';
    case 'practice': return 'Watch a whole practice flight';
    case 'advent': return 'Open a calendar door';
    case 'cam': return 'Catch Santa on the North Pole Cam';
    default: return '';
  }
}

/** The celebration when a new postmark lands: the stamp thumps down, then fades. */
export function PostmarkToast() {
  const [shown, setShown] = useState<PostmarkDef | null>(null);
  useEffect(() => {
    let t = 0;
    const on = (e: Event) => {
      const def = POSTMARKS.find((p) => p.id === (e as CustomEvent<string>).detail);
      if (!def) return;
      setShown(def);
      play('stamp');
      window.clearTimeout(t);
      t = window.setTimeout(() => setShown(null), 4200);
    };
    window.addEventListener(POSTMARK_NEW, on);
    return () => { window.removeEventListener(POSTMARK_NEW, on); window.clearTimeout(t); };
  }, []);
  const today = new Date();
  const day = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[68px] z-50 flex justify-center px-4">
      <AnimatePresence>
        {shown && (
          <motion.div
            key={shown.id}
            className="flex items-center gap-3 rounded-3xl border-2 border-amber-300/70 bg-[#1a1030]/95 py-2 pl-2 pr-5 text-left shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur"
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          >
            <motion.span className="rounded-full bg-[#fdf3dc] p-1" initial={{ scale: 2.2, rotate: -25 }} animate={{ scale: 1, rotate: -6 }} transition={{ delay: 0.15, type: 'spring', stiffness: 400, damping: 14 }}>
              <Stamp def={shown} day={day} size={64} />
            </motion.span>
            <span>
              <span className="block text-xs font-bold uppercase tracking-wider text-amber-200">New postmark!</span>
              <span className="block font-display text-lg font-bold text-white">{shown.title}</span>
              <span className="block text-sm text-slate-300">{shown.did}</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
