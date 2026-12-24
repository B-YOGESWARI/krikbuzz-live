/**
 * Guardrails that stop AI output from inventing statistics.
 * Every number that appears in an AI answer must exist in the facts we gave it.
 */
const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90, hundred: 100, century: 100,
};
const UNIT = '(?:runs?|wickets?|balls?|overs?|sixes|fours|boundar(?:y|ies)|extras?|maidens?)';
const WORD_NUM_RE = new RegExp(`\\b(${Object.keys(NUMBER_WORDS).join('|')})\\s+${UNIT}\\b`, 'gi');

const norm = (n) => Math.round(Number(n) * 100) / 100;

export function extractNumbers(text) {
  const s = String(text);
  const found = [];
  for (const m of s.matchAll(/\d+(?:\.\d+)?/g)) found.push(norm(m[0]));
  for (const m of s.matchAll(WORD_NUM_RE)) found.push(NUMBER_WORDS[m[1].toLowerCase()]);
  return found;
}

export function collectNumbers(value, out = new Set()) {
  if (value == null) return out;
  if (typeof value === 'number' && Number.isFinite(value)) {
    out.add(norm(value));
  } else if (typeof value === 'string') {
    for (const n of extractNumbers(value)) out.add(n);
  } else if (Array.isArray(value)) {
    for (const v of value) collectNumbers(v, out);
  } else if (typeof value === 'object') {
    for (const v of Object.values(value)) collectNumbers(v, out);
  }
  return out;
}

/** @returns {{ok: boolean, unsupported: number[]}} */
export function verifyNumbers(text, facts, extraAllowed = []) {
  const allowed = collectNumbers(facts);
  for (const n of extraAllowed) allowed.add(norm(n));
  const unsupported = extractNumbers(text).filter((n) => !allowed.has(n));
  return { ok: unsupported.length === 0, unsupported };
}

/** Names from `knownNames` that appear in text but are not in `allowedNames`. */
export function foreignNames(text, knownNames, allowedNames) {
  const lower = String(text).toLowerCase();
  const allowed = new Set(allowedNames.map((n) => n.toLowerCase()));
  return knownNames.filter((n) => !allowed.has(n.toLowerCase()) && lower.includes(n.toLowerCase()));
}

export const REFUSAL = "I can't answer that from this match's data. I only know what has happened in this match so far: scores, batters, bowlers, wickets, boundaries and overs.";
