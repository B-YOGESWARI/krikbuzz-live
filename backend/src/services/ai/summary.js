import { llmGenerate, llmEnabled, parseJsonLoose } from './llm.js';
import { verifyNumbers } from './grounding.js';
import { buildScorecard } from '../matchService.js';
import { saveSummary } from '../../models/inningsModel.js';
import { logger } from '../../utils/logger.js';

/** Deterministic 3-highlight summary straight from the scorecard. */
export function deterministicSummary(inn, result = null) {
  const top = [...inn.batting].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const bowl = [...inn.bowling].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  const bigOver = [...inn.perOver].sort((a, b) => b.runs - a.runs)[0];
  const boundaries = inn.batting.reduce((a, b) => a + b.fours + b.sixes, 0);
  const highlights = [
    top ? `${top.name} top-scored with ${top.runs} off ${top.balls} balls.` : `${inn.battingTeam} lost early wickets.`,
    bowl ? `${bowl.name} led the attack with ${bowl.wickets} for ${bowl.runs} in ${bowl.overs} overs.` : `${inn.bowlingTeam} shared the bowling.`,
    bigOver ? `The biggest over was over ${bigOver.overNumber}, which went for ${bigOver.runs} runs; ${boundaries} boundaries in all.` : `${boundaries} boundaries in the innings.`,
  ];
  return {
    headline: `${inn.battingTeam} ${inn.runs}/${inn.wickets} in ${inn.overs} overs${result ? ` - ${result}` : ''}`,
    highlights,
    source: 'template',
  };
}

const SYSTEM = `You write a short innings summary for cricket fans using ONLY the FACTS JSON.
Return JSON only: {"headline": string (max 15 words), "highlights": [exactly 3 strings, each max 25 words]}.
Never invent numbers, names, records or events. Every number must be copied from FACTS.`;

export async function summariseInnings(matchId, inningsNo, cycle, result = null, { llm = llmGenerate, enabled = llmEnabled } = {}) {
  const card = await buildScorecard(matchId, cycle);
  const inn = card.innings.find((i) => i.innings === inningsNo);
  if (!inn) return null;
  let summary = deterministicSummary(inn, result);
  if (enabled()) {
    try {
      const facts = { innings: inn, result };
      const raw = await llm({ system: SYSTEM, prompt: `FACTS:\n${JSON.stringify(facts)}`, json: true, maxTokens: 300, temperature: 0.5 });
      const out = parseJsonLoose(raw);
      const text = [out.headline, ...(out.highlights || [])].join(' ');
      if (typeof out.headline === 'string' && Array.isArray(out.highlights) && out.highlights.length === 3
        && out.highlights.every((h) => typeof h === 'string') && verifyNumbers(text, facts).ok) {
        summary = { headline: out.headline, highlights: out.highlights, source: 'ai' };
      }
    } catch (err) {
      logger.debug('innings summary: AI failed, using template', { error: err.message });
    }
  }
  await saveSummary(matchId, inningsNo, summary);
  return { innings: inningsNo, inningsOfCycle: inn.inningsOfCycle, battingTeam: inn.battingTeam, runs: inn.runs, wickets: inn.wickets, overs: inn.overs, ...summary };
}
