import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAsync } from '../hooks/useAsync.js';
import LiveBadge from '../components/LiveBadge.jsx';
import {
  LoadingBlock,
  ErrorState,
  EmptyState,
} from '../components/States.jsx';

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

const FILTERS = [
  { id: 'all', label: 'All Matches' },
  { id: 'live', label: 'Live' },
  { id: 'scheduled', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'paused', label: 'Paused' },
];

const FEATURES = [
  {
    number: '01',
    title: 'Real-time Scores',
    description: 'Follow every delivery with instant live score updates.',
    color: 'text-emerald-400',
  },
  {
    number: '02',
    title: 'Ask the Match AI',
    description: 'Get intelligent answers grounded in actual match statistics.',
    color: 'text-blue-400',
  },
  {
    number: '03',
    title: 'Predict and Compete',
    description: 'Predict the next over, earn points and climb the leaderboard.',
    color: 'text-amber-400',
  },
  {
    number: '04',
    title: 'Live Fan Community',
    description: 'Connect with cricket fans through moderated real-time chat.',
    color: 'text-purple-400',
  },
];

function TeamLogo({ name = '', large = false }) {
  const branding = TEAM_BRANDING[name] || {
    short: name.split(/\s+/)
      .map((word) => word[0] || '')
      .join('')
      .slice(0, 3)
      .toUpperCase() || 'TBD',
    color: '#94a3b8',
  };

  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div
      className={`flex shrink-0 items-center justify-center
        overflow-hidden rounded-2xl border
        transition-transform duration-300
        group-hover:scale-105
        ${large ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-12 w-12'}`}
      style={{
        color: branding.color,
        backgroundColor: `${branding.color}18`,
        borderColor: `${branding.color}40`,
      }}
    >
      {branding.logo && !imageFailed ? (
        <img
          src={branding.logo}
          alt=""
          className="h-full w-full object-contain p-2"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span className={large ? 'text-3xl font-black' : 'text-sm font-bold'}>
          {branding.short}
        </span>
      )}
    </div>
  );
}

function getMatchStatus(match) {
  if (match.status === 'completed') return 'completed';
  if (match.status === 'scheduled') return 'scheduled';

  if (match.status === 'live' && match.simEnabled) {
    return 'live';
  }

  return 'paused';
}

function MatchStatus({ match }) {
  const status = getMatchStatus(match);

  if (status === 'live') {
    return <LiveBadge live />;
  }

  const styles = {
    scheduled: 'bg-blue-500/10 text-blue-300',
    completed: 'bg-emerald-500/10 text-emerald-300',
    paused: 'bg-amber-500/10 text-amber-300',
  };

  const labels = {
    scheduled: 'Upcoming',
    completed: 'Completed',
    paused: 'Paused',
  };

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-bold uppercase
        ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

function TeamScore({ match, team }) {
  const current = match.current;

  const isBatting = current?.battingTeam === team;

  const firstInnings =
    match.firstInnings?.battingTeam === team
      ? match.firstInnings
      : null;

  const score = isBatting ? current : firstInnings;

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <TeamLogo key={team} name={team} />

        <div className="min-w-0">
          <p className="font-semibold text-white">
            {team}
          </p>

          {isBatting && getMatchStatus(match) === 'live' && (
            <p className="text-xs text-emerald-400">
              Batting
            </p>
          )}
        </div>
      </div>

      {score && getMatchStatus(match) !== 'scheduled' ? (
        <div className="shrink-0 text-right">
          <p className="text-2xl font-extrabold text-white">
            {score.runs}/{score.wickets}
          </p>

          <p className="text-xs text-slate-400">
            {score.overs} overs
          </p>
        </div>
      ) : (
        <span className="text-sm text-slate-400">
          Pending
        </span>
      )}
    </div>
  );
}

