import { llmGenerate, llmEnabled } from './llm.js';
import { verifyNumbers, foreignNames } from './grounding.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

const KIND_TEXT = {
  bowled: 'is bowled', caught: 'is caught', lbw: 'is trapped lbw', 'run out': 'is run out', stumped: 'is stumped',
};

/** Deterministic one-liner built only from the ball data. Always available, zero latency. */
export function templateCommentary(b) {
  const who = `${b.bowler} to ${b.batter}`;
  const v = (b.seq ?? b.ballInOver ?? 0) % 3;
  if (b.isWicket) {
    return `${who}, OUT! ${b.playerOut} ${KIND_TEXT[b.wicketKind] || 'is out'}. ${b.battingTeam} ${b.score.runs}/${b.score.wickets}.`;
  }
  switch (b.extraType) {
    case 'wide':
      return b.extras > 1 ? `${who}, wide, and ${b.extras} runs added to the total.` : `${who}, wide down the leg side.`;
    case 'noball':
      return b.runsBat > 0 ? `${who}, no-ball, and ${b.runsBat} more off the bat.` : `${who}, no-ball called.`;
    case 'bye':
      return `${who}, ${b.extras} bye${b.extras > 1 ? 's' : ''}.`;
    case 'legbye':
      return `${who}, ${b.extras} leg bye${b.extras > 1 ? 's' : ''}.`;
    default:
      break;
  }
  if (b.runsBat === 6) return [`${who}, SIX! That's gone all the way.`, `${who}, SIX! Huge hit.`, `${who}, SIX! Into the stands.`][v];
  if (b.runsBat === 4) return [`${who}, FOUR! Races away to the rope.`, `${who}, FOUR! Beautifully timed.`, `${who}, FOUR! Finds the gap.`][v];
  if (b.runsBat === 0) return [`${who}, no run.`, `${who}, dot ball, well bowled.`, `${who}, defended, no run.`][v];
  return `${who}, ${b.runsBat} run${b.runsBat > 1 ? 's' : ''}.`;
}

/** Only the ball's own data goes to the model. */
export function ballFacts(b) {
  return {
    over: b.label,
    bowler: b.bowler,
    batter: b.batter,
    runsOffBat: b.runsBat,
    extras: b.extras,
    extraType: b.extraType,
    wicket: b.isWicket ? { kind: b.wicketKind, playerOut: b.playerOut } : null,
    battingTeam: b.battingTeam,
    scoreAfterBall: `${b.score.runs}/${b.score.wickets}`,
    overs: b.score.overs,
  };
}

const SYSTEM = `You are a lively TV cricket commentator.
Write exactly ONE line (max 22 words) describing the single delivery in the JSON.
Rules: use ONLY facts in the JSON. Do not invent fielders, shot names, speeds, distances, milestones, records or any number.
Do not mention any player not in the JSON. Plain text only, no quotes, no emojis.`;

/** Validate an AI line; returns cleaned text or null. */
export function validateCommentary(text, ball, allPlayerNames = []) {
  if (typeof text !== 'string') return null;
  const line = text.replace(/^["'\s]+|["'\s]+$/g, '');
  if (!line || line.includes('\n') || line.length > 200) return null;
  const facts = ballFacts(ball);
  if (!verifyNumbers(line, facts).ok) return null;
  const allowedNames = [ball.batter, ball.bowler, ball.nonStriker, ball.playerOut].filter(Boolean);
  if (foreignNames(line, allPlayerNames, allowedNames).length) return null;
  return line;
}

export async function generateAiCommentary(ball, allPlayerNames = []) {
  const started = Date.now();
  const raw = await llmGenerate({ system: SYSTEM, prompt: JSON.stringify(ballFacts(ball)), maxTokens: 60, temperature: 0.8 });
  const text = validateCommentary(raw, ball, allPlayerNames);
  return { text, latencyMs: Date.now() - started };
}

/**
 * Bounded background queue: the live feed never waits for it. If the queue is
 * backed up (slow provider) we skip AI for that ball and keep the template line.
 */
export class CommentaryQueue {
  constructor({ store, publish, concurrency = env.aiCommentaryConcurrency, maxPending = 20 }) {
    this.store = store;
    this.publish = publish;
    this.concurrency = concurrency;
    this.maxPending = maxPending;
    this.pending = [];
    this.active = 0;
    this.playerNames = new Map();
  }

  setPlayers(matchId, names) {
    this.playerNames.set(matchId, names);
  }

  enqueue(ball) {
    if (!env.aiCommentaryEnabled || !llmEnabled()) {
      this.#persist(ball, ball.commentary, 'template', null, null).catch(() => {});
      return;
    }
    if (this.pending.length >= this.maxPending) {
      this.#persist(ball, ball.commentary, 'template', null, null).catch(() => {});
      return;
    }
    this.pending.push(ball);
    this.#drain();
  }

  #drain() {
    while (this.active < this.concurrency && this.pending.length) {
      const ball = this.pending.shift();
      this.active += 1;
      this.#process(ball).finally(() => {
        this.active -= 1;
        this.#drain();
      });
    }
  }

  async #process(ball) {
    try {
      const { text, latencyMs } = await generateAiCommentary(ball, this.playerNames.get(ball.matchId) || []);
      if (text) {
        await this.#persist(ball, text, 'ai', env.llmProvider, latencyMs);
        return;
      }
    } catch (err) {
      logger.debug('ai commentary failed; using template', { error: err.message });
    }
    await this.#persist(ball, ball.commentary, 'template', null, null).catch(() => {});
  }

  async #persist(ball, text, source, model, latencyMs) {
    await this.store({ matchId: ball.matchId, seq: ball.seq, text, source, model, latencyMs });
    if (source === 'ai') {
      await this.publish(ball.matchId, { type: 'commentary', matchId: ball.matchId, ballSeq: ball.seq, text, source });
    }
  }
}
