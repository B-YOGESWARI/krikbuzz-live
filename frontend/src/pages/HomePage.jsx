import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAsync } from '../hooks/useAsync.js';
import LiveBadge from '../components/LiveBadge.jsx';
import { LoadingBlock, ErrorState, EmptyState } from '../components/States.jsx';

function MatchCard({ m }) {
  const c = m.current;
  return (
    <article className="card card-pad flex flex-col gap-3 transition hover:border-blue-500/50">
      <div className="flex items-center gap-2">
        <LiveBadge live={m.simEnabled && m.status === 'live'} />
        <span className="text-xs text-slate-400">{m.oversPerInnings} overs a side{m.venue ? ` · ${m.venue}` : ''}</span>
      </div>
      <h2 className="text-lg font-bold">{m.title}</h2>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-sm text-slate-300">{c.battingTeam}</p>
          <p className="font-display text-4xl font-extrabold">{c.runs}<span className="text-slate-400">/{c.wickets}</span> <span className="text-base font-normal text-slate-400">({c.overs})</span></p>
          {c.target != null && <p className="text-sm text-amber-300">Target {c.target}</p>}
        </div>
        <p className="text-right text-xs text-slate-400">CRR {c.runRate.toFixed(2)}<br />Ball #{m.lastSeq}</p>
      </div>
      {m.lastResult && <p className="text-xs text-slate-500">Last result: {m.lastResult}</p>}
      <Link to={`/match/${m.id}`} className="btn-primary mt-auto" aria-label={`Open match centre for ${m.title}`}>Open match centre →</Link>
    </article>
  );
}

export default function HomePage() {
  const { data, error, loading, reload } = useAsync((signal) => api.matches({ signal }), [], { intervalMs: 5000 });
  return (
    <div className="space-y-6">
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-blue-600/20 blur-3xl" aria-hidden="true" />
        <p className="section-title text-pitch-400">Real-time cricket</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold leading-tight sm:text-5xl">Every ball. Every fan. Right now.</h1>
        <p className="mt-3 max-w-2xl text-slate-300">Live scores under a second, ball-by-ball AI commentary, over predictions with a live leaderboard, fan chat, and an assistant that answers from real match data.</p>
        <Link to="/match/demo" className="btn-primary mt-5">Watch the live demo match</Link>
      </section>

      <section aria-labelledby="matches-h">
        <h2 id="matches-h" className="section-title mb-3">Matches</h2>
        {loading && !data ? (
          <div className="card card-pad"><LoadingBlock label="Loading matches" /></div>
        ) : error && !data ? (
          <ErrorState error={error} onRetry={reload} title="Couldn't load matches" />
        ) : !data?.matches?.length ? (
          <div className="card card-pad"><EmptyState title="No matches right now">Check back soon.</EmptyState></div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.matches.map((m) => <MatchCard key={m.id} m={m} />)}
          </div>
        )}
      </section>
    </div>
  );
}
