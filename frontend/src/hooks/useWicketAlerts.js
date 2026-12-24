import { useCallback, useEffect, useState } from 'react';

const KEY = 'kb_wicket_alerts';

/** Browser notifications for wickets (bonus). Only fires when the tab is hidden. */
export function useWicketAlerts(subscribe) {
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [enabled, setEnabled] = useState(() => supported && localStorage.getItem(KEY) === '1' && Notification.permission === 'granted');

  const toggle = useCallback(async () => {
    if (!supported) return;
    if (enabled) {
      setEnabled(false);
      localStorage.setItem(KEY, '0');
      return;
    }
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    const on = perm === 'granted';
    setEnabled(on);
    localStorage.setItem(KEY, on ? '1' : '0');
  }, [enabled, supported]);

  useEffect(() => {
    if (!enabled) return undefined;
    return subscribe((m) => {
      if (m.type !== 'ball' || !m.isWicket || !document.hidden) return;
      try {
        const n = new Notification(`WICKET! ${m.playerOut} is out`, {
          body: `${m.battingTeam} ${m.score.runs}/${m.score.wickets} (${m.score.overs} ov) - b ${m.bowler}`,
          icon: '/icon.svg',
          tag: `wicket-${m.matchId}-${m.seq}`,
        });
        n.onclick = () => window.focus();
      } catch {
        /* some mobile browsers only allow notifications from a service worker */
      }
    });
  }, [enabled, subscribe]);

  return { supported, enabled, toggle };
}
