export default function InningsSummaryCard({ summaries }) {
  if (!summaries?.length) return null;
  const s = summaries[0];
  return (
    <section className="card card-pad border-blue-500/30" aria-labelledby="sum-h">
      <h2 id="sum-h" className="section-title">{s.source === 'ai' ? 'AI innings summary' : 'Innings summary'}</h2>
      <p className="mt-2 font-semibold text-white">{s.headline}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
        {(s.highlights || []).map((h) => <li key={h}>{h}</li>)}
      </ul>
    </section>
  );
}
