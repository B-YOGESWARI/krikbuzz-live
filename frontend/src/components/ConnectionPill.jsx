const STYLES = {
  live: ['bg-pitch-500/15 text-pitch-400 border-pitch-500/40', 'Connected'],
  connecting: ['bg-blue-500/15 text-blue-300 border-blue-500/40', 'Connecting'],
  reconnecting: ['bg-amber-500/15 text-amber-300 border-amber-500/40', 'Reconnecting - catching up'],
  offline: ['bg-slate-500/15 text-slate-300 border-slate-500/40', 'Offline'],
  error: ['bg-red-500/15 text-red-300 border-red-500/40', 'Connection error'],
};

export default function ConnectionPill({ status }) {
  const [cls, label] = STYLES[status] || STYLES.connecting;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cls}`} role="status" aria-live="polite">
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}
