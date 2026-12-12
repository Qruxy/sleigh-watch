'use client';

/**
 * Write to Santa. Three scenes:
 *   write   - the child's letter on holly paper (name, kind deed, up to 3 wishes, a note)
 *   sending - fold into an envelope, drop in the North Pole mailbox, Rudolph flies it
 *             north, the elves sort it, Santa reads it (about 10 s, skippable)
 *   reply   - Santa's answer appears line by line on his own paper, with a reindeer P.S.
 * The letter is saved in this browser only; the reply is composed on the device.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ReadAloud, useSpeakingLine } from '@/components/read-aloud';
import { letterScript, replyScript } from '@/lib/letters/voice-script';
import NextImage from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import { asset } from '@/lib/asset';
import { composeReply, type Letter, type Reply } from '@/lib/letters/compose';
import { distanceKm, POLE } from '@/lib/santa/route';
import { fmtInt } from '@/components/santa/format';
import { drawReply } from './reply-image';
import { award } from '@/lib/postmarks';

const KEY = 'sleighwatch-letter-v1';
type Scene = 'write' | 'sending' | 'reply';

interface Props {
  name: string;
  town: string;
  lat: number;
  lon: number;
  reducedMotion: boolean;
  onName: (name: string) => void;
}

const EMPTY: Letter = { name: '', town: '', deed: '', wishes: ['', '', ''], note: '' };

/** Sending beats in ms from the moment the child presses Send. */
const BEATS = { fold: 0, mailbox: 1300, flight: 2900, sort: 6300, read: 7900, reply: 10600 };

