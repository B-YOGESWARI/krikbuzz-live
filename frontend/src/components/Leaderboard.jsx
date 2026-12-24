import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState } from './States.jsx';

export default function Leaderboard({ rows }) {
  const { user } = useAuth();
  return (
    <section className="card card-pad" aria-labelledby="lb-h">
      <h2 id="lb-h" className="section-title">Leaderboard</h2>
      {!rows.length ? (
        <EmptyState icon="🏆" title="No scores yet">Points appear after the first predicted over is bowled.</EmptyState>
      ) : (
        <table className="mt-2 w-full text-sm">
          <caption className="sr-only">Prediction leaderboard</caption>
          <thead><tr className="text-left text-xs text-slate-400"><th scope="col" className="w-10 py-1">#</th><th scope="col">Fan</th><th scope="col" className="text-right">Correct</th><th scope="col" className="text-right">Pts</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.userId} className={`border-t border-navy-600/50 ${user?.id === r.userId ? 'bg-blue-600/15' : ''}`}>
                <td className="py-1.5 font-semibold text-slate-400">{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</td>
                <th scope="row" className="text-left font-medium">{r.name}{user?.id === r.userId && <span className="ml-1 text-xs text-blue-300">(you)</span>}</th>
                <td className="text-right text-slate-300">{r.correct}</td>
                <td className="text-right font-bold">{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
