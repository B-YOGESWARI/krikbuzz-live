import { useMemo, useState } from 'react';
import { ballChip } from '../utils/cricket.js';
import { EmptyState } from './States.jsx';

const FILTERS = [
  { id: 'all', label: 'All balls' },
  { id: 'wickets', label: 'Wickets' },
  { id: 'boundaries', label: 'Fours & sixes' },
];

/* Visual identity for each kind of delivery. */
const EVENT_STYLES = {
  wicket: {
    label: 'WICKET',
    row: 'border-red-500/40 bg-gradient-to-r from-red-500/15 to-transparent',
    rail: 'border-red-500/60',
    tag: 'bg-red-500 text-white',
    animation: 'animate-wicket',
  },
  six: {
    label: 'SIX',
    row: 'border-purple-500/40 bg-gradient-to-r from-purple-500/15 to-transparent',
    rail: 'border-purple-500/60',
    tag: 'bg-purple-500 text-white',
    animation: 'animate-boundary',
  },
  four: {
    label: 'FOUR',
    row: 'border-amber-400/40 bg-gradient-to-r from-amber-400/15 to-transparent',
    rail: 'border-amber-400/60',
    tag: 'bg-amber-400 text-slate-950',
    animation: 'animate-boundary',
  },
  extra: {
    label: null,
    row: 'border-white/5 bg-blue-500/[0.04]',
    rail: 'border-blue-400/30',
    tag: '',
    animation: '',
  },
  normal: {
    label: null,
    row: 'border-transparent',
    rail: 'border-white/10',
    tag: '',
    animation: '',
  },
};

function eventOf(ball) {
  if (ball.isWicket) return 'wicket';
  if (ball.runsBat === 6) return 'six';
  if (ball.runsBat === 4) return 'four';
  if (ball.extraType) return 'extra';
  return 'normal';
}

export default function BallFeed({ balls = [], commentary = {}, limit = 60 }) {
  const [filter, setFilter] = useState('all');

  /* Runs in each over, taken from the balls already received (no new data needed). */
  const overRuns = useMemo(() => {
    const totals = new Map();
    for (const b of balls) {
      const key = `${b.innings}:${b.over}`;
      totals.set(key, (totals.get(key) || 0) + (b.totalRuns ?? 0));
    }
    return totals;
  }, [balls]);

  const newestSeq = balls.length ? balls[balls.length - 1].seq : null;
  const recent = balls.slice(-limit).reverse();

  const items = recent.filter((b) => {
    if (filter === 'wickets') return b.isWicket;
    if (filter === 'boundaries') return b.runsBat === 4 || b.runsBat === 6;
    return true;
  });

  const wicketCount = recent.filter((b) => b.isWicket).length;
  const boundaryCount = recent.filter((b) => b.runsBat === 4 || b.runsBat === 6).length;

  return (
    <section className="card card-pad" aria-labelledby="feed-h">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Live match centre</p>
          <h2 id="feed-h" className="mt-1 text-lg font-bold text-white">Ball-by-Ball Commentary</h2>
          <p className="mt-1 text-xs text-slate-400">Latest deliveries and match updates</p>
        </div>
        <span className="badge-live">
          <span className="live-dot" aria-hidden="true" />
          Live feed
        </span>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border border-white/5 bg-black/20 p-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Balls</p>
          <p className="mt-0.5 font-bold tabular-nums text-white">{recent.length}</p>
        </div>
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Wickets</p>
          <p className="mt-0.5 font-bold tabular-nums text-red-300">{wicketCount}</p>
        </div>
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-2">
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Boundaries</p>
          <p className="mt-0.5 font-bold tabular-nums text-amber-300">{boundaryCount}</p>
        </div>
      </div>

      <div className="mb-3 flex gap-2 overflow-x-auto" role="group" aria-label="Filter commentary">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === f.id
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                : 'border-white/10 text-slate-400 hover:bg-white/5 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {recent.length === 0 ? (
        <EmptyState title="Waiting for the first ball">
          Deliveries and AI commentary will appear here as the match progresses.
        </EmptyState>
      ) : items.length === 0 ? (
        <EmptyState icon="🔎" title="Nothing here yet">
          No {filter === 'wickets' ? 'wickets' : 'boundaries'} in the latest {recent.length} deliveries.
        </EmptyState>
      ) : (
        <ol
          className="max-h-[34rem] space-y-1.5 overflow-y-auto pr-1"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Commentary, newest first"
        >
          {items.map((b) => {
            const chip = ballChip(b);
            const kind = eventOf(b);
            const style = EVENT_STYLES[kind];
            const ai = commentary[b.seq];
            const isNewest = b.seq === newestSeq;
            const overDone = b.isLegal && b.ballInOver === 6;

            return (
              <li key={b.seq} className="animate-slidein">
                {b.inningsEnded && (
                  <div className="my-3 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-center">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">Innings completed</p>
                    <p className="mt-1 text-sm font-bold text-white">
                      {b.battingTeam} {b.score.runs}/{b.score.wickets}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {b.score.overs} overs{b.matchResult ? ` · ${b.matchResult}` : ''}
                    </p>
                  </div>
                )}

                <div
                  className={`group flex gap-3 rounded-xl border px-2.5 py-3 transition hover:bg-white/[0.03] ${style.row} ${
                    isNewest ? style.animation : ''
                  }`}
                >
                  <div className="flex w-12 shrink-0 flex-col items-center gap-2">
                    <span className="text-[11px] font-semibold tabular-nums text-slate-400">{b.label}</span>
                    <span className={`chip ${chip.cls}`} aria-hidden="true">{chip.text}</span>
                  </div>

                  <div className={`min-w-0 flex-1 border-l-2 pl-3 ${style.rail}`}>
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      {style.label && (
                        <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-black tracking-wider ${style.tag}`}>
                          {style.label}
                        </span>
                      )}
                      {ai && (
                        <span
                          className="badge-ai !px-1.5 !py-0.5 !text-[9px] uppercase tracking-wider"
                          title="Written by AI from this ball's data"
                        >
                          AI commentary
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400">{b.battingTeam}</span>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-100">{ai || b.commentary}</p>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-white/5 px-2 py-1 text-[11px] font-semibold tabular-nums text-slate-200">
                        {b.score.runs}/{b.score.wickets}
                      </span>
                      <span className="text-[10px] text-slate-400">{b.score.overs} overs</span>
                    </div>
                  </div>
                </div>

                {overDone && filter === 'all' && (
                  <div className="my-2 flex items-center gap-3 px-2" role="separator" aria-label={`End of over ${b.over + 1}`}>
                    <span className="h-px flex-1 bg-white/10" />
                    <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      End of over {b.over + 1} · {overRuns.get(`${b.innings}:${b.over}`) ?? 0} runs
                    </span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}