export function SantaMailroom({ name, town, lat, lon, reducedMotion, onName }: Props) {
  const [scene, setScene] = useState<Scene>('write');
  const [letter, setLetter] = useState<Letter>(EMPTY);
  const [t, setT] = useState(0);
  const [error, setError] = useState('');
  const timers = useRef<number[]>([]);
  const top = useRef<HTMLDivElement>(null);

  // Load a letter already sent from this device, so the reply can be read again.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Letter | null;
      if (saved && Array.isArray(saved.wishes)) {
        setLetter({ ...EMPTY, ...saved, wishes: [...saved.wishes, '', '', ''].slice(0, 3) });
        setScene('reply');
        setT(BEATS.reply + 60_000);
      }
    } catch {
      // Unreadable storage: start with a blank letter.
    }
  }, []);

  // Keep the name in step with the Sleigh Spotter card until the child edits it here.
  useEffect(() => {
    setLetter((l) => (l.name ? l : { ...l, name }));
  }, [name]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const reply: Reply | null = useMemo(
    () => (scene === 'write' ? null : composeReply({ ...letter, town: letter.town || town })),
    [scene, letter, town],
  );
  const km = Math.round(distanceKm({ lat, lon }, POLE));
  // Families in the US (and the UK) think in miles.
  const [miles, setMiles] = useState(false);
  useEffect(() => { setMiles(/-(US|GB|LR|MM)\b/i.test(navigator.language || '')); }, []);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const wishes = letter.wishes.map((w) => w.trim()).filter(Boolean);
    if (!letter.name.trim()) return setError('Write your name so Santa knows who the letter is from.');
    if (!wishes.length && !letter.note.trim() && !letter.deed.trim()) return setError('Tell Santa something: a wish, a kind thing you did, or a question.');
    setError('');
    const final = { ...letter, town: letter.town || town };
    try {
      localStorage.setItem(KEY, JSON.stringify(final));
    } catch {
      // Private mode: the reply still shows now, it just will not be there next visit.
    }
    window.dispatchEvent(new Event('sleighwatch-letter'));
    window.setTimeout(() => award('letter'), BEATS.reply * (reducedMotion ? 0.35 : 1) + 1200);
    onName(final.name);
    setLetter(final);
    setScene('sending');
    setT(0);
    top.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    const speed = reducedMotion ? 0.35 : 1;
    timers.current.forEach(clearTimeout);
    timers.current = Object.values(BEATS).map((ms) =>
      window.setTimeout(() => {
        setT(ms);
        if (ms === BEATS.reply) setScene('reply');
      }, ms * speed),
    );
  };

  const skip = () => {
    timers.current.forEach(clearTimeout);
    setT(BEATS.reply);
    setScene('reply');
  };

  const again = () => {
    try { localStorage.removeItem(KEY); } catch { /* blocked storage: nothing saved to remove */ }
    setLetter({ ...EMPTY, name: letter.name });
    setScene('write');
    setT(0);
  };

  return (
    <section id="write" ref={top} data-scene={scene} aria-labelledby="mail-title" className="scroll-mt-20">
      <div className="mx-auto mb-5 flex max-w-3xl items-center gap-4">
        <NextImage src={asset('/img/icon-letter.webp')} alt="" width={72} height={72} className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" />
        <div>
          <p className="font-display text-sm font-semibold uppercase tracking-wider text-gold">North Pole Post Office</p>
          <h2 id="mail-title" className="font-display text-3xl font-bold text-white sm:text-4xl">Write a letter to Santa</h2>
          <p className="mt-1 text-base text-slate-300">He reads every one, and he writes back right away.</p>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {scene === 'write' && (
          <motion.form
            key="write"
            onSubmit={send}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, rotateX: 40, transition: { duration: 0.22 } }}
            transition={{ duration: 0.45 }}
            className="relative isolate mx-auto max-w-3xl overflow-hidden rounded-[28px] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]"
          >
            <NextImage src={asset('/img/letter-paper.webp')} alt="" fill sizes="(min-width: 768px) 768px, 100vw" className="-z-10 object-cover" />
            <div className="px-[11%] py-[12%] font-hand text-[#3b2412] sm:px-[13%] sm:py-[10%]">
              <p className="text-3xl sm:text-4xl">Dear Santa,</p>

              <label className="mt-6 block text-xl sm:text-2xl">
                My name is
                <input
                  value={letter.name}
                  onChange={(e) => setLetter({ ...letter, name: e.target.value.replace(/[{}<>]/g, '').slice(0, 20) })}
                  className="letter-line ml-2 w-44 sm:w-56"
                  autoComplete="off"
                  aria-label="My name is"
                  placeholder="your name"
                />
              </label>

              <label className="mt-5 block text-xl sm:text-2xl">
                This year I was kind when I
                <textarea
                  value={letter.deed}
                  rows={1}
                  onChange={(e) => {
                    setLetter({ ...letter, deed: e.target.value.replace(/\n/g, ' ').slice(0, 80) });
                    // Grow to fit, so a long kind deed wraps instead of sliding out of sight.
                    e.target.style.height = 'auto';
                    e.target.style.height = `${e.target.scrollHeight}px`;
                  }}
                  className="letter-line mt-1 w-full resize-none overflow-hidden leading-relaxed"
                  placeholder="helped my little brother tidy up"
                  aria-label="A kind thing you did"
                />
              </label>

              <fieldset className="mt-5">
                <legend className="text-xl sm:text-2xl">For Christmas I would love</legend>
                <div className="mt-1 space-y-2">
                  {letter.wishes.map((w, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span aria-hidden="true" className="text-2xl text-[#b8202f]">✶</span>
                      <input
                        value={w}
                        onChange={(e) => {
                          const wishes = [...letter.wishes];
                          wishes[i] = e.target.value.slice(0, 60);
                          setLetter({ ...letter, wishes });
                        }}
                        className="letter-line w-full"
                        placeholder={['a red bike', 'a book about space', 'snow!'][i]}
                        aria-label={`Wish ${i + 1}`}
                      />
                    </div>
                  ))}
                </div>
              </fieldset>

              <label className="mt-5 block text-xl sm:text-2xl">
                I also want to tell you (or ask you)
                <textarea
                  value={letter.note}
                  onChange={(e) => setLetter({ ...letter, note: e.target.value.slice(0, 400) })}
                  rows={3}
                  className="letter-line mt-1 w-full resize-none leading-relaxed"
                  placeholder="How does Rudolph's nose glow?"
                  aria-label="Something to tell or ask Santa"
                />
              </label>

              <p className="mt-5 text-2xl sm:text-3xl">Love, {letter.name.trim() || '…'}</p>

              {error && <p role="alert" className="mt-4 rounded-xl bg-[#b8202f]/10 px-3 py-2 font-sans text-base font-semibold text-[#8b1426]">{error}</p>}

              <div className="mt-6 flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
                <p className="font-sans text-sm text-[#6b4a2a]">Grown-ups can help with spelling. Santa reads every kind of spelling!</p>
                <button
                  type="submit"
                  className="press inline-flex min-h-[60px] shrink-0 items-center gap-2 rounded-full bg-[#D7263D] px-8 font-display text-xl font-bold text-white shadow-[0_12px_30px_-10px_rgba(215,38,61,0.9)] hover:bg-[#c01f34] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8b1426]"
                >
                  Send to Santa <span aria-hidden="true">✉</span>
                </button>
              </div>
            </div>
          </motion.form>
        )}

        {scene === 'sending' && (
          <motion.div
            key="sending"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative mx-auto h-[460px] max-w-4xl overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(ellipse_at_top,#18306a_0%,#0a1430_55%,#060B16_100%)] sm:h-[520px]"
            role="status"
            aria-live="polite"
            tabIndex={-1}
            ref={(el) => el?.focus({ preventScroll: true })}
          >
            <Snow reducedMotion={reducedMotion} />
            <SendingScene t={t} km={km} miles={miles} town={letter.town || town || 'Your house'} name={letter.name} reducedMotion={reducedMotion} />
            <button type="button" onClick={skip} className="absolute bottom-4 right-4 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-white/20">
              Skip to Santa&apos;s reply
            </button>
          </motion.div>
        )}

        {scene === 'reply' && reply && (
          <ReplyLetter key="reply" reply={reply} letter={letter} name={letter.name} reducedMotion={reducedMotion} onAgain={again} />
        )}
      </AnimatePresence>
    </section>
  );
}

