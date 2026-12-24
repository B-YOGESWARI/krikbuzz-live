import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { LoadingBlock, ErrorState, EmptyState } from './States.jsx';

export default function Scorecard({ matchId, refreshKey }) {
  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && !navigator.onLine);

  useEffect(() => {
    const on = () => setOffline(!navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    api.scorecard(matchId, { signal: ctrl.signal })
      .then((r) => setState({ loading: false, error: null, data: r.scorecard }))
      .catch((error) => error.name !== 'AbortError' && setState((s) => ({ ...s, loading: false, error })));
    return () => ctrl.abort();
  }, [matchId, refreshKey]);

  if (state.loading && !state.data) return <div className="card card-pad"><LoadingBlock label="Loading scorecard" /></div>;
  if (state.error && !state.data) return <ErrorState error={state.error} title="Couldn't load the scorecard" />;
  const innings = state.data?.innings ?? [];
  if (!innings.length) return <div className="card card-pad"><EmptyState title="No scorecard yet">It appears after the first ball.</EmptyState></div>;

  return (
    <div className="space-y-4">
      {offline && <p role="status" className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-300">You're offline - showing the last saved scorecard.</p>}
      {innings.map((inn) => (
        <section key={inn.innings} className="card card-pad" aria-labelledby={`inn-${inn.innings}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id={`inn-${inn.innings}`} className="font-semibold">{inn.battingTeam} <span className="text-slate-400">innings</span></h2>
            <p className="font-display text-2xl font-bold">{inn.runs}/{inn.wickets} <span className="text-sm font-normal text-slate-400">({inn.overs} ov, RR {inn.runRate.toFixed(2)})</span></p>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[22rem] text-sm">
              <caption className="sr-only">{inn.battingTeam} batting</caption>
              <thead><tr className="text-left text-xs text-slate-400"><th scope="col" className="py-1">Batter</th><th scope="col" className="text-right">R</th><th scope="col" className="text-right">B</th><th scope="col" className="text-right">4s</th><th scope="col" className="text-right">6s</th><th scope="col" className="text-right">SR</th></tr></thead>
              <tbody>
                {inn.batting.map((b) => (
                  <tr key={b.name} className="border-t border-navy-600/50">
                    <th scope="row" className="py-1.5 text-left font-medium">{b.name}<span className="block text-xs font-normal text-slate-500">{b.howOut}</span></th>
                    <td className="text-right font-semibold">{b.runs}</td><td className="text-right">{b.balls}</td><td className="text-right">{b.fours}</td><td className="text-right">{b.sixes}</td><td className="text-right text-slate-400">{b.strikeRate.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-slate-400">Extras: {inn.extras}{inn.target ? ` · Target: ${inn.target}` : ''}</p>
            {inn.fallOfWickets.length > 0 && (
              <p className="mt-1 text-xs text-slate-400">FoW: {inn.fallOfWickets.map((f) => `${f.score} (${f.player}, ${f.over})`).join(', ')}</p>
            )}
            <table className="mt-4 w-full min-w-[22rem] text-sm">
              <caption className="sr-only">{inn.bowlingTeam} bowling</caption>
              <thead><tr className="text-left text-xs text-slate-400"><th scope="col" className="py-1">Bowler</th><th scope="col" className="text-right">O</th><th scope="col" className="text-right">R</th><th scope="col" className="text-right">W</th><th scope="col" className="text-right">Econ</th></tr></thead>
              <tbody>
                {inn.bowling.map((b) => (
                  <tr key={b.name} className="border-t border-navy-600/50">
                    <th scope="row" className="py-1.5 text-left font-medium">{b.name}</th>
                    <td className="text-right">{b.overs}</td><td className="text-right">{b.runs}</td><td className="text-right font-semibold">{b.wickets}</td><td className="text-right text-slate-400">{b.economy.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
