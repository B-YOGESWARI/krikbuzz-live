import { llmGenerate, llmEnabled, parseJsonLoose } from './llm.js';

// Local, deterministic first line of defence (works with AI disabled).
const BLOCKED_WORDS = [
  'fuck', 'fucking', 'motherfucker', 'shit', 'bitch', 'bastard', 'asshole', 'cunt', 'dick', 'slut', 'whore',
  'retard', 'faggot', 'nigger', 'nigga', 'chutiya', 'chutiye', 'madarchod', 'bhenchod', 'behenchod', 'bhosdike',
  'gandu', 'randi', 'harami', 'lanja', 'lanjakodaka', 'dengey', 'kamina', 'saala kutta',
];
const STRONG_WORDS = ['fuck', 'motherfucker', 'madarchod', 'bhenchod', 'behenchod', 'bhosdike', 'nigger', 'faggot', 'chutiya'];
const THREAT_RE = /\b(kill|murder|rape|shoot|stab|bomb)\s+(you|u|him|her|them|ur|your)\b|\bi\s*will\s*(kill|hurt|find)\b|\bkys\b|\bgo\s+die\b/i;
// Insults aimed at a person ("you are an idiot", "shut up"). Criticism of play ("stupid shot") stays allowed.
const INSULT_RE = /\b(you|u|ur|youre)\s*(are|r|re)?\s*(an?\s+|such\s+an?\s+)?(stupid|idiot|moron|dumb|loser|useless|pathetic|clown|fool|joker|donkey)\b|\bshut\s+up\b|\b(idiot|moron|imbecile|dumbass)s?\b/i;
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };

export function normaliseForModeration(text) {
  return String(text)
    .toLowerCase()
    .replace(/[013457@$!]/g, (c) => LEET[c] || c)
    .replace(/(.)\1{2,}/g, '$1$1') // "fuuuuck" -> "fuuck"
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function localModeration(text) {
  const n = normaliseForModeration(text);
  const squashed = n.replace(/\s/g, '').replace(/(.)\1+/g, '$1');
  // Spaced-out evasion ("f u c k") is checked only for unambiguous strong words,
  // so cricket phrases like "grand innings" are never caught by accident.
  for (const w of STRONG_WORDS) {
    if (squashed.includes(w.replace(/(.)\1+/g, '$1'))) return { allowed: false, reason: 'abusive language', source: 'local' };
  }
  for (const w of BLOCKED_WORDS) {
    const wordRe = new RegExp(`\\b${w.replace(/\s/g, '\\s')}\\b`);
    if (wordRe.test(n)) {
      return { allowed: false, reason: 'abusive language', source: 'local' };
    }
  }
  if (INSULT_RE.test(String(text)) || INSULT_RE.test(n)) return { allowed: false, reason: 'insult or harassment', source: 'local' };
  if (THREAT_RE.test(String(text)) || THREAT_RE.test(n)) return { allowed: false, reason: 'threat or violence', source: 'local' };
  return { allowed: true, source: 'local' };
}

const SYSTEM = `You moderate a live cricket fan chat. Banter, criticism of players or teams, and strong opinions are ALLOWED.
BLOCK: slurs, hate speech, harassment or insults aimed at people or groups, sexual content, threats, self-harm encouragement, doxxing.
Reply with JSON only: {"allowed": true|false, "category": "<short reason>"}`;

/** Local filter, then AI classifier (fail-open to local result if AI is down/slow). */
export async function moderate(text) {
  const local = localModeration(text);
  if (!local.allowed) return local;
  if (!llmEnabled()) return local;
  try {
    const raw = await llmGenerate({ system: SYSTEM, prompt: JSON.stringify({ message: text }), json: true, maxTokens: 40, temperature: 0, timeoutMs: 3000 });
    const verdict = parseJsonLoose(raw);
    if (verdict.allowed === false) return { allowed: false, reason: String(verdict.category || 'abusive content').slice(0, 60), source: 'ai' };
    return { allowed: true, source: 'ai' };
  } catch {
    return local;
  }
}
