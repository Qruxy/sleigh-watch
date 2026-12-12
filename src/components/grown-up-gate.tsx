'use client';

/**
 * Kid mode / grown-up mode. Kid mode (the default) hides everything that is
 * for parents: elf set-up ideas, settings, privacy notes and money. Grown-up
 * mode opens after a sum a young child cannot do in their head.
 */
import { goTo } from '@/lib/goto';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { askGrownUp, setMode, useMode } from '@/lib/mode';
import '@/components/santa/lodge.css';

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
    if (then?.startsWith('#')) window.setTimeout(() => goTo(then), 80);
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
            className="lodge-door w-full max-w-sm text-center"
          >
            <p className="lodge-lock" aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24" className="inline h-8 w-8 -translate-y-px" fill="currentColor"><path d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 1 1 6 0v3H9z" /></svg></p>
            <h2 id="gate-title" className="mt-3 font-display text-3xl font-bold text-[#fff3d6] [text-shadow:0_2px_0_rgba(0,0,0,0.45)]">Grown-ups only</h2>
            <p className="mt-2 text-base text-[#f1dfbd]">
              Elf set-up ideas, settings and privacy live here. To open them, answer this:
            </p>
            <div className="lodge-paper mt-5 px-5 pb-4 pt-5">
            <label htmlFor="gate-answer" className="block font-display text-3xl font-bold text-[#3a1d0b]">
              {sum.a} × {sum.b} = ?
            </label>
            <input
              id="gate-answer" ref={input} inputMode="numeric" autoComplete="off" value={value}
              onChange={(e) => { setValue(e.target.value.replace(/[^0-9]/g, '').slice(0, 4)); setWrong(false); }}
              className="lodge-input mx-auto mt-3 block !w-36 text-center font-display !text-2xl font-bold"
            />
            <p aria-live="polite" className="mt-2 min-h-[1.5rem] text-base font-semibold text-[#8c0c20]">{wrong ? 'Not quite. Here is a new one.' : ''}</p>
            </div>
            <div className="mt-5 flex justify-center gap-3">
              <button type="button" onClick={close} className="lodge-btn wood plain">Back</button>
              <button type="submit" className="lodge-btn plain">Open</button>
            </div>
            <p className="mt-4 text-sm text-[#e9d3ad]">Grown-up mode stays on for this device until you press Kid mode.</p>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
