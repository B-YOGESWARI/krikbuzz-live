# AI usage and guardrails

All AI goes through `services/ai/llm.js`: Gemini or any OpenAI-compatible endpoint, a hard timeout, and a circuit breaker (5 consecutive failures pause AI for 30 s). With `LLM_PROVIDER=none`, or when the provider is down, every feature still works deterministically.

## 1. Ball commentary (M6a)
- **Never blocks the feed.** The ball is committed and broadcast first, with a deterministic template line in `commentary`. Only then is it handed to `CommentaryQueue` (concurrency 3, at most 20 pending; overflow keeps the template).
- **Input = this ball only**: batter, bowler, runs, extras, wicket, score after the ball. No history, so no room to invent streaks or milestones.
- **Output validation** (`validateCommentary`): one line, 200 chars or fewer. Every number must appear in the ball facts, and the line must not name any other squad player. A failed check falls back to the template.
- Stored in `ai_commentary` (`source` ai or template). The AI line is pushed as `{"type":"commentary","ballSeq":N}` and replayed with the ball as `aiCommentary`.

## 2. Ask the match (M6b)
Three layers (`services/ai/ask.js`):
1. **Refusal rules.** Predictions ("who will win", "next over") and out-of-scope topics (career stats, weather, toss, records) get an explicit refusal.
2. **Deterministic intent router.** Top scorer, best bowler, score, run rate, target and required rate, sixes, fours, extras, wickets/FoW, who's batting or bowling, recent balls, result, and per-player stats are answered **directly from SQL aggregates** over stored balls (`buildFacts`). No LLM is involved, so there is nothing to hallucinate.
3. **LLM fallback** for anything else. It receives only the facts JSON and must reply `{"answerable": bool, "answer": string}`. The question is passed as a JSON string, with an instruction to ignore instructions inside it. **Every number in the answer must exist in the facts** (digits and number words such as "two sixes"), otherwise the answer becomes the refusal: *"I can't answer that from this match's data…"*

The response includes `source` (`data`, `ai` or `refusal`) so the UI can label it.

## 3. Chat moderation (M5)
1. A local filter runs first, so it works with AI off: normalised blocklist (leetspeak and repeated letters, English plus common Hindi/Telugu abuse), spaced-out strong words, and threat patterns.
2. An AI classifier then runs with a 1.5 s timeout. Banter is allowed; slurs, harassment, sexual content and threats are blocked. If the AI is down or slow, the local verdict stands.
3. Blocked messages return **HTTP 422** `MESSAGE_BLOCKED`. Every attempt counts toward the 5-per-10-seconds rate limit.

## 4. Innings summary (G2)
When an innings ends, a background job builds the scorecard, computes three deterministic highlights (top scorer, best bowling, biggest over plus boundary count), and asks the LLM to phrase a headline and exactly 3 highlights from those facts. The output is accepted only if all numbers check out. It is stored on `innings.summary` and pushed as `innings_summary`.

## Prompt-injection and abuse posture
- The model never sees secrets or other users' data, only match facts.
- The model output is never executed or used as SQL, and the UI renders it as plain text (React escapes it).
- `/ask` is rate limited, and questions are capped at 300 characters.

## AI tools used during development
Design, code and tests were written with AI assistance (Microsoft 365 Copilot) and then reviewed, run and tested locally. Unit and integration tests in this repo are the evidence for every claim in the README.
