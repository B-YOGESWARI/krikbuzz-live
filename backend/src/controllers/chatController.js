import { postMessage, parseChatText } from '../services/chatService.js';
import { recentMessages } from '../models/chatModel.js';
import { getMatchOr404 } from '../services/matchService.js';
import { matchId as vMatchId, intField } from '../utils/validate.js';

export async function post(req, res) {
  const id = vMatchId(req.params.id);
  const text = parseChatText(req.body);
  await getMatchOr404(id);
  const message = await postMessage({ matchId: id, user: req.user, text });
  res.status(201).json({ message });
}

export async function history(req, res) {
  const id = vMatchId(req.params.id);
  await getMatchOr404(id);
  const limit = req.query.limit === undefined ? 50 : intField(req.query.limit, 'limit', { min: 1, max: 200 });
  res.json({ messages: await recentMessages(id, limit) });
}
