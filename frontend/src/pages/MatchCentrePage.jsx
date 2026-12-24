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
import { LoadingBlock, ErrorState } from '../components/States.jsx';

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

  if (live.loading) return <div className="card card-pad"><LoadingBlock label="Loading match centre" lines={5} /></div>;
  if (live.error && !match) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <ErrorState error={live.error} onRetry={live.retry} title="Couldn't open this match" />
        <Link to="/" className="btn-ghost">Back to matches</Link>
      </div>
    );
  }

  const scorecardKey = `${latest?.innings}-${latest?.over}`;
  const liveColumn = (
    <div className="space-y-4">
      <InningsSummaryCard summaries={live.summaries} />
      <div className="grid gap-4 md:grid-cols-2">
        <ThisOver balls={feed.balls} />
        <CurrentPlayers latest={latest} />
      </div>
      <OverChart balls={feed.balls} />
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

  const header = <ScoreHeader match={match} latest={latest} status={live.status} alerts={alerts} firstInnings={firstInnings} />;

  if (desktop) {
    const sideTabs = [
      { id: 'predict', label: 'Predict' },
      { id: 'chat', label: 'Chat' },
      { id: 'ask', label: 'Ask AI' },
      { id: 'scorecard', label: 'Scorecard' },
    ];
    return (
      <div className="space-y-4">
        {header}
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-7">{liveColumn}</div>
          <div className="col-span-5 space-y-4">
            <Tabs tabs={sideTabs} active={sideTab} onChange={setSideTab} label="Match tools" />
            {sideTabs.map((t) => <TabPanel key={t.id} id={t.id} active={sideTab}>{panels[t.id]}</TabPanel>)}
          </div>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'live', label: 'Live' },
    { id: 'predict', label: 'Predict' },
    { id: 'chat', label: 'Chat' },
    { id: 'ask', label: 'Ask' },
    { id: 'board', label: 'Board' },
    { id: 'scorecard', label: 'Card' },
  ];
  return (
    <div className="space-y-3">
      {header}
      <div className="sticky top-[57px] z-20 -mx-1 bg-navy-950/90 px-1 py-1 backdrop-blur">
        <Tabs tabs={tabs} active={tab} onChange={setTab} label="Match sections" />
      </div>
      <TabPanel id="live" active={tab}>{liveColumn}</TabPanel>
      {tabs.slice(1).map((t) => <TabPanel key={t.id} id={t.id} active={tab}>{panels[t.id]}</TabPanel>)}
    </div>
  );
}
