/** Small drawn icons, so nothing depends on the device's emoji font. */
export function BellIcon({ off = false, className = 'h-5 w-5' }: { off?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" fill={off ? 'none' : 'currentColor'} fillOpacity={off ? 0 : 0.25} />
      <path d="M10 20a2 2 0 0 0 4 0" />
      <path d="M12 3v2" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

export function SparkleIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" opacity="0.8" />
    </svg>
  );
}

/** An open mitten waving hello. */
export function WaveIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M9 27c-3-3-4-7-3-11l2-6c.4-1.3 2.4-1 2.2.4L9.6 15 13 6c.5-1.4 2.6-.9 2.3.6L13.4 14l4-9.6c.6-1.4 2.6-.8 2.3.7l-2.4 9.4 3.8-7.3c.7-1.3 2.6-.5 2.2.9l-3.6 10.4 2.6-2.4c1.4-1.3 3.3.5 2.1 2L19.5 27c-2.6 2.8-7.6 3-10.5 0z" fill="#d7263d" stroke="#7a0f20" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M8.5 25.5c3 2.6 8 2.4 10.6-.3" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
