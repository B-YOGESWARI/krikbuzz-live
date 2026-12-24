import { useState } from 'react';
import { api } from '../services/api.js';
import { useAsync } from '../hooks/useAsync.js';
import { LoadingBlock, ErrorState, InlineError } from '../components/States.jsx';

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-navy-900/70 p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold">{value ?? '-'}</p>
    </div>
  );
}

export default function AdminPage() {
  const stats = useAsync((signal) => api.adminStats({ signal }), [], { intervalMs: 5000 });
  const [form, setForm] = useState({ matchId: 'demo', overs: 5, interval: 2000, count: 6 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      const body = { action };
      if (action === 'step') body.count = Number(form.count);
      if (action === 'create' || action === 'start') {
        body.oversPerInnings = Number(form.overs);
        body.ballIntervalMs = Number(form.interval);
      }
      const r = await api.simulate(form.matchId.trim(), body);
      setResult(r);
      stats.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const s = stats.data;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Admin dashboard</h1>
      <section className="card card-pad" aria-labelledby="sys-h">
        <h2 id="sys-h" className="section-title">System</h2>
        {stats.loading && !s ? <LoadingBlock /> : stats.error && !s ? <ErrorState error={stats.error} onRetry={stats.reload} /> : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Instance" value={s.instance} />
            <Stat label="Live sockets" value={s.websocket?.connections} />
            <Stat label="Users" value={s.users} />
            <Stat label="Balls stored" value={s.balls} />
            <Stat label="Pub/sub" value={s.bus} />
            <Stat label="Simulator leader" value={s.simulator ? (s.simulator.isLeader ? 'yes' : 'no') : 'off'} />
            <Stat label="LLM" value={`${s.llm?.provider}${s.llm?.breakerOpen ? ' (paused)' : ''}`} />
            <Stat label="Dropped slow sockets" value={s.websocket?.dropped} />
          </div>
        )}
        {s?.simulator?.loops?.length > 0 && (
          <ul className="mt-4 space-y-1 text-sm text-slate-300">
            {s.simulator.loops.map((l) => <li key={l.matchId}>▶ <strong>{l.matchId}</strong>: every {l.intervalMs} ms · {l.balls} balls this run · {l.errors} errors</li>)}
          </ul>
        )}
      </section>

      <section className="card card-pad" aria-labelledby="sim-h">
        <h2 id="sim-h" className="section-title">Match simulator</h2>
        <p className="mt-1 text-sm text-slate-400">The <code>demo</code> match always runs. Create extra matches, start/stop their loop, or bowl balls on demand.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="mid" className="label">Match id</label>
            <input id="mid" className="input" value={form.matchId} onChange={(e) => setForm({ ...form, matchId: e.target.value.toLowerCase() })} pattern="[a-z0-9-]+" />
          </div>
          <div>
            <label htmlFor="overs" className="label">Overs / innings</label>
            <input id="overs" type="number" min={1} max={50} className="input" value={form.overs} onChange={(e) => setForm({ ...form, overs: e.target.value })} />
          </div>
          <div>
            <label htmlFor="interval" className="label">Ball interval (ms)</label>
            <input id="interval" type="number" min={200} max={3000} step={100} className="input" value={form.interval} onChange={(e) => setForm({ ...form, interval: e.target.value })} />
          </div>
          <div>
            <label htmlFor="count" className="label">Balls per step</label>
            <input id="count" type="number" min={1} max={100} className="input" value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => run('start')}>Start / create &amp; start</button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => run('create')}>Create (paused)</button>
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => run('step')}>Bowl {form.count} ball(s)</button>
          <button type="button" className="btn-danger" disabled={busy} onClick={() => run('stop')}>Stop loop</button>
        </div>
        <InlineError>{error}</InlineError>
        {result && (
          <p className="mt-4 rounded-xl bg-navy-900/70 p-3 text-sm" role="status">
            {result.action} ok - <strong>{result.match.id}</strong>: {result.match.current.battingTeam} {result.match.current.runs}/{result.match.current.wickets} ({result.match.current.overs}) · last seq {result.match.lastSeq} · {result.match.simEnabled ? 'loop running' : 'loop stopped'}
            {result.balls ? ` · bowled ${result.balls.length}` : ''}
          </p>
        )}
      </section>
    </div>
  );
}
