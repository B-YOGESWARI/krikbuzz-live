import { useCallback, useEffect, useState } from 'react';

/** Load data with loading/error state; `deps` re-run the loader. */
export function useAsync(loader, deps = [], { intervalMs = 0 } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const ctrl = new AbortController();
    let first = true;
    const run = () => {
      if (first) setState((s) => ({ ...s, loading: true, error: null }));
      loader(ctrl.signal)
        .then((data) => setState({ data, error: null, loading: false }))
        .catch((error) => {
          if (error.name !== 'AbortError') setState((s) => ({ data: s.data, error, loading: false }));
        });
      first = false;
    };
    run();
    const iv = intervalMs ? setInterval(run, intervalMs) : null;
    return () => {
      ctrl.abort();
      if (iv) clearInterval(iv);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return { ...state, reload };
}
