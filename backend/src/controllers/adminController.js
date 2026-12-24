import { ctx } from '../services/context.js';
import * as MatchService from '../services/matchService.js';
import { setSimulation, findMatch } from '../models/matchModel.js';
import { playNextBall } from '../services/ballService.js';
import { countUsers } from '../models/userModel.js';
import { countBalls } from '../models/ballModel.js';
import { llmStatus } from '../services/ai/llm.js';
import { env } from '../config/env.js';
import { AppError, badRequest } from '../utils/AppError.js';
import { intField, matchId as vMatchId } from '../utils/validate.js';
import { TEAMS } from '../simulator/teams.js';

const ACTIONS = ['start', 'stop', 'step', 'create'];

/**
 * POST /api/matches/:id/simulate   (admin only)
 * body: { action?: "start"|"stop"|"step"|"create", count?, oversPerInnings?, ballIntervalMs?, teamA?, teamB?, seed?, title? }
 * Default action is "start" (creates the match if needed and starts the loop).
 */
export async function simulate(req, res) {
  const id = vMatchId(req.params.id);
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = body.action ?? 'start';
  if (!ACTIONS.includes(action)) throw badRequest(`action must be one of ${ACTIONS.join(', ')}`);

  if (action === 'stop' && id === 'demo') throw new AppError(409, 'DEMO_ALWAYS_LIVE', 'The demo match is always live and cannot be stopped');

  let match = await findMatch(id);
  if (!match && action !== 'stop') {
    match = await MatchService.createMatch({
      id,
      title: typeof body.title === 'string' ? body.title.slice(0, 80) : undefined,
      teamA: body.teamA,
      teamB: body.teamB,
      oversPerInnings: body.oversPerInnings === undefined ? 5 : intField(body.oversPerInnings, 'oversPerInnings', { min: 1, max: 50 }),
      ballIntervalMs: body.ballIntervalMs === undefined ? env.ballIntervalMs : intField(body.ballIntervalMs, 'ballIntervalMs', { min: 200, max: 3000 }),
      seed: body.seed === undefined ? undefined : intField(body.seed, 'seed', { min: 0, max: 2 ** 32 - 1 }),
      simEnabled: false,
    }) || (await findMatch(id));
  }
  if (!match) throw badRequest(`Match '${id}' does not exist`);

  let balls;
  if (action === 'start') match = await setSimulation(id, { simEnabled: true, status: 'live' });
  if (action === 'stop') match = await setSimulation(id, { simEnabled: false, status: 'paused' });
  if (action === 'step') {
    const count = body.count === undefined ? 1 : intField(body.count, 'count', { min: 1, max: 100 });
    balls = [];
    for (let i = 0; i < count; i += 1) balls.push(await playNextBall(id));
    match = await findMatch(id);
  }
  ctx.simulator?.reconcile().catch(() => {});
  res.json({ ok: true, action, match: MatchService.presentMatch(match), ...(balls ? { balls } : {}) });
}

export async function stats(_req, res) {
  const [users, balls] = await Promise.all([countUsers(), countBalls()]);
  res.json({
    instance: env.instanceId,
    uptimeSec: Math.round(process.uptime()),
    users,
    balls,
    bus: ctx.bus?.kind ?? null,
    websocket: ctx.hub?.snapshot() ?? null,
    simulator: ctx.simulator?.status() ?? null,
    llm: llmStatus(),
    teams: Object.keys(TEAMS),
  });
}