function FeaturedMatch({ match }) {
  const current = match.current;

  return (
    <article
      className="group min-w-0 rounded-[24px]
        border border-white/10 bg-[#08111f]/90
        p-5 shadow-2xl backdrop-blur-md sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <MatchStatus match={match} />

        <span className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Featured Match
        </span>
      </div>

      <div className="mt-5 text-center">
        <h2 className="font-bold text-white">
          {match.title}
        </h2>

        <p className="mt-1 text-xs text-slate-400">
          {match.venue || 'Venue unavailable'}
          {' | '}
          {match.oversPerInnings} overs per side
        </p>
      </div>

      <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-start gap-2">
        {[match.teamA, match.teamB].map((team, index) => (
          <div
            key={team}
            className={`flex min-w-0 flex-col items-center text-center
              ${index === 1 ? 'col-start-3 row-start-1' : ''}`}
          >
            <TeamLogo name={team} large />

            <p className="mt-3 text-sm font-semibold text-white">
              {team}
            </p>

            {current?.battingTeam === team && (
              <span className="mt-1 text-xs text-emerald-400">
                Batting
              </span>
            )}
          </div>
        ))}

        <span className="col-start-2 row-start-1 mt-7 text-sm font-bold text-slate-400">
          VS
        </span>
      </div>

      {current ? (
        <>
          <div className="mt-7 text-center">
            <p className="text-xs uppercase tracking-widest text-slate-400">
              {current.battingTeam}
            </p>

            <p
              key={match.lastSeq}
              className="animate-score-update mt-2 text-6xl
                font-extrabold tracking-tight text-white tabular-nums"
            >
              {current.runs}
              <span className="text-slate-500">
                /{current.wickets}
              </span>
            </p>

            <p className="mt-2 text-sm text-slate-400">
              {current.overs} / {match.oversPerInnings} overs
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
              <p className="text-[10px] uppercase text-slate-400">
                Run Rate
              </p>
              <p className="mt-1 font-bold text-emerald-400">
                {Number(current.runRate).toFixed(2)}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
              <p className="text-[10px] uppercase text-slate-400">
                Wickets
              </p>
              <p className="mt-1 font-bold text-white">
                {current.wickets}
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
              <p className="text-[10px] uppercase text-slate-400">
                Target
              </p>
              <p className="mt-1 font-bold text-amber-400">
                {current.target ?? 'N/A'}
              </p>
            </div>
          </div>
        </>
      ) : (
        <p className="mt-6 text-center text-slate-400">
          Waiting for match data
        </p>
      )}

      <Link
        to={`/match/${match.id}`}
        className="btn-primary mt-6 w-full"
      >
        Open Live Match Centre
      </Link>
    </article>
  );
}

function HeroSection({ featuredMatch }) {
  return (
    <section
      className="relative isolate overflow-hidden rounded-[24px]
        border border-white/10 bg-[#0b1220] shadow-2xl"
      aria-labelledby="hero-title"
    >
      <div
        className="pointer-events-none absolute inset-0
          -z-10 bg-cover bg-center"
        style={{
          backgroundImage: `
            linear-gradient(
              90deg,
              rgba(5, 8, 16, 0.94),
              rgba(5, 8, 16, 0.62),
              rgba(5, 8, 16, 0.15)
            ),
            url('/images/stadium-hero.png')
          `,
        }}
        aria-hidden="true"
      />

      <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-2 lg:p-12">
        <div>
          <div
            className="mb-6 inline-flex items-center gap-2
              rounded-full border border-emerald-500/30
              bg-emerald-500/10 px-3 py-2
              text-xs font-bold text-emerald-300"
          >
            <span className="live-dot" aria-hidden="true" />
            AI-POWERED CRICKET
          </div>

          <h1
            id="hero-title"
            className="text-4xl font-extrabold
              leading-tight tracking-tight text-white
              sm:text-5xl xl:text-6xl"
          >
            Cricket.
            <br />
            <span className="gradient-text">
              Beyond the score.
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
            Every ball. Every moment. Experience live cricket
            with intelligent match insights, real-time commentary,
            predictions and passionate fans.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to={`/match/${featuredMatch?.id || 'demo'}`}
              className="btn-primary btn-lg"
            >
              Watch Live Match
            </Link>

            <a href="#matches" className="btn-ghost btn-lg">
              Explore Matches
            </a>
          </div>

          <div className="mt-7 flex flex-wrap gap-4 text-xs text-slate-300">
            <span>Live ball-by-ball</span>
            <span className="text-emerald-400">|</span>
            <span>AI match insights</span>
            <span className="text-emerald-400">|</span>
            <span>Fan predictions</span>
          </div>
        </div>

        {featuredMatch && (
          <FeaturedMatch match={featuredMatch} />
        )}
      </div>
    </section>
  );
}

function MatchCard({ match }) {
  const status = getMatchStatus(match);

  return (
    <article className="card card-hover group flex min-w-0 flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 p-4">
        <MatchStatus match={match} />

        <span className="text-xs text-slate-400">
          {match.oversPerInnings} overs
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-5 p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {match.title}
        </h3>

        <TeamScore match={match} team={match.teamA} />

        <TeamScore match={match} team={match.teamB} />

        <div className="rounded-xl bg-black/20 p-3">
          <p className="text-xs text-slate-400">
            {match.venue || 'Venue unavailable'}
          </p>

          {match.current?.target != null && (
            <p className="mt-2 text-sm text-amber-400">
              Target: {match.current.target}
            </p>
          )}

          {match.lastResult && (
            <p className="mt-2 text-xs text-emerald-300">
              {status === 'completed' ? 'Result' : 'Previous result'}:
              {' '}{match.lastResult}
            </p>
          )}
        </div>

        <Link
          to={`/match/${match.id}`}
          className="btn-outline mt-auto w-full"
          aria-label={`Open match centre for ${match.title}`}
        >
          {status === 'live' ? 'View Live Match' : 'Match Details'}
        </Link>
      </div>
    </article>
  );
}

function PlatformFeatures() {
  return (
    <section className="py-5" aria-labelledby="features-heading">
      <div className="mb-7 text-center">
        <p className="eyebrow">Built for Cricket Fans</p>

        <h2
          id="features-heading"
          className="mt-3 text-3xl font-extrabold text-white sm:text-4xl"
        >
          More than just live scores.
        </h2>

        <p className="mt-3 text-slate-400">
          Everything you need to experience the match.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((feature) => (
          <article key={feature.title} className="card card-hover p-5">
            <span className={`text-3xl font-black ${feature.color}`}>
              {feature.number}
            </span>

            <h3 className="mt-4 text-lg font-bold text-white">
              {feature.title}
            </h3>

            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              {feature.description}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  const [activeFilter, setActiveFilter] = useState('all');

  const { data, error, loading, reload } = useAsync(
    (signal) => api.matches({ signal }),
    [],
    { intervalMs: 5000 },
  );

  const matches = data?.matches || [];

  const liveMatches = matches.filter(
    (match) => getMatchStatus(match) === 'live',
  );

  const featuredMatch =
    liveMatches.find((match) => match.id === 'demo') ||
    liveMatches[0] ||
    null;

  const filteredMatches =
    activeFilter === 'all'
      ? matches
      : matches.filter(
          (match) => getMatchStatus(match) === activeFilter,
        );

  return (
    <div className="animate-page-enter space-y-10 pb-8">
      <HeroSection featuredMatch={featuredMatch} />

      <section
        id="matches"
        aria-labelledby="matches-heading"
        className="scroll-mt-24 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="eyebrow">Match Centre</p>

            <h2
              id="matches-heading"
              className="mt-2 text-3xl font-extrabold text-white"
            >
              Explore Matches
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Follow your favourite cricket teams.
            </p>
          </div>

          {data && (
            <span className="badge-live" role="status">
              {liveMatches.length} Live
              {liveMatches.length === 1 ? ' Match' : ' Matches'}
            </span>
          )}
        </div>

        <div
          className="flex gap-2 overflow-x-auto rounded-2xl
            border border-white/10 bg-white/[0.02] p-2"
          role="group"
          aria-label="Filter matches"
        >
          {FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              aria-pressed={activeFilter === filter.id}
              onClick={() => setActiveFilter(filter.id)}
              className={`shrink-0 whitespace-nowrap rounded-xl
                px-4 py-2.5 text-sm font-semibold transition-colors
                ${
                  activeFilter === filter.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
            >
              {filter.label}

              {filter.id === 'live' && (
                <span className="ml-2">
                  ({liveMatches.length})
                </span>
              )}
            </button>
          ))}
        </div>

        {loading && !data ? (
          <div className="card card-pad">
            <LoadingBlock label="Loading matches" />
          </div>
        ) : error && !data ? (
          <ErrorState
            error={error}
            onRetry={reload}
            title="Could not load matches"
          />
        ) : (
          <>
            {error && (
              <div className="error-state" role="alert">
                Live refresh is unavailable.
                Showing the last received match data.

                <button
                  type="button"
                  className="btn-ghost ml-3"
                  onClick={reload}
                >
                  Retry
                </button>
              </div>
            )}

            {filteredMatches.length === 0 ? (
              <div className="card card-pad">
                <EmptyState title="No matches available">
                  No matches are available in this category.

                  <div className="mt-4">
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => setActiveFilter('all')}
                    >
                      View All Matches
                    </button>
                  </div>
                </EmptyState>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMatches.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <PlatformFeatures />

      <section
        className="rounded-[24px] border border-emerald-500/20
          bg-gradient-to-br from-emerald-950/60
          via-[#0b1220] to-blue-950/30
          p-8 text-center sm:p-12"
      >
        <p className="eyebrow">Your Front-Row Seat</p>

        <h2 className="mt-3 text-3xl font-extrabold text-white">
          Don't miss a single ball.
        </h2>

        <p className="mx-auto mt-4 max-w-xl text-slate-300">
          Watch live scores, make predictions, ask questions
          and connect with cricket fans.
        </p>

        <Link
          to={`/match/${featuredMatch?.id || 'demo'}`}
          className="btn-primary btn-lg mt-7"
        >
          Enter Match Centre
        </Link>
      </section>

      <p className="text-center text-xs text-slate-400">
        Krikbuzz Live uses simulated cricket matches
        and fictional teams and players.
      </p>
    </div>
  );
}