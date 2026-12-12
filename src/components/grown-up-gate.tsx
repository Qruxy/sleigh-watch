'use client';

/**
 * Kid mode / grown-up mode. Kid mode (the default) hides everything that is
 * for parents: elf set-up ideas, settings, privacy notes and money. Grown-up
 * mode opens after a sum a young child cannot do in their head.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { askGrownUp, setMode, useMode } from '@/lib/mode';

/** Shows its children only in grown-up mode. */
export function GrownOnly({ children }: { children: ReactNode }) {
  return useMode() === 'grown' ? <>{children}</> : null;
}

/** Shows its children only in kid mode. */
export function KidOnly({ children }: { children: ReactNode }) {
  return useMode() === 'kid' ? <>{children}</> : null;
}

/**
 * A link for grown-ups (a payment page, say). In kid mode it asks for the
 * grown-up check first instead of leaving the page.
 */
export function GrownUpLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  const mode = useMode();
  if (mode === 'grown') return <a href={href} className={className}>{children}</a>;
  return (
    <button type="button" onClick={() => askGrownUp(href)} className={className}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-4 w-4 -translate-y-px" fill="currentColor"><path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 1 1 6 0v3H9z" /></svg> Ask a grown-up
    </button>
  );
}

/** The header switch. */
export function ModeSwitch() {
  const mode = useMode();
  return mode === 'grown' ? (
    <button type="button" onClick={() => setMode('kid')} className="whitespace-nowrap rounded-full border border-amber-300/50 bg-amber-300/10 px-3 py-1.5 text-sm font-bold text-amber-200 hover:bg-amber-300/20">
      <span aria-hidden="true">★</span> Kid mode
    </button>
  ) : (
    <button type="button" onClick={() => askGrownUp()} aria-label="Grown-ups" className="whitespace-nowrap rounded-full border border-white/15 px-3 py-1.5 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white">
      <svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-4 w-4 -translate-y-px" fill="currentColor"><path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 1 1 6 0v3H9z" /></svg><span className="hidden sm:inline"> Grown-ups</span>
    </button>
  );
}

function newSum() {
  const a = 12 + Math.floor(Math.random() * 8); // 12..19
  const b = 3 + Math.floor(Math.random() * 6); // 3..8
  return { a, b, answer: a * b };
}

/** The check itself; mounted once in the layout and opened by askGrownUp(). */
export function GrownUpGate() {
  const [open, setOpen] = useState(false);
  const [then, setThen] = useState<string | null>(null);
  const [sum, setSum] = useState(newSum);
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    const on = (e: Event) => {
      opener.current = document.activeElement;
      setThen((e as CustomEvent<string | null>).detail);
      setSum(newSum()); setValue(''); setWrong(false); setOpen(true);
    };
    window.addEventListener('sleighwatch-gate', on);
    return () => window.removeEventListener('sleighwatch-gate', on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => input.current?.focus(), 50);
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    return () => { window.clearTimeout(t); document.removeEventListener('keydown', esc); };
  }, [open]);

  const close = () => { setOpen(false); (opener.current as HTMLElement | null)?.focus?.(); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(value.trim()) !== sum.answer) { setWrong(true); setSum(newSum()); setValue(''); return; }
    setMode('grown');
    setOpen(false);
    if (then?.startsWith('#')) window.setTimeout(() => document.querySelector(then)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    else if (then) window.location.href = then;
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#02050c]/80 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
        >
          <motion.form
            role="dialog" aria-modal="true" aria-labelledby="gate-title" onSubmit={submit}
            initial={{ y: 16, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 10, opacity: 0 }}
            className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#0b1430] p-7 text-center shadow-2xl"
          >
            <p className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-300/15 text-amber-200" aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-7 w-7 -translate-y-px" fill="currentColor"><path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 1 1 6 0v3H9z" /></svg></p>
            <h2 id="gate-title" className="mt-2 font-display text-2xl font-bold text-white">Grown-ups only</h2>
            <p className="mt-2 text-sm text-slate-300">
              Elf set-up ideas, settings and privacy live here. To open them, answer this:
            </p>
            <label htmlFor="gate-answer" className="mt-5 block font-display text-3xl font-bold text-amber-200">
              {sum.a} × {sum.b} = ?
            </label>
            <input
              id="gate-answer" ref={input} inputMode="numeric" autoComplete="off" value={value}
              onChange={(e) => { setValue(e.target.value.replace(/[^0-9]/g, '').slice(0, 4)); setWrong(false); }}
              className="mx-auto mt-3 block w-32 rounded-2xl border-2 border-white/20 bg-[#060B16] px-4 py-3 text-center font-display text-2xl font-bold text-white focus:border-amber-300 focus:outline-none"
            />
            <p aria-live="polite" className="mt-2 min-h-[1.25rem] text-sm text-rose-300">{wrong ? 'Not quite. Here is a new one.' : ''}</p>
            <div className="mt-3 flex justify-center gap-3">
              <button type="button" onClick={close} className="press min-h-[48px] rounded-full border border-white/20 px-5 font-semibold text-slate-200">Back</button>
              <button type="submit" className="press min-h-[48px] rounded-full bg-amber-300 px-6 font-bold text-[#1b1300] hover:bg-amber-200">Open</button>
            </div>
            <p className="mt-4 text-xs text-slate-400">Grown-up mode stays on for this device until you press Kid mode.</p>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
