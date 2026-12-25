
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState } from './States.jsx';

const MEDALS = {
  1: { symbol: '🥇', label: '1st Place' },
  2: { symbol: '🥈', label: '2nd Place' },
  3: { symbol: '🥉', label: '3rd Place' },
};

export default function Leaderboard({ rows = [] }) {
  const { user } = useAuth();

  const topThree = rows.filter((r) => r.rank <= 3);
  const remaining = rows.filter((r) => r.rank > 3);

  return (
    <section className="card card-pad" aria-labelledby="lb-h">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
            Fan competition
          </p>
          <h2 id="lb-h" className="mt-1 text-lg font-bold text-white">
            Leaderboard
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Top fans ranked by prediction points
          </p>
        </div>

        <span className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-bold text-emerald-400">
          {rows.length} Fans
        </span>
      </div>

      {!rows.length ? (
        <div className="mt-4">
          <EmptyState
            icon="🏆"
            title="No scores yet"
          >
            Points appear after the first predicted over is bowled.
          </EmptyState>
        </div>
      ) : (
        <>
          {topThree.length > 0 && (
            <div className="mt-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Top performers
              </p>

              <div className="grid grid-cols-3 gap-2">
                {topThree.map((r) => {
                  const isMe = user?.id === r.userId;
                  const medal = MEDALS[r.rank];

                  return (
                    <div
                      key={r.userId}
                      className={`relative flex min-w-0 flex-col items-center rounded-xl border p-3 text-center ${
                        isMe
                          ? 'border-blue-400/40 bg-blue-500/10'
                          : r.rank === 1
                            ? 'border-amber-400/30 bg-amber-400/5'
                            : 'border-white/5 bg-navy-900/60'
                      }`}
                    >
                      <span className="text-2xl" aria-label={medal?.label}>
                        {medal?.symbol}
                      </span>

                      <span className="mt-2 w-full truncate text-xs font-bold text-white">
                        {r.name}
                      </span>

                      {isMe && (
                        <span className="mt-1 text-[9px] font-bold uppercase text-blue-300">
                          You
                        </span>
                      )}

                      <span className="mt-2 text-lg font-extrabold tabular-nums text-emerald-400">
                        {r.points}
                      </span>

                      <span className="text-[9px] uppercase tracking-wider text-slate-500">
                        Points
                      </span>

                      <span className="mt-2 rounded-full bg-white/5 px-2 py-1 text-[9px] text-slate-400">
                        {r.correct} correct
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Overall rankings
              </h3>
              <span className="text-[10px] text-slate-500">
                Points · Correct
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-white/5">
              <table className="w-full text-sm">
                <caption className="sr-only">
                  Prediction leaderboard rankings
                </caption>

                <thead className="bg-navy-900/80 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="w-12 px-3 py-3 text-left">
                      Rank
                    </th>
                    <th scope="col" className="px-2 py-3 text-left">
                      Fan
                    </th>
                    <th scope="col" className="px-2 py-3 text-right">
                      Correct
                    </th>
                    <th scope="col" className="px-3 py-3 text-right">
                      Points
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {remaining.map((r) => {
                    const isMe = user?.id === r.userId;

                    return (
                      <tr
                        key={r.userId}
                        className={`border-t border-white/5 transition ${
                          isMe
                            ? 'bg-blue-500/10'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="px-3 py-3 font-bold tabular-nums text-slate-400">
                          {r.rank}
                        </td>

                        <th
                          scope="row"
                          className="max-w-0 truncate px-2 py-3 text-left font-semibold text-slate-200"
                        >
                          {r.name}
                          {isMe && (
                            <span className="ml-1 text-[10px] text-blue-300">
                              (you)
                            </span>
                          )}
                        </th>

                        <td className="px-2 py-3 text-right tabular-nums text-slate-400">
                          {r.correct}
                        </td>

                        <td className="px-3 py-3 text-right font-bold tabular-nums text-emerald-400">
                          {r.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}