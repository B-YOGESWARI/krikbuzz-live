
export default function InningsSummaryCard({ summaries = [] }) {
  if (!summaries.length) {
    return (
      <section className="card card-pad">
        <div className="flex items-center justify-between">
          <h2 className="section-title">INNINGS HIGHLIGHTS</h2>
          <span className="text-xs text-slate-500">AI MATCH CENTRE</span>
        </div>
        <div className="py-8 text-center">
          <div className="text-3xl mb-3">🏏</div>
          <p className="text-sm text-slate-400">
            Innings highlights will appear here after an innings is completed.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="card card-pad space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="section-title">MATCH INSIGHTS</p>
          <h2 className="mt-1 text-lg font-bold text-white">
            Innings Highlights
          </h2>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
          ✦ AI POWERED
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {summaries.map((summary) => (
          <article
            key={`${summary.innings}-${summary.inningsOfCycle ?? 0}`}
            className="rounded-2xl border border-navy-600/70 bg-gradient-to-br from-navy-700/70 to-navy-900/90 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Innings {summary.innings}
              </span>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                summary.source === 'ai'
                  ? 'bg-violet-500/15 text-violet-300'
                  : 'bg-slate-700 text-slate-300'
              }`}>
                {summary.source === 'ai' ? 'AI SUMMARY' : 'MATCH SUMMARY'}
              </span>
            </div>

            <h3 className="mt-3 text-base font-bold text-white">
              {summary.battingTeam}
            </h3>

            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-black tracking-tight text-emerald-400">
                {summary.runs}/{summary.wickets}
              </span>
              <span className="text-sm text-slate-400">
                ({summary.overs} overs)
              </span>
            </div>

            <div className="my-4 h-px bg-navy-600" />

            <p className="text-sm font-semibold leading-6 text-slate-200">
              {summary.headline}
            </p>

            {summary.highlights?.length > 0 && (
              <div className="mt-4 space-y-3">
                {summary.highlights.map((highlight, index) => (
                  <div key={index} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-xs font-bold text-emerald-400">
                      {index + 1}
                    </span>
                    <p className="text-xs leading-5 text-slate-400">
                      {highlight}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}