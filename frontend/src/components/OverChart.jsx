
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { manhattan, shortTeam } from '../utils/cricket.js';

export default function OverChart({ balls = [] }) {
  const { data, teams } = manhattan(balls);

  return (
    <section className="card card-pad space-y-4" aria-labelledby="chart-h">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="section-title">MATCH ANALYTICS</p>
          <h2 id="chart-h" className="mt-1 text-lg font-bold text-white">
            Runs per Over
          </h2>
        </div>

        <span className="rounded-lg border border-navy-600 bg-navy-900 px-3 py-2 text-xs font-semibold text-slate-300">
          OVER COMPARISON
        </span>
      </div>

      {data.length === 0 ? (
        <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-navy-600 bg-navy-900/40">
          <span className="text-3xl">📊</span>
          <p className="mt-3 text-sm font-medium text-slate-300">
            Waiting for match data
          </p>
          <p className="mt-1 text-xs text-slate-500">
            The chart fills in as overs are bowled.
          </p>
        </div>
      ) : (
        <>
          <div
            className="h-56 w-full rounded-xl border border-navy-600/50 bg-navy-900/40 p-2 pt-4"
            role="img"
            aria-label={`Runs per over: ${data.map((d) => `over ${d.over} ${d.inn1 ?? 0}${d.inn2 != null ? ` and ${d.inn2}` : ''}`).join(', ')}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                barGap={5}
              >
                <CartesianGrid
                  strokeDasharray="3 5"
                  stroke="#263653"
                  vertical={false}
                />

                <XAxis
                  dataKey="over"
                  stroke="#94a3b8"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `O${value}`}
                />

                <YAxis
                  stroke="#94a3b8"
                  fontSize={11}
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip
                  contentStyle={{
                    background: '#101a30',
                    border: '1px solid #2e4069',
                    borderRadius: 12,
                    color: '#e2e8f0',
                    fontSize: 12,
                  }}
                  cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                />

                <Legend
                  verticalAlign="bottom"
                  height={30}
                  wrapperStyle={{
                    fontSize: 11,
                    color: '#cbd5e1',
                    paddingTop: 8,
                  }}
                />

                <Bar
                  dataKey="inn1"
                  name={teams[0] ? shortTeam(teams[0]) : 'Innings 1'}
                  fill="#38bdf8"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                />

                {teams[1] && (
                  <Bar
                    dataKey="inn2"
                    name={shortTeam(teams[1])}
                    fill="#34d399"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-slate-400">
            <span>Innings 1: {teams[0] || 'Team 1'}</span>
            {teams[1] && <span>Innings 2: {teams[1]}</span>}
          </div>
        </>
      )}
    </section>
  );
}