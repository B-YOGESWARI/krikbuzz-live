import { query, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import * as Matches from '../models/matchModel.js';
import { latestBall } from '../models/ballModel.js';
import { inningsForCycle } from '../models/inningsModel.js';
import { createMatchState, formatOvers, runRate, nextOpenOver } from '../simulator/engine.js';
import { TEAMS, DEFAULT_TEAM_A, DEFAULT_TEAM_B, roleFor } from '../simulator/teams.js';
import { badRequest, notFound } from '../utils/AppError.js';

const lineupCache = new Map();

export async function getLineups(matchId, client = null) {
  if (lineupCache.has(matchId)) return lineupCache.get(matchId);
  const rows = await Matches.getPlayers(matchId, client);
  const lineups = {};
  for (const r of rows) (lineups[r.team] ||= []).push(r.name);
  const value = { lineups, names: rows.map((r) => r.name) };
  if (rows.length) lineupCache.set(matchId, value);
  return value;
}

export function presentMatch(row, lastBall = null) {
  const s = row.state;
  return {
    id: row.id,
    title: row.title,
    teamA: row.team_a,
    teamB: row.team_b,
    venue: row.venue,
    status: row.status,
    simEnabled: row.sim_enabled,
    loop: row.loop,
    oversPerInnings: row.overs_per_innings,
    ballIntervalMs: row.ball_interval_ms,
    lastSeq: row.last_seq,
    cycle: s.cycle,
    current: {
      innings: s.inningsNo,
      inningsOfCycle: s.inningsOfCycle,
      battingTeam: s.battingTeam,
      bowlingTeam: s.bowlingTeam,
      runs: s.runs,
      wickets: s.wickets,
      legalBalls: s.legalBalls,
      overs: formatOvers(s.legalBalls),
      runRate: runRate(s.runs, s.legalBalls),
      target: s.target,
    },
    firstInnings: s.firstInnings,
    lastResult: s.lastResult,
    nextPrediction: nextOpenOver(s, row.overs_per_innings),
    ...(lastBall !== null ? { lastBall } : {}),
  };
}

export async function listMatches() {
  return (await Matches.listMatches()).map((r) => presentMatch(r));
}

export async function getMatchOr404(id) {
  const row = await Matches.findMatch(id);
  if (!row) throw notFound(`Match '${id}' not found`);
  return row;
}

export async function getMatchDetail(id) {
  const row = await getMatchOr404(id);
  const [last, players] = await Promise.all([latestBall(id), Matches.getPlayers(id)]);
  return { ...presentMatch(row, last), players };
}

export async function createMatch({ id, title, teamA = DEFAULT_TEAM_A, teamB = DEFAULT_TEAM_B, venue = null, oversPerInnings = 5,
  ballIntervalMs = env.ballIntervalMs, simEnabled = false, loop = true, seed }) {
  if (!TEAMS[teamA] || !TEAMS[teamB] || teamA === teamB) {
    throw badRequest(`teamA/teamB must be two different teams from: ${Object.keys(TEAMS).join(', ')}`);
  }
  return withTransaction(async (client) => {
    const row = await Matches.insertMatch(client, {
      id,
      title: title || `${teamA} vs ${teamB}`,
      teamA,
      teamB,
      venue,
      oversPerInnings,
      status: 'live',
      simEnabled,
      loop,
      ballIntervalMs,
      state: createMatchState({ teamA, teamB, seed }),
    });
    if (!row) return null;
    await Matches.insertPlayers(client, id, teamA, TEAMS[teamA].players, roleFor);
    await Matches.insertPlayers(client, id, teamB, TEAMS[teamB].players, roleFor);
    return row;
  });
}

/** The always-live demo match required by the brief. */
export async function ensureDemoMatch() {
  await createMatch({
    id: 'demo',
    title: 'Hyderabad Hawks vs Mumbai Mavericks',
    venue: 'Uppal, Hyderabad',
    oversPerInnings: env.demoOversPerInnings,
    ballIntervalMs: env.ballIntervalMs,
    simEnabled: true,
    loop: true,
  });
  await query("UPDATE matches SET sim_enabled = TRUE, status = 'live', loop = TRUE, ball_interval_ms = $1 WHERE id = 'demo'", [env.ballIntervalMs]);
}

/** Cycle of the most recent delivery (the "current match" for stats). */
export async function currentCycle(matchId) {
  const { rows } = await query('SELECT cycle FROM balls WHERE match_id = $1 ORDER BY seq DESC LIMIT 1', [matchId]);
  return rows[0]?.cycle ?? null;
}

const DISMISSAL = {
  bowled: (b) => `b ${b}`, caught: (b) => `caught, b ${b}`, lbw: (b) => `lbw b ${b}`, stumped: (b) => `st b ${b}`, 'run out': () => 'run out',
};

/** Full scorecard for one cycle, computed from the stored balls (source of truth). */
export async function buildScorecard(matchId, cycleArg = null) {
  const cycle = cycleArg ?? (await currentCycle(matchId));
  if (cycle == null) return { matchId, cycle: null, innings: [] };
  const [inns, bat, outs, bowl, overs] = await Promise.all([
    inningsForCycle(matchId, cycle),
    query(`SELECT innings, batter AS name, SUM(runs_bat)::int AS runs,
             COUNT(*) FILTER (WHERE extra_type IS DISTINCT FROM 'wide')::int AS balls,
             COUNT(*) FILTER (WHERE runs_bat = 4)::int AS fours, COUNT(*) FILTER (WHERE runs_bat = 6)::int AS sixes,
             MIN(seq)::int AS first_seq
           FROM balls WHERE match_id = $1 AND cycle = $2 GROUP BY innings, batter ORDER BY innings, first_seq`, [matchId, cycle]),
    query(`SELECT innings, player_out, wicket_kind, bowler, score_runs, score_wickets, score_legal_balls
           FROM balls WHERE match_id = $1 AND cycle = $2 AND is_wicket ORDER BY seq`, [matchId, cycle]),
    query(`SELECT innings, bowler AS name, COUNT(*) FILTER (WHERE is_legal)::int AS balls,
             COALESCE(SUM(runs_bat + CASE WHEN extra_type IN ('wide', 'noball') THEN extras ELSE 0 END), 0)::int AS runs,
             COUNT(*) FILTER (WHERE is_wicket AND wicket_kind <> 'run out')::int AS wickets, MIN(seq)::int AS first_seq
           FROM balls WHERE match_id = $1 AND cycle = $2 GROUP BY innings, bowler ORDER BY innings, first_seq`, [matchId, cycle]),
    query(`SELECT innings, over_no, SUM(runs_bat + extras)::int AS runs, COUNT(*) FILTER (WHERE is_wicket)::int AS wickets
           FROM balls WHERE match_id = $1 AND cycle = $2 GROUP BY innings, over_no ORDER BY innings, over_no`, [matchId, cycle]),
  ]);

  const innings = inns.map((i) => {
    const dismissals = new Map(outs.rows.filter((o) => o.innings === i.innings_no).map((o) => [o.player_out, o]));
    return {
      innings: i.innings_no,
      inningsOfCycle: i.innings_of_cycle,
      battingTeam: i.batting_team,
      bowlingTeam: i.bowling_team,
      status: i.status,
      runs: i.runs,
      wickets: i.wickets,
      legalBalls: i.legal_balls,
      overs: formatOvers(i.legal_balls),
      runRate: runRate(i.runs, i.legal_balls),
      extras: i.extras,
      target: i.target,
      batting: bat.rows.filter((r) => r.innings === i.innings_no).map((r) => {
        const d = dismissals.get(r.name);
        return {
          name: r.name, runs: r.runs, balls: r.balls, fours: r.fours, sixes: r.sixes,
          strikeRate: r.balls ? Math.round((r.runs * 10000) / r.balls) / 100 : 0,
          howOut: d ? DISMISSAL[d.wicket_kind]?.(d.bowler) ?? 'out' : 'not out',
          out: Boolean(d),
        };
      }),
      bowling: bowl.rows.filter((r) => r.innings === i.innings_no).map((r) => ({
        name: r.name, overs: formatOvers(r.balls), balls: r.balls, runs: r.runs, wickets: r.wickets, economy: runRate(r.runs, r.balls),
      })),
      fallOfWickets: outs.rows.filter((o) => o.innings === i.innings_no).map((o) => ({
        wicket: o.score_wickets, score: `${o.score_runs}/${o.score_wickets}`, player: o.player_out, over: formatOvers(o.score_legal_balls),
      })),
      perOver: overs.rows.filter((o) => o.innings === i.innings_no).map((o) => ({ over: o.over_no, overNumber: o.over_no + 1, runs: o.runs, wickets: o.wickets })),
    };
  });
  return { matchId, cycle, innings };
}

/** Facts object used to ground "Ask the match". Everything here comes from the DB. */
export async function buildFacts(matchId) {
  const row = await getMatchOr404(matchId);
  const card = await buildScorecard(matchId);
  const last = await latestBall(matchId);
  const s = row.state;
  const allBatting = card.innings.flatMap((i) => i.batting.map((b) => ({ ...b, team: i.battingTeam, innings: i.inningsOfCycle })));
  const allBowling = card.innings.flatMap((i) => i.bowling.map((b) => ({ ...b, team: i.bowlingTeam, innings: i.inningsOfCycle })));
  const maxRuns = Math.max(-1, ...allBatting.map((b) => b.runs));
  const maxWkts = Math.max(-1, ...allBowling.map((b) => b.wickets));
  const { rows: lastBalls } = await query(
    `SELECT payload FROM balls WHERE match_id = $1 ORDER BY seq DESC LIMIT 6`, [matchId]);
  const liveInnings = last && last.cycle === card.cycle && !last.inningsEnded ? last : null;
  return {
    match: { id: row.id, title: row.title, teams: [row.team_a, row.team_b], venue: row.venue, oversPerInnings: row.overs_per_innings, matchNumber: card.cycle },
    hasStarted: card.innings.length > 0,
    current: liveInnings
      ? {
        battingTeam: liveInnings.battingTeam,
        bowlingTeam: liveInnings.bowlingTeam,
        inningsOfMatch: liveInnings.inningsOfCycle,
        score: `${liveInnings.score.runs}/${liveInnings.score.wickets}`,
        runs: liveInnings.score.runs,
        wickets: liveInnings.score.wickets,
        overs: liveInnings.score.overs,
        runRate: liveInnings.score.runRate,
        target: liveInnings.score.target,
        requiredRuns: liveInnings.score.requiredRuns,
        ballsRemaining: liveInnings.score.ballsRemaining,
        requiredRunRate: liveInnings.score.requiredRunRate,
        batters: liveInnings.score.batters,
        bowler: liveInnings.score.bowler,
      }
      : null,
    innings: card.innings,
    leaders: {
      topScorers: maxRuns >= 0 ? allBatting.filter((b) => b.runs === maxRuns).map(({ name, team, runs, balls, fours, sixes }) => ({ name, team, runs, balls, fours, sixes })) : [],
      bestBowlers: maxWkts >= 0
        ? allBowling.filter((b) => b.wickets === maxWkts).sort((a, b) => a.runs - b.runs).map(({ name, team, wickets, runs, overs }) => ({ name, team, wickets, runs, overs }))
        : [],
    },
    totals: {
      sixes: allBatting.reduce((a, b) => a + b.sixes, 0),
      fours: allBatting.reduce((a, b) => a + b.fours, 0),
      extras: card.innings.reduce((a, i) => a + i.extras, 0),
      wickets: card.innings.reduce((a, i) => a + i.wickets, 0),
    },
    previousResult: s.lastResult,
    resultOfThisMatch: last?.matchResult && last.cycle === card.cycle ? last.matchResult : null,
    lastBalls: lastBalls.reverse().map(({ payload: p }) => ({
      over: p.label, bowler: p.bowler, batter: p.batter, runs: p.totalRuns, extraType: p.extraType, wicket: p.isWicket ? p.playerOut : null,
    })),
    players: (await Matches.getPlayers(matchId)).map((p) => ({ name: p.name, team: p.team })),
  };
}
