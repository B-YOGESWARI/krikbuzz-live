
import { ballChip, thisOver } from '../utils/cricket.js';

export default function ThisOver({ balls = [] }) {
  const over = thisOver(balls);
  const last = over[over.length - 1];
  const runs = over.reduce((total, ball) => total + ball.totalRuns, 0);
  const wickets = over.filter((ball) => ball.isWicket).length;

  return (
    <section className="card card-pad space-y-4" aria-labelledby="over-h">
      <div className="flex items-center justify-between">
        <div>
          <p className="section-title">LIVE MATCH</p>
          <h2 id="over-h" className="mt-1 text-lg font-bold text-white">
            {last ? `Over ${last.over + 1}` : 'This Over'}
          </h2>
        </div>

        <div className="text-right">
          <p className="text-2xl font-black text-white">{runs}</p>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Runs scored
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-navy-600/60 bg-navy-900/60 p-4">
        <p className="mb-3 text-xs font-medium text-slate-400">
          BALL-BY-BALL BREAKDOWN
        </p>

        <ol
          className="flex min-h-12 flex-wrap items-center gap-2"
          aria-label="Deliveries this over"
        >
          {over.length === 0 && (
            <li className="text-sm text-slate-500">
              Waiting for the first ball...
            </li>
          )}

          {over.map((ball) => {
            const chip = ballChip(ball);

            return (
              <li
                key={ball.seq}
                title={ball.commentary || `${ball.label}: ${chip.sr}`}
                className={`flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-extrabold animate-pop ${chip.cls}`}
              >
                <span aria-hidden="true">{chip.text}</span>
                <span className="sr-only">
                  {`${ball.label}: ${chip.sr}`}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-navy-600/50 bg-navy-900/50 p-3">
          <p className="text-xs text-slate-500">OVER TOTAL</p>
          <p className="mt-1 text-xl font-bold text-emerald-400">
            {runs} <span className="text-xs font-medium text-slate-500">runs</span>
          </p>
        </div>

        <div className="rounded-xl border border-navy-600/50 bg-navy-900/50 p-3">
          <p className="text-xs text-slate-500">WICKETS</p>
          <p className="mt-1 text-xl font-bold text-red-400">
            {wickets}
          </p>
        </div>
      </div>
    </section>
  );
}