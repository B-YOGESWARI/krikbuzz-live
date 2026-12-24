import { ballChip, thisOver } from '../utils/cricket.js';

export default function ThisOver({ balls }) {
  const over = thisOver(balls);
  const last = over[over.length - 1];
  const runs = over.reduce((a, b) => a + b.totalRuns, 0);
  return (
    <section className="card card-pad" aria-labelledby="over-h">
      <div className="flex items-center justify-between">
        <h2 id="over-h" className="section-title">{last ? `Over ${last.over + 1}` : 'This over'}</h2>
        {last && <span className="text-xs text-slate-400">{runs} run{runs === 1 ? '' : 's'}</span>}
      </div>
      <ol className="mt-3 flex flex-wrap gap-2" aria-label="Deliveries this over">
        {over.length === 0 && <li className="text-sm text-slate-500">Waiting for the first ball...</li>}
        {over.map((b) => {
          const c = ballChip(b);
          return (
            <li key={b.seq} className={`chip animate-pop ${c.cls}`} title={b.commentary}>
              <span aria-hidden="true">{c.text}</span>
              <span className="sr-only">{`${b.label}: ${c.sr}`}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
