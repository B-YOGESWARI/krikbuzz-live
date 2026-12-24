import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { BUCKETS } from '../utils/cricket.js';
import { InlineError } from './States.jsx';

const BUCKET_LABEL = { '0-5': '0 - 5 runs', '6-10': '6 - 10 runs', '11+': '11+ runs' };

export default function PredictionPanel({ matchId, latest, match, lastOver }) {
  const { user } = useAuth();
  const next = latest ? latest.next : match?.nextPrediction;
  const [mine, setMine] = useState([]);
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(() => {
    if (!user) return;
    api.myPredictions(matchId).then((r) => setMine(r.predictions)).catch(() => {});
  }, [matchId, user]);

  useEffect(load, [load, lastOver?.over, lastOver?.innings]);
  useEffect(() => {
    setChoice(null);
    setError(null);
  }, [next?.innings, next?.over]);

  const existing = next ? mine.find((p) => p.innings === next.innings && p.over === next.over) : null;

  async function submit(e) {
    e.preventDefault();
    if (!choice || !next) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.predict(matchId, { innings: next.innings, over: next.over, bucket: choice });
      setMine((m) => [{ ...r.prediction, actualRuns: null, points: null }, ...m]);
      setNotice(`Locked in ${BUCKET_LABEL[choice]} for over ${next.over + 1}.`);
    } catch (err) {
      setError(err.code === 'PREDICTION_LOCKED' ? 'Too late - that over has started. Try the next one!' : err.message);
      load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-pad" aria-labelledby="pred-h">
      <h2 id="pred-h" className="section-title">Predict the next over</h2>
      {lastOver && (
        <p className="mt-2 rounded-xl bg-navy-900/70 px-3 py-2 text-sm">
          Over {lastOver.over + 1} went for <strong>{lastOver.runs}</strong> runs (bucket <strong>{lastOver.bucket}</strong>).
        </p>
      )}
      {!user ? (
        <p className="mt-3 text-sm text-slate-300"><Link className="font-semibold text-blue-400 underline" to="/login">Log in</Link> to predict and climb the leaderboard. 10 points for the right bucket, 3 for the next one.</p>
      ) : !next ? (
        <p className="mt-3 text-sm text-slate-400">Predictions reopen when the next innings starts.</p>
      ) : existing ? (
        <p className="mt-3 rounded-xl border border-pitch-500/40 bg-pitch-500/10 px-3 py-2 text-sm text-pitch-400" role="status">
          ✓ You picked <strong>{BUCKET_LABEL[existing.bucket]}</strong> for over {next.over + 1}. Locked when the over starts.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-3">
          <fieldset>
            <legend className="text-sm text-slate-300">Runs in <strong>over {next.over + 1}</strong>? Locks at its first ball.</legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {BUCKETS.map((b) => (
                <label key={b} className={`cursor-pointer rounded-xl border px-2 py-3 text-center text-sm font-semibold transition focus-within:ring-2 focus-within:ring-blue-400 ${choice === b ? 'border-blue-400 bg-blue-600/30 text-white' : 'border-navy-500 bg-navy-900/60 text-slate-200 hover:bg-navy-700'}`}>
                  <input type="radio" name="bucket" value={b} className="sr-only" checked={choice === b} onChange={() => setChoice(b)} />
                  {BUCKET_LABEL[b]}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className="btn-primary mt-3 w-full" disabled={!choice || busy}>{busy ? 'Locking in...' : 'Lock prediction'}</button>
          <InlineError>{error}</InlineError>
        </form>
      )}
      {notice && !error && <p className="sr-only" role="status">{notice}</p>}

      {user && mine.length > 0 && (
        <div className="mt-4">
          <h3 className="text-xs font-semibold text-slate-400">Your recent predictions</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {mine.slice(0, 5).map((p) => (
              <li key={p.id} className="flex justify-between rounded-lg bg-navy-900/50 px-3 py-1.5">
                <span>Over {p.over + 1}: {p.bucket}</span>
                <span className={p.status === 'scored' ? (p.points > 0 ? 'font-semibold text-pitch-400' : 'text-slate-400') : 'text-slate-500'}>
                  {p.status === 'scored' ? `${p.actualRuns} runs · +${p.points}` : p.status === 'void' ? 'void' : 'pending'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
