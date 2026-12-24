export default function LiveBadge({ live = true }) {
  if (!live) return <span className="rounded-md bg-slate-700 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">Paused</span>;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-red-600/90 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
      </span>
      Live
    </span>
  );
}
