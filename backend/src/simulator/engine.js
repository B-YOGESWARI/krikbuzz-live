/**
 * Pure, deterministic cricket ball engine. No I/O.
 * State is a plain JSON object (persisted in matches.state) that includes the
 * RNG state, so a restarted server continues the exact same sequence.
 *
 * Conventions
 *  - innings: monotonically increasing per match id (1, 2, 3, 4, ...). Each
 *    "cycle" (one complete match) has inningsOfCycle 1 and 2. The demo match
 *    loops forever, so innings keeps growing and never collides.
 *  - over: 0-based index of the over (ball "3.4" has over = 3).
 *  - Overs shown to humans are calculated from LEGAL balls only.
 */

export const BUCKETS = ['0-5', '6-10', '11+'];

export function bucketOf(runs) {
  if (!Number.isInteger(runs) || runs < 0) throw new RangeError('runs must be a non-negative integer');
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function predictionPoints(predicted, actual) {
  const a = BUCKETS.indexOf(predicted);
  const b = BUCKETS.indexOf(actual);
  if (a < 0 || b < 0) throw new RangeError('unknown bucket');
  const d = Math.abs(a - b);
  if (d === 0) return 10;
  if (d === 1) return 3;
  return 0;
}

export function adjacentBuckets(bucket) {
  const i = BUCKETS.indexOf(bucket);
  return BUCKETS.filter((_, j) => Math.abs(i - j) === 1);
}

export const formatOvers = (legalBalls) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
const round2 = (n) => Math.round(n * 100) / 100;
export const runRate = (runs, legalBalls) => (legalBalls > 0 ? round2((runs * 6) / legalBalls) : 0);

const OUTCOMES = [
  ['dot', 0.33], ['1', 0.3], ['2', 0.08], ['3', 0.01], ['4', 0.11], ['6', 0.05], ['W', 0.05],
  ['wide', 0.035], ['noball', 0.01], ['bye', 0.01], ['legbye', 0.015],
];
const WICKET_KINDS = [['bowled', 0.25], ['caught', 0.45], ['lbw', 0.15], ['run out', 0.1], ['stumped', 0.05]];
const WIDE_EXTRAS = [[1, 0.9], [2, 0.05], [5, 0.05]];
const NOBALL_BAT = [[0, 0.4], [1, 0.3], [2, 0.1], [4, 0.15], [6, 0.05]];
const BYE_EXTRAS = [[1, 0.7], [2, 0.15], [4, 0.15]];

// mulberry32 - small, fast, seedable PRNG; state lives in s.rng (uint32)
function rand(s) {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pick(s, table) {
  const total = table.reduce((a, [, w]) => a + w, 0);
  let r = rand(s) * total;
  for (const [value, weight] of table) {
    r -= weight;
    if (r < 0) return value;
  }
  return table[table.length - 1][0];
}

function freshInnings(p) {
  return {
    version: 1,
    rng: p.rng >>> 0,
    cycle: p.cycle,
    inningsNo: p.inningsNo,
    inningsOfCycle: p.inningsOfCycle,
    battingTeam: p.battingTeam,
    bowlingTeam: p.bowlingTeam,
    target: p.target ?? null,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: 0,
    fours: 0,
    sixes: 0,
    currentOverRuns: 0,
    striker: 0,
    nonStriker: 1,
    nextBatter: 2,
    batters: {},
    bowlers: {},
    lastBowler: null,
    firstInnings: p.firstInnings ?? null,
    lastResult: p.lastResult ?? null,
    lastBall: p.lastBall ?? null,
  };
}

export function createMatchState({ teamA, teamB, seed }) {
  const rngSeed = Number.isInteger(seed) ? seed : Math.floor(Math.random() * 2 ** 32);
  return freshInnings({ rng: rngSeed, cycle: 1, inningsNo: 1, inningsOfCycle: 1, battingTeam: teamA, bowlingTeam: teamB });
}

/** Next over open for predictions, or null (last over of an innings in progress). */
export function nextOpenOver(state, oversPerInnings) {
  const lb = state.lastBall;
  if (!lb || lb.innings !== state.inningsNo) return { innings: state.inningsNo, over: 0 };
  const over = lb.over + 1;
  return over < oversPerInnings ? { innings: state.inningsNo, over } : null;
}

/** An over is open for predictions until its first delivery is bowled. */
export function isOverOpen(state, oversPerInnings, innings, over) {
  if (innings !== state.inningsNo) return false;
  if (!Number.isInteger(over) || over < 0 || over >= oversPerInnings) return false;
  const lb = state.lastBall;
  if (!lb || lb.innings !== innings) return true;
  return over > lb.over;
}

function ensureBatter(s, name) {
  if (!s.batters[name]) s.batters[name] = { runs: 0, balls: 0, fours: 0, sixes: 0, out: false, howOut: null };
  return s.batters[name];
}
function ensureBowler(s, name) {
  if (!s.bowlers[name]) s.bowlers[name] = { balls: 0, runs: 0, wickets: 0 };
  return s.bowlers[name];
}
function dismissal(kind, bowler) {
  switch (kind) {
    case 'bowled': return `b ${bowler}`;
    case 'caught': return `caught, b ${bowler}`;
    case 'lbw': return `lbw b ${bowler}`;
    case 'stumped': return `st b ${bowler}`;
    default: return 'run out';
  }
}

function batterLine(s, name, onStrike) {
  const b = s.batters[name] || { runs: 0, balls: 0, fours: 0, sixes: 0 };
  return { name, runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes, strikeRate: b.balls ? round2((b.runs * 100) / b.balls) : 0, onStrike };
}

export function snapshot(s, oversPerInnings, lineup, bowlerName) {
  const maxBalls = oversPerInnings * 6;
  const batters = [];
  const strikerName = lineup[s.striker];
  const nonStrikerName = lineup[s.nonStriker];
  if (strikerName && !s.batters[strikerName]?.out) batters.push(batterLine(s, strikerName, true));
  if (nonStrikerName && !s.batters[nonStrikerName]?.out) batters.push(batterLine(s, nonStrikerName, false));
  const bw = bowlerName ? s.bowlers[bowlerName] : null;
  const requiredRuns = s.target != null ? Math.max(0, s.target - s.runs) : null;
  const ballsRemaining = Math.max(0, maxBalls - s.legalBalls);
  return {
    runs: s.runs,
    wickets: s.wickets,
    legalBalls: s.legalBalls,
    overs: formatOvers(s.legalBalls),
    runRate: runRate(s.runs, s.legalBalls),
    extras: s.extras,
    fours: s.fours,
    sixes: s.sixes,
    target: s.target,
    requiredRuns,
    ballsRemaining,
    requiredRunRate: requiredRuns != null && ballsRemaining > 0 ? round2((requiredRuns * 6) / ballsRemaining) : null,
    batters,
    bowler: bw
      ? { name: bowlerName, overs: formatOvers(bw.balls), runs: bw.runs, wickets: bw.wickets, economy: runRate(bw.runs, bw.balls) }
      : null,
  };
}

/**
 * Simulate one delivery.
 * @returns {{ ball: object, state: object, events: object }}
 */
export function nextBall(state, { oversPerInnings, lineups }) {
  const s = structuredClone(state);
  const bat = lineups[s.battingTeam];
  const bowl = lineups[s.bowlingTeam];
  if (!bat || !bowl || bat.length < 11 || bowl.length < 11) throw new Error('lineups must contain 11 players per team');

  const legalBefore = s.legalBalls;
  const over = Math.floor(legalBefore / 6);
  const bowlers = bowl.slice(-5);
  const bowler = bowlers[over % bowlers.length]; // never the same bowler in consecutive overs
  const batter = bat[s.striker];
  const nonStriker = bat[s.nonStriker];

  let runsBat = 0;
  let extras = 0;
  let extraType = null;
  let isLegal = true;
  let isWicket = false;
  let wicketKind = null;
  let playerOut = null;

  const outcome = pick(s, OUTCOMES);
  switch (outcome) {
    case 'dot':
      break;
    case 'W':
      isWicket = true;
      wicketKind = pick(s, WICKET_KINDS);
      playerOut = batter;
      break;
    case 'wide':
      extraType = 'wide';
      extras = pick(s, WIDE_EXTRAS);
      isLegal = false;
      break;
    case 'noball':
      extraType = 'noball';
      extras = 1;
      runsBat = pick(s, NOBALL_BAT);
      isLegal = false;
      break;
    case 'bye':
    case 'legbye':
      extraType = outcome;
      extras = pick(s, BYE_EXTRAS);
      break;
    default:
      runsBat = Number(outcome);
  }

  const totalRuns = runsBat + extras;
  s.runs += totalRuns;
  s.extras += extras;
  s.currentOverRuns += totalRuns;

  const b = ensureBatter(s, batter);
  ensureBatter(s, nonStriker);
  if (extraType !== 'wide') b.balls += 1;
  b.runs += runsBat;
  if (runsBat === 4) { b.fours += 1; s.fours += 1; }
  if (runsBat === 6) { b.sixes += 1; s.sixes += 1; }

  const bw = ensureBowler(s, bowler);
  if (isLegal) bw.balls += 1;
  bw.runs += runsBat + (extraType === 'wide' || extraType === 'noball' ? extras : 0);
  if (isWicket && wicketKind !== 'run out') bw.wickets += 1;
  s.lastBowler = bowler;

  if (isLegal) s.legalBalls += 1;

  if (isWicket) {
    s.wickets += 1;
    b.out = true;
    b.howOut = dismissal(wicketKind, bowler);
  }

  const maxBalls = oversPerInnings * 6;
  const inningsOver = s.wickets >= 10 || s.legalBalls >= maxBalls || (s.target != null && s.runs >= s.target);

  // Strike rotation
  if (isWicket) {
    if (s.wickets < 10) {
      s.striker = s.nextBatter; // new batter takes strike
      s.nextBatter += 1;
      ensureBatter(s, bat[s.striker]);
    }
  } else {
    const ran = extraType === 'bye' || extraType === 'legbye' ? extras : extraType === 'wide' ? extras - 1 : runsBat;
    if (ran % 2 === 1) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
  }
  const overEndsHere = isLegal && s.legalBalls % 6 === 0;
  if (overEndsHere && !inningsOver) [s.striker, s.nonStriker] = [s.nonStriker, s.striker];

  const ballInOver = (legalBefore % 6) + 1;
  const ball = {
    type: 'ball',
    cycle: s.cycle,
    innings: s.inningsNo,
    inningsOfCycle: s.inningsOfCycle,
    over,
    ballInOver,
    label: `${over}.${ballInOver}`,
    battingTeam: s.battingTeam,
    bowlingTeam: s.bowlingTeam,
    batter,
    nonStriker,
    bowler,
    runsBat,
    extras,
    extraType,
    totalRuns,
    isLegal,
    isWicket,
    wicketKind,
    playerOut,
    isBoundary: runsBat === 4 || runsBat === 6,
    score: snapshot(s, oversPerInnings, bat, bowler),
  };

  const events = { overCompleted: null, inningsEnded: null, matchEnded: null };
  if (overEndsHere || inningsOver) {
    events.overCompleted = { innings: s.inningsNo, over, runs: s.currentOverRuns };
    s.currentOverRuns = 0;
  }

  let next = s;
  if (inningsOver) {
    const summary = {
      innings: s.inningsNo,
      cycle: s.cycle,
      inningsOfCycle: s.inningsOfCycle,
      battingTeam: s.battingTeam,
      bowlingTeam: s.bowlingTeam,
      runs: s.runs,
      wickets: s.wickets,
      legalBalls: s.legalBalls,
      overs: formatOvers(s.legalBalls),
      target: s.target,
    };
    events.inningsEnded = summary;
    const lastBall = { innings: s.inningsNo, over };
    if (s.inningsOfCycle === 1) {
      next = freshInnings({
        rng: s.rng, cycle: s.cycle, inningsNo: s.inningsNo + 1, inningsOfCycle: 2,
        battingTeam: s.bowlingTeam, bowlingTeam: s.battingTeam, target: s.runs + 1,
        firstInnings: summary, lastResult: s.lastResult, lastBall,
      });
    } else {
      let result;
      let winner = null;
      if (s.runs >= s.target) {
        winner = s.battingTeam;
        const w = 10 - s.wickets;
        result = `${s.battingTeam} won by ${w} wicket${w === 1 ? '' : 's'}`;
      } else if (s.runs === s.target - 1) {
        result = 'Match tied';
      } else {
        winner = s.bowlingTeam;
        const r = s.target - 1 - s.runs;
        result = `${s.bowlingTeam} won by ${r} run${r === 1 ? '' : 's'}`;
      }
      events.matchEnded = { cycle: s.cycle, result, winner };
      next = freshInnings({
        rng: s.rng, cycle: s.cycle + 1, inningsNo: s.inningsNo + 1, inningsOfCycle: 1,
        battingTeam: s.battingTeam, bowlingTeam: s.bowlingTeam, // chasing side bats first next time
        lastResult: result, lastBall,
      });
    }
  } else {
    s.lastBall = { innings: s.inningsNo, over };
  }

  ball.inningsEnded = Boolean(events.inningsEnded);
  ball.matchResult = events.matchEnded ? events.matchEnded.result : null;
  ball.next = nextOpenOver(next, oversPerInnings);
  return { ball, state: next, events };
}
