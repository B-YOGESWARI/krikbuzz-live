import * as MatchService from '../services/matchService.js';
import { ballsSince } from '../models/ballModel.js';
import { recentSummaries } from '../models/inningsModel.js';
import { intField, matchId as vMatchId } from '../utils/validate.js';

export async function list(_req, res) {
  res.json({ matches: await MatchService.listMatches() });
}

export async function detail(req, res) {
  res.json({ match: await MatchService.getMatchDetail(vMatchId(req.params.id)) });
}

/** GET /api/matches/:id/balls?since=<seq>  -> every ball with seq > since, ascending. */
export async function balls(req, res) {
  const id = vMatchId(req.params.id);
  await MatchService.getMatchOr404(id);
  const since = req.query.since === undefined ? 0 : intField(req.query.since, 'since', { min: 0 });
  const limit = req.query.limit === undefined ? null : intField(req.query.limit, 'limit', { min: 1, max: 100_000 });
  res.set('Cache-Control', 'no-store');
  res.json({ balls: await ballsSince(id, since, limit) });
}

export async function scorecard(req, res) {
  const id = vMatchId(req.params.id);
  await MatchService.getMatchOr404(id);
  const cycle = req.query.cycle === undefined ? null : intField(req.query.cycle, 'cycle', { min: 1 });
  res.json({ scorecard: await MatchService.buildScorecard(id, cycle) });
}

export async function summaries(req, res) {
  const id = vMatchId(req.params.id);
  await MatchService.getMatchOr404(id);
  const rows = await recentSummaries(id, 4);
  res.json({
    summaries: rows.map((r) => ({
      innings: r.innings_no, inningsOfCycle: r.innings_of_cycle, battingTeam: r.batting_team, runs: r.runs, wickets: r.wickets, ...r.summary,
    })),
  });
}
