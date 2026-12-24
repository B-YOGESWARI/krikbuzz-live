import { createPrediction, parsePredictionBody } from '../services/predictionService.js';
import { leaderboard as lb, predictionsForUser } from '../models/predictionModel.js';
import { getMatchOr404 } from '../services/matchService.js';
import { matchId as vMatchId } from '../utils/validate.js';

export async function create(req, res) {
  const id = vMatchId(req.params.id);
  const input = parsePredictionBody(req.body);
  const prediction = await createPrediction({ matchId: id, userId: req.user.id, ...input });
  res.status(201).json({ prediction });
}

export async function leaderboard(req, res) {
  const id = vMatchId(req.params.id);
  await getMatchOr404(id);
  res.set('Cache-Control', 'no-store');
  res.json({ leaderboard: await lb(id, 50) });
}

export async function mine(req, res) {
  const id = vMatchId(req.params.id);
  res.json({ predictions: await predictionsForUser(id, req.user.id, 30) });
}
