export const BUCKETS = ['0-5', '6-10', '11+'];

export const formatOvers = (legalBalls) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

/** Short label + style for a delivery chip. */
export function ballChip(b) {
  if (b.isWicket) return { text: 'W', cls: 'bg-wicket text-white', sr: `wicket, ${b.playerOut} out` };
  if (b.extraType === 'wide') return { text: b.extras > 1 ? `${b.extras}wd` : 'wd', cls: 'bg-slate-600 text-white', sr: `wide, ${b.extras} run${b.extras > 1 ? 's' : ''}` };
  if (b.extraType === 'noball') return { text: b.runsBat ? `nb+${b.runsBat}` : 'nb', cls: 'bg-slate-600 text-white', sr: `no-ball, ${b.totalRuns} runs` };
  if (b.extraType === 'bye') return { text: `${b.extras}b`, cls: 'bg-slate-700 text-slate-100', sr: `${b.extras} bye` };
  if (b.extraType === 'legbye') return { text: `${b.extras}lb`, cls: 'bg-slate-700 text-slate-100', sr: `${b.extras} leg bye` };
  if (b.runsBat === 6) return { text: '6', cls: 'bg-maximum text-white', sr: 'six' };
  if (b.runsBat === 4) return { text: '4', cls: 'bg-boundary text-navy-950', sr: 'four' };
  if (b.runsBat === 0) return { text: '•', cls: 'bg-navy-600 text-slate-300', sr: 'dot ball' };
  return { text: String(b.runsBat), cls: 'bg-blue-600/80 text-white', sr: `${b.runsBat} run${b.runsBat > 1 ? 's' : ''}` };
}

export function thisOver(balls) {
  const last = balls[balls.length - 1];
  if (!last) return [];
  return balls.filter((b) => b.innings === last.innings && b.over === last.over);
}

/** Runs per over for both innings of the current cycle (Manhattan chart). */
export function manhattan(balls) {
  const last = balls[balls.length - 1];
  if (!last) return { data: [], teams: [] };
  const cycleBalls = balls.filter((b) => b.cycle === last.cycle);
  const teams = [];
  const rows = new Map();
  for (const b of cycleBalls) {
    const key = b.inningsOfCycle === 1 ? 'inn1' : 'inn2';
    if (!teams[b.inningsOfCycle - 1]) teams[b.inningsOfCycle - 1] = b.battingTeam;
    const row = rows.get(b.over) || { over: b.over + 1, inn1: null, inn2: null, w1: 0, w2: 0 };
    row[key] = (row[key] || 0) + b.totalRuns;
    if (b.isWicket) row[b.inningsOfCycle === 1 ? 'w1' : 'w2'] += 1;
    rows.set(b.over, row);
  }
  return { data: [...rows.values()].sort((a, b) => a.over - b.over), teams };
}

export const shortTeam = (name = '') => name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 3);

export function scoreText(s, team) {
  if (!s) return '';
  return `${team ? `${team} ` : ''}${s.runs} for ${s.wickets} after ${s.overs} overs`;
}

export function timeAgo(iso) {
  const d = (Date.now() - new Date(iso).getTime()) / 1000;
  if (d < 10) return 'just now';
  if (d < 60) return `${Math.floor(d)}s ago`;
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
