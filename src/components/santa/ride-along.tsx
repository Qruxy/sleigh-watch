'use client';

/**
 * Ride along: a storybook view from Santa's seat behind the team, with the
 * town the sleigh is passing written underneath. Snow drifts past at three
 * depths and the picture glides gently (still under reduced motion). A child
 * can keep a souvenir picture, made on the device with their name and the
 * place. Opened only by a tap; never pops up by itself. It is a painting,
 * and it says so.
 */
import NextImage from 'next/image';
import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { asset } from '@/lib/asset';
import { useDialogFocus } from '@/components/use-dialog';
import { play } from '@/lib/sound';

interface Props {
  name: string;
  /** "Over Lyon, France", "Over the North Pole village" ... */
  where: string;
  reducedMotion: boolean;
  onClose: () => void;
}

async function drawSouvenir(name: string, where: string): Promise<Blob> {
  const img = new Image();
  img.src = asset('/img/ride-along.webp');
  await img.decode();
  const W = 1600, H = 1000;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) throw new Error('This browser cannot draw pictures.');
  g.fillStyle = '#fdf3dc'; g.fillRect(0, 0, W, H);
  const pw = W - 80, ph = Math.round(pw * (img.naturalHeight / img.naturalWidth));
  g.drawImage(img, 40, 40, pw, Math.min(ph, H - 200));
  g.strokeStyle = '#b3122b'; g.lineWidth = 10; g.strokeRect(40, 40, pw, Math.min(ph, H - 200));
  const family = getComputedStyle(document.body).getPropertyValue('--font-display') || 'system-ui';
  g.fillStyle = '#8b1426'; g.textAlign = 'center';
  g.font = `700 54px ${family}, system-ui, sans-serif`;
  g.fillText(name ? `${name} rode along with Santa!` : 'I rode along with Santa!', W / 2, H - 98);
  g.fillStyle = '#5b3a1c'; g.font = `500 32px ${family}, system-ui, sans-serif`;
  g.fillText(`${where} · Christmas 2026 · Sleigh Watch`, W / 2, H - 48);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the picture.'))), 'image/png'));
}

export function RideAlong({ name, where, reducedMotion, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useDialogFocus(box, true);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { play('jingle'); }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const keep = async () => {
    setBusy(true); setNote('');
    try {
      const blob = await drawSouvenir(name, where);
      if (url) URL.revokeObjectURL(url);
      setUrl(URL.createObjectURL(blob));
      play('stamp');
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not make the picture.');
    } finally { setBusy(false); }
  };

  // Escape closes the ride wherever focus has gone (the souvenir button swaps for a link).
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  return (
    <motion.div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label="Ride along in Santa's sleigh"
      className="fixed inset-0 z-[60] flex flex-col bg-[#02040b]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.6 }}
    >
      <div className="ride-view relative min-h-0 flex-1 overflow-hidden">
        <motion.div
          className="absolute inset-[-4%]"
          animate={reducedMotion ? {} : { x: ['-1.2%', '1.2%', '-1.2%'], y: ['0.6%', '-0.8%', '0.6%'], rotate: [-0.6, 0.6, -0.6] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        >
          <NextImage src={asset('/img/ride-along.webp')} alt="The view from Santa's seat: the reindeer team in harness flying over a snowy valley full of twinkling town lights, under the aurora" fill sizes="100vw" className="object-cover object-[50%_60%]" priority />
        </motion.div>
        {!reducedMotion && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="ws-snow ws-snow-far" />
            <div className="ws-snow ws-snow-mid" />
            <div className="ws-snow ws-snow-near ride-snow-near" />
          </div>
        )}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent p-4 sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200">Riding along with Santa</p>
            <p className="font-display text-2xl font-bold text-white sm:text-3xl">{where}</p>
            <p className="mt-0.5 text-xs text-slate-300">A storybook painting of the view, not a camera.</p>
          </div>
          <button type="button" autoFocus onClick={onClose} className="sky-pill sky-pill-ink sky-pill-small shrink-0">
            <img src={asset('/img/v7/enamel-globe.webp')} alt="" width={34} height={35} />
            Back to the globe
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 bg-[#060B16] px-4 py-4">
        <button type="button" onClick={keep} disabled={busy} className="sky-pill sky-pill-gold disabled:opacity-60">
          <img src={asset('/img/v7/enamel-star.webp')} alt="" width={34} height={34} />
          {busy ? 'Making your souvenir…' : 'Keep a ride souvenir'}
        </button>
        {url && (
          <>
            {/* The picture just made, so a child sees what they kept. */}
            <img src={url} alt={`Your souvenir: ${name ? `${name} rode along with Santa` : 'I rode along with Santa'}`} className="ride-preview" />
            <a href={url} download={`sleigh-ride${name ? `-${name.toLowerCase().replace(/[^a-z]+/g, '-')}` : ''}.png`} className="sky-pill sky-pill-red">
              Download souvenir
            </a>
          </>
        )}
        {note && <p role="status" className="w-full text-center text-amber-200">{note}</p>}
      </div>
    </motion.div>
  );
}
