function Tick() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="7" fill="#e4d2b4" />
      <path d="M4.5 8.2 6.7 10.4 11.5 5.6" fill="none" stroke="#16130f" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span className={compact ? "badge compact" : "badge"}>
      <Tick />
      {compact ? <span className="sr">Video verified</span> : "Video verified"}
    </span>
  );
}

export function IdBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span className={compact ? "badge id compact" : "badge id"}>
      <Tick />
      {compact ? <span className="sr">ID preview, not a real check</span> : "ID preview"}
    </span>
  );
}
