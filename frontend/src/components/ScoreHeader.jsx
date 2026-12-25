import { useState } from 'react';
import LiveBadge from './LiveBadge.jsx';
import ConnectionPill from './ConnectionPill.jsx';
import { scoreText } from '../utils/cricket.js';

const TEAM_BRANDING = {
  'Hyderabad Hawks': {
    short: 'HYD',
    logo: '/images/hyderabad-hawks.png',
    color: '#f97316',
  },
  'Mumbai Mavericks': {
    short: 'MUM',
    logo: '/images/mumbai-mavericks.png',
    color: '#60a5fa',
  },
  'Bengaluru Blasters': {
    short: 'BLR',
    color: '#f87171',
  },
  'Delhi Dashers': {
    short: 'DEL',
    color: '#a78bfa',
  },
};

function TeamEmblem({ name, batting = false }) {
  const branding = TEAM_BRANDING[name] || {
    short: (name || 'TBD')
      .split(/\s+/)
      .map((word) => word[0] || '')
      .join('')
      .slice(0, 3)
      .toUpperCase(),
    color: '#94a3b8',
  };

  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <div
        className="relative flex h-20 w-20 items-center
          justify-center overflow-hidden rounded-2xl border
          shadow-xl transition-transform duration-300
          hover:scale-105 sm:h-28 sm:w-28 lg:h-32 lg:w-32"
        style={{
          borderColor: `${branding.color}60`,
          backgroundColor: `${branding.color}15`,
          boxShadow: `0 0 35px ${branding.color}20`,
        }}
      >
        {branding.logo && !imageFailed ? (
          <img
            src={branding.logo}
            alt=""
            className="h-full w-full object-contain p-3"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span
            className="text-3xl font-black"
            style={{ color: branding.color }}
          >
            {branding.short}
          </span>
        )}
      </div>

      <span
        className={`mt-3 rounded-full border px-3 py-1
          text-[10px] font-bold uppercase tracking-wider
          ${
            batting
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-blue-500/30 bg-blue-500/10 text-blue-300'
          }`}
      >
        {batting ? 'Batting' : 'Bowling'}
      </span>

      <p className="mt-2 break-words text-sm font-bold text-white sm:text-lg lg:text-xl">
        {name || 'Waiting for team'}
      </p>
    </div>
  );
}

function DeliveryMoment({ ball }) {
  if (!ball) {
    return (
      <span className="text-sm font-semibold text-slate-400">
        Waiting for ball
      </span>
    );
  }

  let text;
  let styles;
  let animation = 'animate-pop';

  const totalRuns =
    ball.totalRuns ??
    ball.runsTotal ??
    ((ball.runsBat ?? 0) + (ball.extras ?? 0));

  if (ball.isWicket) {
    text = 'WICKET!';
    styles = 'bg-red-600 text-white';
    animation = 'animate-wicket';
  } else if (ball.runsBat === 6) {
    text = 'SIX!';
    styles = 'bg-purple-600 text-white';
    animation = 'animate-boundary';
  } else if (ball.runsBat === 4) {
    text = 'FOUR!';
    styles = 'bg-amber-400 text-slate-950';
    animation = 'animate-boundary';
  } else if (ball.extraType === 'wide') {
    text = `WIDE +${totalRuns}`;
    styles = 'bg-blue-500/20 text-blue-300';
  } else if (ball.extraType === 'noball') {
    text = `NO BALL +${totalRuns}`;
    styles = 'bg-blue-500/20 text-blue-300';
  } else if (ball.extraType === 'bye') {
    text = `${totalRuns} BYE${totalRuns === 1 ? '' : 'S'}`;
    styles = 'bg-slate-700 text-white';
  } else if (ball.extraType === 'legbye') {
    text = `${totalRuns} LEG BYE${totalRuns === 1 ? '' : 'S'}`;
    styles = 'bg-slate-700 text-white';
  } else if (totalRuns === 0) {
    text = 'DOT BALL';
    styles = 'bg-white/10 text-slate-200';
  } else {
    text = `${totalRuns} RUN${totalRuns === 1 ? '' : 'S'}`;
    styles = 'bg-emerald-500/15 text-emerald-300';
  }

  return (
    <span
      key={ball.seq}
      className={`${animation} ${styles}
        inline-flex items-center justify-center
        rounded-xl px-4 py-2 text-sm font-black
        tracking-wider shadow-lg`}
    >
      {text}
    </span>
  );
}

