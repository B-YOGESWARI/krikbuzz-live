import { ballChip } from '../utils/cricket.js';
import { EmptyState } from './States.jsx';

export default function BallFeed({ balls, commentary, limit = 60 }) {
  const items = balls.slice(-limit).reverse();
  return (
    <section className="card card-pad" aria-labelledby="feed-h">
      <h2 id="feed-h" className="section-title">Ball by ball</h2>
      {items.length === 0 ? (
        <EmptyState title="Waiting for the first ball">Deliveries appear here the moment they are bowled.</EmptyState>
      ) : (
        <ol className="mt-3 max-h-[28rem] space-y-1 overflow-y-auto pr-1" aria-live="polite" aria-relevant="additions" aria-label="Commentary, newest first">
          {items.map((b) => {
            const c = ballChip(b);
            const ai = commentary[b.seq];
            return (
              <li key={b.seq} className="animate-slidein">
                {b.inningsEnded && (
                  <p className="my-2 rounded-lg bg-navy-900/80 px-3 py-1.5 text-center text-xs font-semibold text-slate-300">
                    End of innings: {b.battingTeam} {b.score.runs}/{b.score.wickets} ({b.score.overs} ov){b.matchResult ? ` · ${b.matchResult}` : ''}
                  </p>
                )}
                <div className="flex gap-3 rounded-xl px-2 py-2 hover:bg-navy-700/40">
                  <div className="flex w-12 shrink-0 flex-col items-center gap-1">
                    <span className="text-[11px] font-semibold text-slate-400">{b.label}</span>
                    <span className={`chip ${c.cls}`} aria-hidden="true">{c.text}</span>
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="text-slate-100">
                      {ai ? (
                        <>
                          <span className="mr-1 rounded bg-blue-500/20 px-1 text-[10px] font-bold uppercase text-blue-300" title="AI commentary">AI</span>
                          {ai}
                        </>
                      ) : b.commentary}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{b.battingTeam} {b.score.runs}/{b.score.wickets}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
