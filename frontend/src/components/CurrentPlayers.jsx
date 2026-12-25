import { useState } from 'react';

const TEAM_COLORS = {
  'Hyderabad Hawks': '#f97316',
  'Mumbai Mavericks': '#60a5fa',
  'Bengaluru Blasters': '#f87171',
  'Delhi Dashers': '#a78bfa',
};

const teamColor = (team) => TEAM_COLORS[team] || '#34d399';

const slug = (name = '') => name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

const fixed = (value, digits) => {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(digits) : '-';
};

/* Portrait with automatic initials fallback when the image file does not exist. */
function PlayerAvatar({ name, team, size = 'h-14 w-14', highlight = false }) {
  const [failed, setFailed] = useState(false);
  const color = teamColor(team);
  return (
    <div
      className={`relative ${size} shrink-0 overflow-hidden rounded-2xl border-2 transition-transform duration-200 group-hover:scale-105`}
      style={{
        borderColor: highlight ? '#34d399' : `${color}80`,
        background: `linear-gradient(145deg, ${color}33, #0b1220)`,
        boxShadow: highlight ? '0 0 22px rgba(52,211,153,0.35)' : 'none',
      }}
    >
      {!failed ? (
        <img
          key={name}
          src={`/images/players/${slug(name)}.png`}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-lg font-black" style={{ color }}>
          {initials(name)}
        </span>
      )}
    </div>
  );
}

function Stat({ label, value, accent = 'text-white' }) {
  return (
    <div className="rounded-xl border border-white/5 bg-black/20 px-2 py-2 text-center">
      <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-0.5 text-sm font-extrabold tabular-nums ${accent}`}>{value}</p>
    </div>
  );
}

function BatterCard({ batter, team }) {
  const onStrike = Boolean(batter.onStrike);
  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border p-3 transition-all duration-200 hover:-translate-y-0.5 ${
        onStrike
          ? 'border-emerald-400/50 bg-gradient-to-br from-emerald-500/15 via-[#0b1425] to-[#0b1425] shadow-lg shadow-emerald-500/10'
          : 'border-white/10 bg-[#0b1425]/80 hover:border-white/20'
      }`}
      aria-label={`${batter.name}${onStrike ? ', on strike' : ''}: ${batter.runs} runs from ${batter.balls} balls`}
    >
      <div className="flex items-center gap-3">
        <PlayerAvatar name={batter.name} team={team} highlight={onStrike} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-bold text-white">{batter.name}</h3>
            {onStrike && (
              <span className="shrink-0 rounded-full bg-emerald-500 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-slate-950">
                On strike
              </span>
            )}
          </div>
          <p className="mt-1 font-display text-2xl font-black leading-none tabular-nums text-white">
            {batter.runs}
            <span className="ml-1 text-sm font-semibold text-slate-400">({batter.balls})</span>
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="SR" value={fixed(batter.strikeRate, 1)} accent="text-emerald-400" />
        <Stat label="4s" value={batter.fours ?? 0} accent="text-amber-300" />
        <Stat label="6s" value={batter.sixes ?? 0} accent="text-purple-300" />
      </div>
    </article>
  );
}

function BowlerCard({ bowler, team }) {
  return (
    <article
      className="group rounded-2xl border border-blue-500/25 bg-gradient-to-br from-blue-500/10 via-[#0b1425] to-[#0b1425] p-3 transition-all duration-200 hover:-translate-y-0.5"
      aria-label={`Bowling: ${bowler.name}, ${bowler.wickets} for ${bowler.runs} from ${bowler.overs} overs`}
    >
      <div className="flex items-center gap-3">
        <PlayerAvatar name={bowler.name} team={team} />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-blue-300">Current bowler</p>
          <h3 className="truncate text-sm font-bold text-white">{bowler.name}</h3>
        </div>
        <p className="shrink-0 font-display text-2xl font-black tabular-nums text-white">
          {bowler.wickets}
          <span className="text-slate-500">-</span>
          {bowler.runs}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        <Stat label="Overs" value={bowler.overs} />
        <Stat label="Wkts" value={bowler.wickets} accent="text-emerald-400" />
        <Stat label="Runs" value={bowler.runs} />
        <Stat label="Econ" value={fixed(bowler.economy, 2)} accent="text-blue-300" />
      </div>
    </article>
  );
}

export default function CurrentPlayers({ latest }) {
  if (!latest?.score) {
    return (
      <section className="card card-pad" aria-labelledby="players-h">
        <h2 id="players-h" className="text-lg font-bold text-white">At the Crease</h2>
        <div className="mt-4 space-y-3" aria-hidden="true">
          <div className="h-24 skeleton rounded-2xl" />
          <div className="h-24 skeleton rounded-2xl" />
        </div>
        <p className="mt-3 text-xs text-slate-400">Waiting for the first ball...</p>
      </section>
    );
  }

  const { batters = [], bowler } = latest.score;
  const ordered = [...batters].sort((a, b) => Number(Boolean(b.onStrike)) - Number(Boolean(a.onStrike)));

  return (
    <section className="card card-pad space-y-3" aria-labelledby="players-h">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="section-title">Player statistics</p>
          <h2 id="players-h" className="mt-1 text-lg font-bold text-white">At the Crease</h2>
        </div>
        <span className="badge-live">
          <span className="live-dot" aria-hidden="true" />
          Live
        </span>
      </div>

      {ordered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-sm text-slate-400">
          Waiting for batter information...
        </p>
      ) : (
        <div className="space-y-3">
          {ordered.map((b) => (
            <BatterCard key={b.name} batter={b} team={latest.battingTeam} />
          ))}
        </div>
      )}

      {bowler && <BowlerCard bowler={bowler} team={latest.bowlingTeam} />}
    </section>
  );
}