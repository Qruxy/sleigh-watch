'use client';

/**
 * "Read it to me": the browser's own speech voice reads text aloud, so children
 * who cannot read yet get the letters, doors and radio too. Runs on the device;
 * nothing is sent anywhere. Hidden where the browser has no speech.
 */
import { useEffect, useRef, useState } from 'react';

/** The utterance speaking right now, page-wide, so one button never stops another's voice by mistake. */
let current: SpeechSynthesisUtterance | null = null;

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  return voices.find((v) => /natural|enhanced|premium/i.test(v.name))
    ?? voices.find((v) => /google|samantha|daniel|serena|karen|moira/i.test(v.name))
    ?? voices.find((v) => v.lang === navigator.language)
    ?? voices[0];
}

export function ReadAloud({ text, label = 'Read it to me', className = '' }: { text: string; label?: string; className?: string }) {
  const [able, setAble] = useState(false);
  const [talking, setTalking] = useState(false);

  const mine = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    setAble('speechSynthesis' in window);
    // Leaving the page section stops only our own voice.
    return () => { if (mine.current && current === mine.current) { window.speechSynthesis.cancel(); current = null; } };
  }, []);

  if (!able) return null;

  const toggle = () => {
    const s = window.speechSynthesis;
    if (talking && current === mine.current) { s.cancel(); current = null; setTalking(false); return; }
    s.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[“”"]/g, ''));
    u.rate = 0.9;
    u.pitch = 1.05;
    const v = pickVoice();
    if (v) u.voice = v;
    u.onend = () => { if (current === u) current = null; setTalking(false); };
    u.onerror = () => { if (current === u) current = null; setTalking(false); };
    mine.current = u;
    current = u;
    setTalking(true);
    s.speak(u);
  };

  return (
    <button type="button" onClick={toggle} aria-pressed={talking} className={`press inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-bold ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <path d="M4 10v4h4l5 4V6L8 10H4z" fill="currentColor" stroke="none" />
        {talking ? <path d="M17 9l4 6M21 9l-4 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
      </svg>
      {talking ? 'Stop' : label}
    </button>
  );
}