function MetricCard({ label, value, color = 'text-white', children }) {
  return (
    <div
      className="min-w-0 rounded-2xl border
        border-white/10 bg-[#0b1425]/80
        p-3 text-center backdrop-blur-sm sm:p-4"
    >
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 sm:text-xs">
        {label}
      </p>

      {children || (
        <p className={`mt-2 text-xl font-extrabold tabular-nums sm:text-2xl ${color}`}>
          {value}
        </p>
      )}
    </div>
  );
}

function InningsProgress({ legalBalls, totalOvers }) {
  const totalBalls = Number(totalOvers || 0) * 6;

  const completedBalls = Math.max(
    0,
    Math.min(Number(legalBalls || 0), totalBalls),
  );

  const remainingBalls = Math.max(
    0,
    totalBalls - completedBalls,
  );

  const progress =
    totalBalls > 0
      ? (completedBalls / totalBalls) * 100
      : 0;

  if (totalBalls <= 0) return null;

  return (
    <div className="mt-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold uppercase tracking-wider text-slate-300">
          Innings Progress
        </span>

        <span className="text-emerald-300">
          {completedBalls} / {totalBalls} legal balls
        </span>
      </div>

      <div
        className="h-2.5 overflow-hidden rounded-full bg-white/10"
        role="progressbar"
        aria-label="Innings progress"
        aria-valuemin={0}
        aria-valuemax={totalBalls}
        aria-valuenow={completedBalls}
      >
        <div
          className="h-full rounded-full
            bg-gradient-to-r from-emerald-600
            via-emerald-400 to-teal-300
            transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-2 flex justify-between text-[11px] text-slate-400">
        <span>{Math.round(progress)}% of allotted balls</span>
        <span>{remainingBalls} balls remaining</span>
      </div>
    </div>
  );
}

export default function ScoreHeader({
  match,
  latest,
  status,
  alerts,
  firstInnings,
}) {
  const s = latest?.score ?? match?.current;

  const batting =
    latest?.battingTeam ??
    match?.current?.battingTeam;

  const bowling =
    latest?.bowlingTeam ??
    match?.current?.bowlingTeam;

  const runs = s?.runs ?? 0;
  const wkts = s?.wickets ?? 0;
  const overs = s?.overs ?? '0.0';
  const rr = s?.runRate ?? 0;
  const target = s?.target;
  const legalBalls = s?.legalBalls ?? 0;
  const totalOvers = match?.oversPerInnings ?? 0;

  const innings =
    latest?.inningsOfCycle ??
    match?.current?.inningsOfCycle;

  const first = innings === 2 ? firstInnings : null;

  const requiredRuns =
    target != null
      ? Math.max(0, target - runs)
      : null;

  const ballsRemaining =
    s?.ballsRemaining ??
    Math.max(0, totalOvers * 6 - legalBalls);

  const requiredRate =
    s?.requiredRunRate ??
    (
      requiredRuns != null && ballsRemaining > 0
        ? (requiredRuns * 6) / ballsRemaining
        : null
    );

  const inningsEnded = Boolean(
    latest?.inningsEnded || latest?.matchResult
  );

  const isLive =
    match?.status === 'live' &&
    match?.simEnabled !== false;

  return (
    <section
      className="relative isolate overflow-hidden rounded-[28px]
        border border-white/10 bg-[#07111f]
        shadow-2xl shadow-black/40"
      aria-labelledby="score-heading"
    >
      <div
        className="pointer-events-none absolute inset-0
          -z-10 bg-cover bg-center"
        style={{
          backgroundImage: `
            linear-gradient(
              180deg,
              rgba(5, 8, 16, 0.91),
              rgba(5, 8, 16, 0.66),
              rgba(5, 8, 16, 0.96)
            ),
            url('/images/stadium-hero.png')
          `,
        }}
        aria-hidden="true"
      />

      <div
        className="pointer-events-none absolute inset-x-0 top-0
          h-px bg-gradient-to-r from-transparent
          via-emerald-400/70 to-transparent"
        aria-hidden="true"
      />

      <div className="relative p-4 sm:p-7 lg:p-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {match?.status === 'completed' ? (
              <span className="badge-success">Completed</span>
            ) : match?.status === 'scheduled' ? (
              <span className="badge">Upcoming</span>
            ) : (
              <LiveBadge live={isLive} />
            )}

            <ConnectionPill status={status} />

            <span
              className="rounded-full border border-white/10
                bg-white/5 px-3 py-1 text-[11px]
                font-semibold text-slate-300"
            >
              {match?.id === 'demo'
                ? 'Simulation'
                : 'Match Centre'}
            </span>
          </div>

          {alerts?.supported && (
            <button
              type="button"
              onClick={alerts.toggle}
              aria-pressed={alerts.enabled}
              className={`rounded-xl border px-3 py-2
                text-xs font-semibold transition
                ${
                  alerts.enabled
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
            >
              {alerts.enabled
                ? 'Wicket Alerts On'
                : 'Enable Wicket Alerts'}
            </button>
          )}
        </div>

        <div className="mt-6 text-center">
          <p className="eyebrow">
            Krikbuzz Live Match Centre
          </p>

          <h1
            id="score-heading"
            className="mt-2 text-lg font-extrabold text-white sm:text-2xl"
          >
            {match?.title || 'Live Cricket'}
          </h1>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
            {match?.venue && (
              <span>{match.venue}</span>
            )}

            {totalOvers > 0 && (
              <span>{totalOvers} overs per side</span>
            )}

            {innings != null && (
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-slate-200">
                Innings {innings}
              </span>
            )}
          </div>
        </div>

        <div
          className="mt-8 grid grid-cols-2 items-center
            gap-4 sm:grid-cols-[1fr_auto_1fr] sm:gap-8"
        >
          <div className="col-start-1 row-start-1">
            <TeamEmblem
              key={batting}
              name={batting}
              batting
            />
          </div>

          <div className="col-span-2 row-start-2 text-center sm:col-span-1 sm:col-start-2 sm:row-start-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300">
              Current Score
            </p>

            <div
              key={latest?.seq}
              className="animate-score-update mt-2
                font-display text-6xl font-black
                leading-none tracking-tight text-white
                tabular-nums sm:text-7xl lg:text-8xl"
            >
              {runs}
              <span className="text-slate-400">/{wkts}</span>
            </div>

            <p className="mt-3 text-sm font-semibold text-slate-300">
              {overs} / {totalOvers || '-'} overs
            </p>

            {target != null && (
              <p className="mt-2 text-xs font-semibold text-amber-300">
                Target: {target}
              </p>
            )}
          </div>

          <div className="col-start-2 row-start-1 sm:col-start-3">
            <TeamEmblem
              key={bowling}
              name={bowling}
            />
          </div>
        </div>

        {totalOvers > 0 && (
          <div className="mx-auto max-w-3xl">
            <InningsProgress
              legalBalls={legalBalls}
              totalOvers={totalOvers}
            />
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricCard
            label="Current Run Rate"
            value={Number(rr).toFixed(2)}
            color="text-emerald-400"
          />

          <MetricCard
            label="Wickets"
            value={`${wkts}/10`}
          />

          <MetricCard
            label="Required Run Rate"
            value={
              requiredRate != null && !inningsEnded
                ? Number(requiredRate).toFixed(2)
                : '-'
            }
            color="text-amber-300"
          />

          <MetricCard label="Latest Delivery">
            <div className="mt-2 flex min-h-8 items-center justify-center">
              <DeliveryMoment ball={latest} />
            </div>
          </MetricCard>
        </div>

        {(first || target != null || inningsEnded) && (
          <div
            className="mt-5 rounded-2xl border
              border-emerald-500/20 bg-[#081322]/90
              p-4 text-center sm:p-5"
          >
            {first && (
              <p className="text-sm text-slate-300">
                First innings: {first.battingTeam}
                {' '}{first.runs}/{first.wickets}
                {' '}({first.overs} ov)
              </p>
            )}

            {latest?.matchResult ? (
              <p className="mt-2 text-base font-bold text-emerald-300 sm:text-lg">
                {latest.matchResult}
              </p>
            ) : inningsEnded ? (
              <p className="mt-2 font-bold text-emerald-300">
                Innings completed
              </p>
            ) : target != null ? (
              <>
                <p className="mt-2 text-base font-extrabold text-amber-300 sm:text-lg">
                  {batting} need {requiredRuns} runs
                  from {ballsRemaining} balls
                </p>

                {requiredRate != null && (
                  <p className="mt-1 text-xs text-slate-300">
                    Required run rate:
                    {' '}{Number(requiredRate).toFixed(2)}
                  </p>
                )}
              </>
            ) : null}
          </div>
        )}

        {latest && (
          <div
            className="mt-4 flex flex-wrap items-center
              justify-center gap-x-3 gap-y-1
              text-xs text-slate-400"
          >
            <span>Delivery #{latest.seq}</span>

            {latest.bowler && latest.batter && (
              <span>
                {latest.bowler} to {latest.batter}
              </span>
            )}

            {latest.label && (
              <span>Ball {latest.label}</span>
            )}
          </div>
        )}

        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {s ? scoreText(s, batting) : ''}
        </p>
      </div>
    </section>
  );
}