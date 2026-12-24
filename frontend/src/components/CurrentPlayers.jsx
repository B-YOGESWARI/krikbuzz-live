export default function CurrentPlayers({ latest }) {
  if (!latest) return null;
  const { batters, bowler } = latest.score;
  return (
    <section className="card card-pad" aria-labelledby="players-h">
      <h2 id="players-h" className="section-title">At the crease</h2>
      <table className="mt-2 w-full text-sm">
        <caption className="sr-only">Current batters and bowler</caption>
        <thead>
          <tr className="text-left text-xs text-slate-400">
            <th scope="col" className="py-1 font-medium">Batter</th>
            <th scope="col" className="py-1 text-right font-medium">R</th>
            <th scope="col" className="py-1 text-right font-medium">B</th>
            <th scope="col" className="py-1 text-right font-medium">4s</th>
            <th scope="col" className="py-1 text-right font-medium">6s</th>
            <th scope="col" className="py-1 text-right font-medium">SR</th>
          </tr>
        </thead>
        <tbody>
          {batters.map((b) => (
            <tr key={b.name} className="border-t border-navy-600/50">
              <th scope="row" className="py-1.5 text-left font-medium text-slate-100">
                {b.name}{b.onStrike && <span className="ml-1 text-pitch-400" aria-label="on strike">*</span>}
              </th>
              <td className="text-right font-semibold">{b.runs}</td>
              <td className="text-right text-slate-300">{b.balls}</td>
              <td className="text-right text-slate-300">{b.fours}</td>
              <td className="text-right text-slate-300">{b.sixes}</td>
              <td className="text-right text-slate-400">{b.strikeRate.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {bowler && (
        <p className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl bg-navy-900/70 px-3 py-2 text-sm">
          <span><span className="text-slate-400">Bowling </span><span className="font-medium">{bowler.name}</span></span>
          <span className="font-semibold">{bowler.wickets}-{bowler.runs} <span className="font-normal text-slate-400">({bowler.overs}) Econ {bowler.economy.toFixed(2)}</span></span>
        </p>
      )}
    </section>
  );
}
