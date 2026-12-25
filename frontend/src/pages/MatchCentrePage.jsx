import { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useMatchFeed } from '../hooks/useMatchFeed.js';
import { useWicketAlerts } from '../hooks/useWicketAlerts.js';
import { useMediaQuery } from '../hooks/useMediaQuery.js';
import ScoreHeader from '../components/ScoreHeader.jsx';
import CurrentPlayers from '../components/CurrentPlayers.jsx';
import ThisOver from '../components/ThisOver.jsx';
import BallFeed from '../components/BallFeed.jsx';
import OverChart from '../components/OverChart.jsx';
import Scorecard from '../components/Scorecard.jsx';
import PredictionPanel from '../components/PredictionPanel.jsx';
import Leaderboard from '../components/Leaderboard.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import AskPanel from '../components/AskPanel.jsx';
import InningsSummaryCard from '../components/InningsSummaryCard.jsx';
import Tabs, { TabPanel } from '../components/Tabs.jsx';
import { ErrorState } from '../components/States.jsx';

/* ---------- Small layout helpers (presentation only) ---------- */

function SectionHeading({ eyebrow, title }) {
  return (
    <div className="flex items-center gap-3 px-1">
      <span className="h-6 w-1 rounded-full bg-gradient-to-b from-emerald-400 to-blue-500" aria-hidden="true" />
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">{eyebrow}</p>
        <h2 className="text-base font-bold text-white">{title}</h2>
      </div>
    </div>
  );
}

function MatchCentreSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading match centre">
      <div className="card overflow-hidden p-6 sm:p-8">
        <div className="mx-auto skeleton-title max-w-xs" />
        <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-6">
          <div className="mx-auto h-24 w-24 skeleton rounded-2xl" />
          <div className="h-20 w-40 skeleton rounded-xl" />
          <div className="mx-auto h-24 w-24 skeleton rounded-2xl" />
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 skeleton rounded-2xl" />)}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
        <div className="space-y-4 lg:col-span-5">
          <div className="h-12 skeleton rounded-2xl" />
          <div className="skeleton-card" />
        </div>
      </div>
      <p className="sr-only" role="status">Loading match centre...</p>
    </div>
  );
}

/* ---------- Page ---------- */

export default function MatchCentrePage() {
  const { id } = useParams();
  const live = useMatchFeed(id);
  const alerts = useWicketAlerts(live.subscribe);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [tab, setTab] = useState('live');
  const [sideTab, setSideTab] = useState('predict');
  const { feed, latest, match } = live;

  const firstInnings = useMemo(() => {
    if (!latest) return match?.firstInnings ?? null;
    const b = [...feed.balls].reverse().find((x) => x.cycle === latest.cycle && x.inningsOfCycle === 1);
    if (!b) return match?.firstInnings ?? null;
    return { battingTeam: b.battingTeam, runs: b.score.runs, wickets: b.score.wickets, overs: b.score.overs };
  }, [feed.balls, latest, match]);

  if (live.loading) return <MatchCentreSkeleton />;

  if (live.error && !match) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-10 text-center animate-page-enter">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-3xl" aria-hidden="true">
          🏏
        </div>
        <h1 className="text-2xl font-extrabold text-white">We couldn&apos;t open this match</h1>
        <ErrorState error={live.error} onRetry={live.retry} title="Match centre unavailable" />
        <Link to="/" className="btn-ghost">Back to matches</Link>
      </div>
    );
  }

  const scorecardKey = `${latest?.innings}-${latest?.over}`;

  const liveColumn = (
    <div className="space-y-5">
      <InningsSummaryCard summaries={live.summaries} />

      <SectionHeading eyebrow="Live action" title="This over & players at the crease" />
      <div className="grid gap-4 md:grid-cols-2">
        <ThisOver balls={feed.balls} />
        <CurrentPlayers latest={latest} />
      </div>

      <SectionHeading eyebrow="Match analytics" title="Scoring trends" />
      <OverChart balls={feed.balls} />

      <SectionHeading eyebrow="Commentary" title="Every delivery, as it happens" />
      <BallFeed balls={feed.balls} commentary={feed.commentary} />
    </div>
  );

  const panels = {
    predict: (
      <div className="space-y-4">
        <PredictionPanel matchId={id} latest={latest} match={match} lastOver={live.lastOver} />
        <Leaderboard rows={live.leaderboard} />
      </div>
    ),
    chat: <ChatPanel matchId={id} messages={live.chat} />,
    ask: <AskPanel matchId={id} />,
    board: <Leaderboard rows={live.leaderboard} />,
    scorecard: <Scorecard matchId={id} refreshKey={scorecardKey} />,
  };

  const header = (
    <ScoreHeader match={match} latest={latest} status={live.status} alerts={alerts} firstInnings={firstInnings} />
  );

  if (desktop) {
    const sideTabs = [
      { id: 'predict', label: 'Predict' },
      { id: 'chat', label: 'Chat', badge: live.chat.length || null },
      { id: 'ask', label: 'Ask AI' },
      { id: 'scorecard', label: 'Scorecard' },
    ];
    return (
      <div className="space-y-6 animate-page-enter">
        {header}
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-7 min-w-0">{liveColumn}</div>
          <aside className="col-span-5 min-w-0" aria-label="Match tools">
            <div className="sticky top-[92px] space-y-4">
              <Tabs tabs={sideTabs} active={sideTab} onChange={setSideTab} label="Match tools" />
              {sideTabs.map((t) => (
                <TabPanel key={t.id} id={t.id} active={sideTab}>{panels[t.id]}</TabPanel>
              ))}
            </div>
          </aside>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'live', label: 'Live' },
    { id: 'predict', label: 'Predict' },
    { id: 'chat', label: 'Chat', badge: live.chat.length || null },
    { id: 'ask', label: 'Ask' },
    { id: 'board', label: 'Board' },
    { id: 'scorecard', label: 'Card' },
  ];
  return (
    <div className="space-y-4 animate-page-enter">
      {header}
      <div className="sticky top-[76px] z-20 -mx-3 border-b border-white/5 bg-[#050810]/90 px-3 py-2 backdrop-blur-xl sm:-mx-4 sm:px-4">
        <Tabs tabs={tabs} active={tab} onChange={setTab} label="Match sections" />
      </div>
      <TabPanel id="live" active={tab}>{liveColumn}</TabPanel>
      {tabs.slice(1).map((t) => (
        <TabPanel key={t.id} id={t.id} active={tab}>{panels[t.id]}</TabPanel>
      ))}
    </div>
  );
}