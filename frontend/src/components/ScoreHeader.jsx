import LiveBadge from './LiveBadge.jsx';
import ConnectionPill from './ConnectionPill.jsx';
import { scoreText } from '../utils/cricket.js';

function Moment({ ball }) {
  if (!ball) return null;
  let text = null;
  let cls = '';
  if (ball.isWicket) [text, cls] = ['WICKET!', 'bg-wicket text-white'];
  else if (ball.runsBat === 6) [text, cls] = ['SIX!', 'bg-maximum text-white'];
  else if (ball.runsBat === 4) [text, cls] = ['FOUR!', 'bg-boundary text-navy-950'];
  if (!text) return null;
  return <span key={ball.seq} className={`animate-pop rounded-lg px-3 py-1 font-display text-lg font-extrabold tracking-wide ${cls}`} aria-hidden="true">{text}</span>;
}

export default function ScoreHeader({ match, latest, status, alerts, firstInnings }) {
  const s = latest?.score;
  const batting = latest?.battingTeam ?? match?.current?.battingTeam;
  const bowling = latest?.bowlingTeam ?? match?.current?.bowlingTeam;
  const runs = s?.runs ?? match?.current?.runs ?? 0;
  const wkts = s?.wickets ?? match?.current?.wickets ?? 0;
  const overs = s?.overs ?? match?.current?.overs ?? '0.0';
  const rr = s?.runRate ?? match?.current?.runRate ?? 0;
  const target = s?.target ?? match?.current?.target;
  const first = (latest?.inningsOfCycle ?? match?.current?.inningsOfCycle) === 2 ? firstInnings : null;

  return (
    <section className="card card-pad relative overflow-hidden" aria-labelledby="score-heading">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-pitch-500/10 blur-2xl" aria-hidden="true" />
      <div className="flex flex-wrap items-center gap-2">
        <LiveBadge live={match?.simEnabled !== false} />
        <ConnectionPill status={status} />
        {match?.venue && <span className="text-xs text-slate-400">{match.venue}</span>}
        {alerts?.supported && (
          <button type="button" onClick={alerts.toggle} className="ml-auto rounded-full border border-navy-500 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-navy-700" aria-pressed={alerts.enabled}>
            {alerts.enabled ? '🔔 Wicket alerts on' : '🔕 Wicket alerts'}
          </button>
        )}
      </div>

      <h1 id="score-heading" className="mt-3 text-sm font-medium text-slate-400">{match?.title ?? 'Live match'}</h1>
      <div className="mt-1 flex flex-wrap items-end gap-x-4 gap-y-2">
        <div>
          <p className="text-base font-semibold text-slate-200">{batting}</p>
          <p key={latest?.seq} className="animate-flash rounded-md font-display text-5xl font-extrabold leading-none tracking-tight sm:text-6xl">
            {runs}<span className="text-slate-400">/{wkts}</span>
          </p>
        </div>
        <div className="pb-1 text-sm text-slate-300">
          <p><span className="font-semibold text-white">{overs}</span> ov <span className="text-slate-500">/ {match?.oversPerInnings ?? '-'}</span></p>
          <p>CRR <span className="font-semibold text-white">{Number(rr).toFixed(2)}</span></p>
        </div>
        <div className="ml-auto pb-1"><Moment ball={latest} /></div>
      </div>

      <div className="mt-3 space-y-1 text-sm">
        {first && <p className="text-slate-400">{first.battingTeam} {first.runs}/{first.wickets} ({first.overs} ov)</p>}
        {target != null && s && (
          <p className="font-medium text-amber-300">
            {batting} need {s.requiredRuns} from {s.ballsRemaining} balls{s.requiredRunRate != null ? ` · RRR ${s.requiredRunRate.toFixed(2)}` : ''}
          </p>
        )}
        {!target && bowling && <p className="text-slate-400">vs {bowling}</p>}
        {latest?.matchResult && <p className="font-semibold text-pitch-400">🏆 {latest.matchResult}. A new match starts next ball.</p>}
        {!latest?.matchResult && match?.lastResult && latest?.inningsOfCycle === 1 && latest?.score?.legalBalls < 6 && (
          <p className="text-slate-500">Previous match: {match.lastResult}</p>
        )}
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{s ? scoreText(s, batting) : ''}</p>
    </section>
  );
}
