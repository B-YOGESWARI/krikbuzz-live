import { buildFacts } from '../services/matchService.js';
import { answerQuestion } from '../services/ai/ask.js';
import { matchId as vMatchId, requireObject, str } from '../utils/validate.js';

export async function ask(req, res) {
  const id = vMatchId(req.params.id);
  const question = str(requireObject(req.body), 'question', { min: 2, max: 300 });
  const facts = await buildFacts(id);
  const result = await answerQuestion(question, facts);
  res.json({ answer: result.answer, source: result.source, grounded: result.grounded });
}
