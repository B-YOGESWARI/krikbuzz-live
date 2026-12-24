import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { manhattan, shortTeam } from '../utils/cricket.js';

export default function OverChart({ balls }) {
  const { data, teams } = manhattan(balls);
  return (
    <section className="card card-pad" aria-labelledby="chart-h">
      <h2 id="chart-h" className="section-title">Runs per over</h2>
      {data.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">The chart fills in as overs are bowled.</p>
      ) : (
        <>
          <div className="mt-3 h-48" role="img" aria-label={`Runs per over: ${data.map((d) => `over ${d.over} ${d.inn1 ?? 0}${d.inn2 != null ? ` and ${d.inn2}` : ''}`).join(', ')}`}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#223152" vertical={false} />
                <XAxis dataKey="over" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} tickLine={false} />
                <Tooltip contentStyle={{ background: '#101a30', border: '1px solid #2e4069', borderRadius: 12, color: '#e2e8f0' }} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="inn1" name={teams[0] ? shortTeam(teams[0]) : 'Inn 1'} fill="#3b82f6" radius={[4, 4, 0, 0]} />
                {teams[1] && <Bar dataKey="inn2" name={shortTeam(teams[1])} fill="#22c55e" radius={[4, 4, 0, 0]} />}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </section>
  );
}
