'use client';

/**
 * "Read it to me": Santa, an elf or a reindeer reads text aloud in their own
 * voice (the device's speech; nothing is sent anywhere), so children who
 * cannot read yet get the letters, doors and radio too. Hidden where the
 * browser has no speech.
 */
import { useEffect, useId, useState } from 'react';
import { canSpeak, onSpeech, speak, speakingId, stopSpeaking, type Line, type Role } from '@/lib/voice';

/** Which line of a script is being read right now (-1 when silent). */
export function useSpeakingLine(id: string): number {
  const [line, setLine] = useState(-1);
  useEffect(() => onSpeech((s) => setLine(s.id === id ? s.line : -1)), [id]);
  return line;
}

interface Props {
  /** A whole script, or one text read by `who`. */
  lines?: Line[];
  text?: string;
  who?: Role;
  /** Give a stable id to highlight lines with useSpeakingLine. */
  id?: string;
  label?: string;
  className?: string;
}

export function ReadAloud({ lines, text = '', who = 'narrator', id, label = 'Read it to me', className = '' }: Props) {
  const auto = useId();
  const key = id ?? auto;
  const [able, setAble] = useState(false);
  const [talking, setTalking] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => setUnavailable(false), [key, text]);
  useEffect(() => {
    setAble(canSpeak());
    const off = onSpeech((s) => setTalking(s.id === key));
    return () => { off(); };
  }, [key]);
  // Leaving the page stops our own voice only (checked at unmount, not on every change).
  useEffect(() => () => { if (speakingId() === key) stopSpeaking(); }, [key]);

  if (!able) return null;

  const toggle = () => {
    if (talking) { stopSpeaking(); return; }
    setUnavailable(false);
    void speak(key, lines ?? [{ who, text }]).then((status) => {
      if (status === 'unavailable') setUnavailable(true);
    });
  };

  return (
    <button type="button" onClick={toggle} aria-pressed={talking} aria-live="polite"
      title={unavailable ? 'Try again with an English voice installed on this device.' : undefined}
      className={`press inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-bold ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <path d="M4 10v4h4l5 4V6L8 10H4z" fill="currentColor" stroke="none" />
        {talking ? <path d="M17 9l4 6M21 9l-4 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
      </svg>
      {talking ? 'Stop' : unavailable ? 'No local voice' : label}
    </button>
  );
}