function Caption({ children }: { children: React.ReactNode }) {
  return (
    <motion.p
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="absolute inset-x-0 top-6 px-6 text-center font-display text-2xl font-bold text-white drop-shadow sm:top-8 sm:text-3xl"
    >
      {children}
    </motion.p>
  );
}

function SendingScene({ t, km, miles, town, name, reducedMotion }: { t: number; km: number; miles: boolean; town: string; name: string; reducedMotion: boolean }) {
  const ease = [0.22, 1, 0.36, 1] as const;
  return (
    <AnimatePresence initial={false}>
      {t < BEATS.flight && (
        <motion.div key="post" className="absolute inset-0" exit={{ opacity: 0 }}>
          <Caption key={t < BEATS.mailbox ? 'c1' : 'c2'}>{t < BEATS.mailbox ? 'Folding your letter…' : 'Into the North Pole mailbox!'}</Caption>
          {/* Mailbox on the right; it jumps when the letter goes in. */}
          <motion.div
            className="absolute bottom-6 right-[8%] w-[38%] max-w-[260px]"
            initial={{ y: 40, opacity: 0 }}
            animate={t >= BEATS.mailbox ? { y: [0, -14, 0, -6, 0], opacity: 1 } : { y: 0, opacity: 1 }}
            transition={{ duration: t >= BEATS.mailbox ? 0.6 : 0.5, delay: t >= BEATS.mailbox ? 1.0 : 0 }}
          >
            <NextImage src={asset('/img/mailbox.webp')} alt="" width={512} height={512} className="h-auto w-full" />
          </motion.div>
          {/* Letter folds into an envelope, then arcs into the slot. */}
          <motion.div
            className="absolute left-[12%] top-[34%] w-[34%] max-w-[240px]"
            initial={{ scale: 1.25, rotate: -4 }}
            animate={
              t >= BEATS.mailbox
                ? { x: reducedMotion ? 0 : ['0%', '70%', '118%'], y: reducedMotion ? 0 : ['0%', '-60%', '28%'], scale: [1, 0.85, 0.35], rotate: [0, 12, 24], opacity: [1, 1, 0] }
                : { scale: 1, rotate: 0 }
            }
            transition={{ duration: t >= BEATS.mailbox ? 1.1 : 0.9, ease }}
          >
            <NextImage src={asset('/img/envelope.webp')} alt="" width={512} height={384} className="h-auto w-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)]" />
          </motion.div>
        </motion.div>
      )}

      {t >= BEATS.flight && t < BEATS.sort && (
        <motion.div key="flight" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <Caption>Rudolph is flying it to the North Pole!</Caption>
          <div className="absolute inset-x-[8%] top-[46%] flex items-center justify-between font-display text-sm font-bold text-sky-100 sm:text-base">
            <span>{town}</span>
            <span>North Pole</span>
          </div>
          <div className="absolute inset-x-[8%] top-[54%] h-1 rounded-full bg-white/15">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-[#ff5a5a] to-gold" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: 3.2, ease: 'linear' }} />
          </div>
          <motion.div
            className="absolute top-[22%] w-[46%] max-w-[380px]"
            initial={{ left: '-30%' }}
            animate={{ left: '78%', y: reducedMotion ? 0 : [0, -18, 0, -10, 0] }}
            transition={{ left: { duration: 3.3, ease: 'easeInOut' }, y: { duration: 3.3, ease: 'easeInOut' } }}
          >
            <NextImage src={asset('/img/sleigh-flying.webp')} alt="" width={1024} height={683} className="h-auto w-full drop-shadow-[0_0_20px_rgba(255,90,90,0.45)]" />
          </motion.div>
          <p className="absolute inset-x-0 bottom-16 text-center font-display text-xl font-bold text-gold sm:text-2xl">
            {miles ? `${fmtInt(km * 0.621371)} miles` : `${fmtInt(km)} km`} to go… whoosh!
          </p>
        </motion.div>
      )}

      {t >= BEATS.sort && t < BEATS.read && (
        <motion.div key="sort" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <Caption>It landed! The elves are sorting the mail…</Caption>
          <motion.div
            className="absolute bottom-6 w-[40%] max-w-[300px]"
            initial={{ left: '-45%' }}
            animate={{ left: '105%' }}
            transition={{ duration: 1.7, ease: 'linear' }}
          >
            <NextImage src={asset('/img/elf-postman.webp')} alt="" width={512} height={512} className="h-auto w-full" />
          </motion.div>
        </motion.div>
      )}

      {t >= BEATS.read && (
        <motion.div key="read" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <Caption>Santa is reading {name ? `${name}'s` : 'your'} letter</Caption>
          <motion.div
            className="absolute bottom-0 left-1/2 w-[62%] max-w-[380px] -translate-x-1/2"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, ease }}
          >
            <motion.div animate={reducedMotion ? {} : { rotate: [0, -1.5, 1.5, 0] }} transition={{ duration: 2.2, repeat: Infinity }}>
              <NextImage src={asset('/img/santa-reading.webp')} alt="" width={512} height={512} className="h-auto w-full" />
            </motion.div>
          </motion.div>
          <Thought delay={0.8} side="left">Ho ho ho!</Thought>
          <Thought delay={1.7} side="right">What a lovely letter…</Thought>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Thought({ children, delay, side }: { children: React.ReactNode; delay: number; side: 'left' | 'right' }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, type: 'spring', stiffness: 260, damping: 16 }}
      className={`absolute top-[28%] rounded-full bg-[#fff8e1] px-4 py-2 font-display text-lg font-bold text-[#8b1426] shadow-lg sm:text-xl ${side === 'left' ? 'left-[8%]' : 'right-[8%]'}`}
    >
      {children}
    </motion.span>
  );
}

