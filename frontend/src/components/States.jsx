export function Spinner({ label = 'Loading', className = '' }) {
  return (
    <span role="status" className={`inline-flex items-center gap-2 text-slate-400 ${className}`}>
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-500 border-t-blue-400" aria-hidden="true" />
      <span className="text-sm">{label}...</span>
    </span>
  );
}

export function LoadingBlock({ label = 'Loading', lines = 3 }) {
  return (
    <div className="space-y-3" aria-busy="true">
      <Spinner label={label} />
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="h-4 animate-pulse rounded bg-navy-700" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function EmptyState({ icon = '🏏', title, children }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
      <span className="text-3xl" aria-hidden="true">{icon}</span>
      <p className="font-semibold text-slate-200">{title}</p>
      {children && <div className="max-w-xs text-sm text-slate-400">{children}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Something went wrong' }) {
  return (
    <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm">
      <p className="font-semibold text-red-300">{title}</p>
      <p className="mt-1 text-red-200/80">{error?.message || String(error || 'Unknown error')}</p>
      {onRetry && <button type="button" className="btn-ghost mt-3" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function InlineError({ children, id }) {
  if (!children) return null;
  return <p id={id} role="alert" className="mt-2 text-sm text-red-300">{children}</p>;
}
