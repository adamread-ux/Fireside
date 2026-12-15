export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="sunset-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e4d2b4" />
          <stop offset="100%" stopColor="#c6a36a" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="2" fill="none" stroke="url(#sunset-mark)" strokeWidth="1.2" />
      <path
        fill="#e4d2b4"
        d="M16.2 5.4c.4 3.1 2.1 5 3.3 6.4 1.4 1.6 3.1 3.3 3.1 6.1 0 3.6-2.8 6.4-6.4 6.4s-6.4-2.8-6.4-6.4c0-1.5.6-2.7 1.5-3.8.7 1.4 1.7 2.2 3 2.2.2-2.5 1.1-5 1.9-4.9z"
      />
    </svg>
  );
}

export function PlayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M6 3.5v11l9-5.5-9-5.5z" fill="currentColor" />
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M5 3h3v12H5V3zm5 0h3v12h-3V3z" fill="currentColor" />
    </svg>
  );
}
