import { withTransaction } from '../config/db.js';
import { BUCKETS, isOverOpen, nextOpenOver } from '../simulator/engine.js';
import { insertPrediction } from '../models/predictionModel.js';
import { AppError, badRequest, notFound } from '../utils/AppError.js';
import { intField } from '../utils/validate.js';

export function parsePredictionBody(body) {
  if (!body || typeof body !== 'object') throw badRequest('JSON body required');
  const innings = intField(body.innings, 'innings', { min: 1, max: 1_000_000 });
  const over = intField(body.over, 'over', { min: 0, max: 49 });
  if (!BUCKETS.includes(body.bucket)) throw badRequest(`bucket must be one of ${BUCKETS.join(', ')}`, { field: 'bucket' });
  return { innings, over, bucket: body.bucket };
}

/**
 * Locking is race-free: we take a FOR SHARE lock on the match row, which
 * conflicts with the simulator's FOR UPDATE. So either the over's first ball
 * commits first (prediction rejected) or the prediction commits first (it is
 * counted). The UNIQUE constraint enforces one prediction per fan per over.
 */
export async function createPrediction({ matchId, userId, innings, over, bucket }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query('SELECT state, overs_per_innings FROM matches WHERE id = $1 FOR SHARE', [matchId]);
    if (!rows.length) throw notFound(`Match '${matchId}' not found`);
    const { state, overs_per_innings: overs } = rows[0];
    if (!isOverOpen(state, overs, innings, over)) {
      throw new AppError(409, 'PREDICTION_LOCKED', `Predictions for innings ${innings}, over ${over} are closed`, { next: nextOpenOver(state, overs) });
    }
    const p = await insertPrediction(client, { matchId, userId, innings, over, bucket });
    if (!p) throw new AppError(409, 'ALREADY_PREDICTED', 'You have already predicted this over');
    return { id: p.id, matchId: p.match_id, userId: p.user_id, innings: p.innings, over: p.over_no, bucket: p.bucket, status: p.status, createdAt: p.created_at };
  });
}