/** Light falling snow for the sending scene (CSS only, off for reduced motion). */
function Snow({ reducedMotion }: { reducedMotion: boolean }) {
  const flakes = useMemo(
    () => Array.from({ length: 28 }, (_, i) => ({ left: (i * 37) % 100, delay: (i * 0.53) % 6, size: 3 + ((i * 7) % 5), dur: 6 + ((i * 11) % 6) })),
    [],
  );
  if (reducedMotion) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDelay: `${f.delay}s`, animationDuration: `${f.dur}s` }}
        />
      ))}
    </div>
  );
}

function ReplyLetter({ reply, letter, name, reducedMotion, onAgain }: { reply: Reply; letter: Letter; name: string; reducedMotion: boolean; onAgain: () => void }) {
  const paper = useRef<HTMLDivElement>(null);
  const reading = useSpeakingLine('santa-reply');
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  const save = async () => {
    setBusy(true);
    setNote('');
    try {
      const family = paper.current ? getComputedStyle(paper.current).fontFamily : 'cursive';
      const blob = await drawReply(reply, family);
      setUrl(URL.createObjectURL(blob));
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Could not make the picture. Try again?');
    } finally {
      setBusy(false);
    }
  };

  const step = reducedMotion ? 0 : 0.85;
  const lines = [...reply.parts.map((p) => p.text)];
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, rotateX: -25 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto max-w-3xl"
    >
      {/* Phones get a drawn paper card: the painted paper stretched to a tall
          phone column would put its wax seal over the P.S. */}
      <div ref={paper} className="relative isolate overflow-hidden rounded-[28px] border-[6px] border-[#b8202f] bg-[#fdf0cf] font-hand text-[#2b1a0c] shadow-[inset_0_0_0_3px_#e2b54a,0_30px_80px_-30px_rgba(0,0,0,0.9)] sm:border-0 sm:bg-transparent sm:shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
        <NextImage src={asset('/img/reply-paper.webp')} alt="" fill sizes="768px" className="-z-10 hidden object-cover sm:block" />
        {/* Santa sealed it for this child: a wax seal with their initial. */}
        {(letter.name || name).trim() && (
          <motion.span
            aria-label={`Sealed for ${(letter.name || name).trim()}`}
            role="img"
            initial={{ scale: 1.8, rotate: -30, opacity: 0 }}
            animate={{ scale: 1, rotate: -12, opacity: 1 }}
            transition={{ delay: 0.3, type: 'spring', stiffness: 380, damping: 14 }}
            className="wax-seal absolute right-4 top-4 z-10 grid h-16 w-16 place-items-center rounded-full font-display text-3xl font-bold text-[#ffd9d9] sm:right-[9%] sm:top-[7%] sm:h-20 sm:w-20 sm:text-4xl"
          >
            {Array.from((letter.name || name).trim())[0]?.toUpperCase()}
          </motion.span>
        )}
        <div className="px-6 pb-8 pt-7 sm:px-[13%] sm:pb-[18%] sm:pt-[13%]">
          <h3 tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })} className={`font-display text-sm font-bold uppercase tracking-[0.2em] text-[#8b1426] outline-none ${(letter.name || name).trim() ? 'pr-16 sm:pr-24' : ''}`}>
            From the desk of Santa Claus · North Pole
          </h3>
          <div className="mt-3 flex flex-wrap gap-2 font-sans">
            <ReadAloud id="santa-reply" lines={replyScript(reply)} label="Santa reads his reply" className="bg-[#8b1426] text-white hover:bg-[#a3192e]" />
            <ReadAloud id="santa-reads-letter" lines={letterScript(letter)} label="Santa reads your letter" className="bg-[#8b1426]/10 text-[#8b1426] hover:bg-[#8b1426]/20" />
          </div>
          <div className="mt-4 space-y-3 text-xl leading-snug sm:text-2xl">
            {lines.map((text, i) => (
              <motion.p key={i} initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.5 + i * step, duration: 0.6 }} className={`-mx-2 rounded-lg px-2 transition-colors duration-300 ${reading === i ? 'bg-amber-200/60' : ''}`}>
                {text}
              </motion.p>
            ))}
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 + lines.length * step }} className="pt-2 text-3xl text-[#8b1426] sm:text-4xl">
              Love, Santa
            </motion.p>
            <motion.div
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1 + lines.length * step }}
              className="flex items-center gap-3 pt-3"
            >
              <NextImage src={asset(`/img/reindeer-${reply.ps.who.toLowerCase()}.webp`)} alt="" width={96} height={96} className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20" />
              <p className="text-lg sm:text-xl">{reply.ps.text}</p>
            </motion.div>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <a href="#cam" className="press inline-flex min-h-[56px] items-center gap-2 rounded-full bg-gold px-7 font-display text-lg font-bold text-[#1b1300] shadow-[0_0_28px_-6px_rgba(251,191,36,0.8)] hover:bg-amber-200">
          <span aria-hidden="true" className="cam-rec h-2.5 w-2.5 rounded-full bg-red-600" /> Catch Santa reading it
        </a>
        <button type="button" onClick={save} disabled={busy} className="press min-h-[52px] rounded-full border border-white/25 px-6 font-display text-base font-bold text-white hover:bg-white/10 disabled:opacity-60">
          {busy ? 'Making the picture…' : 'Keep Santa’s letter'}
        </button>
        <button type="button" onClick={onAgain} className="min-h-[52px] px-3 font-display text-base font-bold text-slate-300 underline decoration-white/30 underline-offset-4 hover:text-white">
          Write another letter
        </button>
      </div>
      {note && <p role="status" className="mt-3 text-center text-amber-200">{note}</p>}
      {url && (
        <div className="mt-5 rounded-2xl border border-white/10 bg-card p-4 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob URL from the canvas */}
          <img src={url} alt={`Santa's letter to ${name || 'you'}`} className="mx-auto max-h-96 w-auto rounded-lg shadow-lg" />
          <a href={url} download={`letter-from-santa-${(name || 'you').toLowerCase().replace(/[^a-z]+/g, '-')}.png`} className="press mt-3 inline-flex min-h-[48px] items-center rounded-full bg-primary px-6 font-bold text-white">
            Download to print or keep
          </a>
        </div>
      )}
    </motion.div>
  );
}
