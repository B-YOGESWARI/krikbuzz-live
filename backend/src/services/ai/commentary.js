import { llmGenerate, llmEnabled, parseJsonLoose } from './llm.js';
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

const BATCH_SYSTEM = `You are a lively TV cricket commentator.
The JSON is an array of deliveries, each with an "id". For EACH delivery write exactly ONE line (max 22 words) about that delivery only.
Rules: use ONLY facts from that delivery's own object. Do not invent fielders, shot names, speeds, distances, milestones, records or any number.
Do not mention any player who is not in that delivery's object. No quotes or emojis inside the lines.
Reply with JSON only: {"lines": [{"id": <id>, "text": "<one line>"}]}`;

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

/** One model call for several balls. Every line is validated against its own ball. Returns Map(seq -> text|null). */
export async function generateAiCommentaryBatch(balls, allPlayerNames = []) {
  const started = Date.now();
  const prompt = JSON.stringify(balls.map((b) => ({ id: b.seq, ...ballFacts(b) })));
  const raw = await llmGenerate({ system: BATCH_SYSTEM, prompt, json: true, maxTokens: 120 + 80 * balls.length, temperature: 0.8 });
  const parsed = parseJsonLoose(raw);
  const lines = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.lines) ? parsed.lines : [];
  const byId = new Map(lines.map((l) => [Number(l?.id), l?.text]));
  const texts = new Map();
  for (const b of balls) texts.set(b.seq, validateCommentary(byId.get(Number(b.seq)), b, allPlayerNames));
  return { texts, latencyMs: Date.now() - started };
}

const numFromEnv = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v >= 0 ? v : fallback;
};
const isRateLimit = (err) => /\b429\b|RESOURCE_EXHAUSTED|rate.?limit|quota/i.test(String(err?.message || err));

/**
 * Bounded background queue: the live feed never waits for it. If the queue is
 * backed up (slow provider) we skip AI for that ball and keep the template line.
 *
 * Quota protection (optional, via .env):
 *   AI_COMMENTARY_MIN_INTERVAL_MS  > 0 = at most one model call per interval; balls that arrive
 *                                  in between are sent together in one batched call. 0 = one call per ball.
 *   AI_COMMENTARY_BATCH_SIZE       max balls per batched call (default 6).
 *   AI_COMMENTARY_COOLDOWN_MS      after a 429 / quota error, skip AI for this long (default 60000).
 */
export class CommentaryQueue {
  constructor({
    store,
    publish,
    concurrency = env.aiCommentaryConcurrency,
    maxPending = 20,
    minIntervalMs = numFromEnv('AI_COMMENTARY_MIN_INTERVAL_MS', 0),
    batchSize = numFromEnv('AI_COMMENTARY_BATCH_SIZE', 6),
    cooldownMs = numFromEnv('AI_COMMENTARY_COOLDOWN_MS', 60000),
  }) {
    this.store = store;
    this.publish = publish;
    this.concurrency = concurrency;
    this.maxPending = maxPending;
    this.minIntervalMs = minIntervalMs;
    this.batchSize = minIntervalMs > 0 ? Math.max(1, batchSize) : 1;
    this.cooldownMs = cooldownMs;
    this.pending = [];
    this.active = 0;
    this.playerNames = new Map();
    this.nextCallAt = 0;
    this.cooldownUntil = 0;
    this.timer = null;
  }

  setPlayers(matchId, names) {
    this.playerNames.set(matchId, names);
  }

  enqueue(ball) {
    if (!env.aiCommentaryEnabled || !llmEnabled() || Date.now() < this.cooldownUntil) {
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
    if (this.timer) return;
    while (this.active < this.concurrency && this.pending.length) {
      if (Date.now() < this.cooldownUntil) {
        const skipped = this.pending.splice(0);
        for (const b of skipped) this.#persist(b, b.commentary, 'template', null, null).catch(() => {});
        return;
      }
      const wait = this.nextCallAt - Date.now();
      if (wait > 0) {
        this.timer = setTimeout(() => {
          this.timer = null;
          this.#drain();
        }, wait);
        this.timer.unref?.();
        return;
      }
      const batch = this.pending.splice(0, this.batchSize);
      this.nextCallAt = Date.now() + this.minIntervalMs;
      this.active += 1;
      const job = batch.length === 1 ? this.#process(batch[0]) : this.#processBatch(batch);
      job.finally(() => {
        this.active -= 1;
        this.#drain();
      });
    }
  }

  #onError(err) {
    if (isRateLimit(err)) {
      this.cooldownUntil = Date.now() + this.cooldownMs;
      logger.warn('ai commentary rate-limited; using template commentary during cooldown', {
        error: err.message,
        cooldownMs: this.cooldownMs,
      });
    } else {
      logger.warn('ai commentary failed; using template', { error: err.message });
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
      this.#onError(err);
    }
    await this.#persist(ball, ball.commentary, 'template', null, null).catch(() => {});
  }

  async #processBatch(balls) {
    let texts = new Map();
    let latencyMs = null;
    try {
      ({ texts, latencyMs } = await generateAiCommentaryBatch(balls, this.playerNames.get(balls[0].matchId) || []));
    } catch (err) {
      this.#onError(err);
    }
    for (const b of balls) {
      const text = texts.get(b.seq);
      if (text) await this.#persist(b, text, 'ai', env.llmProvider, latencyMs).catch(() => {});
      else await this.#persist(b, b.commentary, 'template', null, null).catch(() => {});
    }
  }

  async #persist(ball, text, source, model, latencyMs) {
    await this.store({ matchId: ball.matchId, seq: ball.seq, text, source, model, latencyMs });
    if (source === 'ai') {
      await this.publish(ball.matchId, { type: 'commentary', matchId: ball.matchId, ballSeq: ball.seq, text, source });
    }
  }
}
