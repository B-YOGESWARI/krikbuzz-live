
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { BUCKETS } from '../utils/cricket.js';
import { InlineError } from './States.jsx';

const BUCKET_LABEL = {
  '0-5': '0 - 5 runs',
  '6-10': '6 - 10 runs',
  '11+': '11+ runs',
};

const BUCKET_DETAILS = {
  '0-5': 'Low scoring',
  '6-10': 'Moderate scoring',
  '11+': 'High scoring',
};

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
    api.myPredictions(matchId)
      .then((r) => setMine(r.predictions))
      .catch(() => {});
  }, [matchId, user]);

  useEffect(load, [load, lastOver?.over, lastOver?.innings]);

  useEffect(() => {
    setChoice(null);
    setError(null);
    setNotice(null);
  }, [next?.innings, next?.over]);

  const existing = next
    ? mine.find((p) => p.innings === next.innings && p.over === next.over)
    : null;

  async function submit(e) {
    e.preventDefault();
    if (!choice || !next) return;

    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const r = await api.predict(matchId, {
        innings: next.innings,
        over: next.over,
        bucket: choice,
      });

      setMine((m) => [
        { ...r.prediction, actualRuns: null, points: null },
        ...m,
      ]);

      setNotice(`Prediction locked: ${BUCKET_LABEL[choice]} for over ${next.over + 1}.`);
      setChoice(null);
    } catch (err) {
      setError(
        err.code === 'PREDICTION_LOCKED'
          ? 'Too late! That over has already started. Try the next one.'
          : err.message
      );
      load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card card-pad" aria-labelledby="pred-h">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
            Fan challenge
          </p>
          <h2 id="pred-h" className="mt-1 text-lg font-bold text-white">
            Predict the Next Over
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            How many runs will the next over bring?
          </p>
        </div>

        <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-bold text-emerald-400">
          +10 PTS
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/5 bg-navy-900/70 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Prediction target
          </p>
          <p className="mt-1 text-lg font-bold text-white">
            {next ? `Over ${next.over + 1}` : 'Waiting'}
          </p>
        </div>

        <div className="rounded-xl border border-white/5 bg-navy-900/70 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Reward
          </p>
          <p className="mt-1 text-lg font-bold text-emerald-400">
            10 points
          </p>
          <p className="text-[10px] text-slate-500">
            3 points for adjacent bucket
          </p>
        </div>
      </div>

      {lastOver && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Previous over
            </p>
            <p className="mt-1 text-sm text-slate-300">
              Over {lastOver.over + 1}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xl font-bold tabular-nums text-white">
              {lastOver.runs}
            </p>
            <p className="text-[10px] text-slate-500">
              Runs · {lastOver.bucket}
            </p>
          </div>
        </div>
      )}

      {!user ? (
        <div className="mt-4 rounded-xl border border-white/5 bg-navy-900/60 p-4">
          <p className="text-sm font-semibold text-white">
            Join the prediction challenge
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Log in to predict the next over and earn points on the leaderboard.
          </p>
          <Link
            className="btn-primary mt-3 flex w-full items-center justify-center"
            to="/login"
          >
            Log in to predict
          </Link>
        </div>
      ) : !next ? (
        <div className="mt-4 rounded-xl border border-white/5 bg-navy-900/60 p-4 text-center">
          <p className="text-sm font-semibold text-white">
            Predictions temporarily closed
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Predictions reopen when the next innings starts.
          </p>
        </div>
      ) : existing ? (
        <div className="mt-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4" role="status">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              ✓
            </span>
            <div>
              <p className="text-sm font-bold text-emerald-400">
                Prediction locked!
              </p>
              <p className="text-xs text-slate-400">
                Your choice for over {next.over + 1}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xl font-bold text-white">
            {BUCKET_LABEL[existing.bucket]}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Your prediction is locked once the over begins.
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4">
          <fieldset disabled={busy}>
            <legend className="text-sm font-semibold text-slate-200">
              Select your prediction
            </legend>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {BUCKETS.map((b) => (
                <label
                  key={b}
                  className={`flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border p-2 text-center transition ${
                    choice === b
                      ? 'border-emerald-400 bg-emerald-500/15 text-white ring-1 ring-emerald-400/40'
                      : 'border-white/10 bg-navy-900/60 text-slate-300 hover:border-slate-500 hover:bg-navy-700/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="bucket"
                    value={b}
                    className="sr-only"
                    checked={choice === b}
                    onChange={() => setChoice(b)}
                  />
                  <span className="text-lg font-extrabold tabular-nums">
                    {b}
                  </span>
                  <span className="mt-1 text-[10px] text-slate-400">
                    {BUCKET_DETAILS[b]}
                  </span>
                  {choice === b && (
                    <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-emerald-400">
                      Selected
                    </span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>

          <button
            type="submit"
            className="btn-primary mt-4 w-full"
            disabled={!choice || busy}
          >
            {busy ? 'Locking prediction...' : 'Confirm Prediction'}
          </button>

          <p className="mt-2 text-center text-[10px] text-slate-500">
            Predictions lock automatically when the over starts.
          </p>

          <InlineError>{error}</InlineError>
        </form>
      )}

      {notice && (
        <p className="mt-3 text-xs text-emerald-400" role="status">
          {notice}
        </p>
      )}

      {user && mine.length > 0 && (
        <div className="mt-5 border-t border-white/5 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Your Recent Predictions
            </h3>
            <span className="text-[10px] text-slate-500">
              Last 5
            </span>
          </div>

          <ul className="mt-3 space-y-2">
            {mine.slice(0, 5).map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-navy-900/50 px-3 py-2.5"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    Over {p.over + 1}
                  </p>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    {BUCKET_LABEL[p.bucket] || p.bucket}
                  </p>
                </div>

                <span
                  className={`text-xs font-bold ${
                    p.status === 'scored'
                      ? p.points > 0
                        ? 'text-emerald-400'
                        : 'text-slate-400'
                      : p.status === 'void'
                        ? 'text-amber-400'
                        : 'text-slate-500'
                  }`}
                >
                  {p.status === 'scored'
                    ? `${p.actualRuns} runs · +${p.points} pts`
                    : p.status === 'void'
                      ? 'Void'
                      : 'Pending'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}