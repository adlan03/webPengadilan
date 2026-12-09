import { useState, useEffect } from 'react';
import { getServerNowMs, subscribeServerTimeOffset } from '../utils/serverTimeSync.js';

export function useServiceTimer(startedAt) {
  const [nowMs, setNowMs] = useState(() => getServerNowMs());

  useEffect(() => {
    if (!startedAt) return undefined;

    const tick = () => setNowMs(getServerNowMs());
    const immediate = setTimeout(tick, 0);
    const interval = setInterval(tick, 500);
    const unsubscribe = subscribeServerTimeOffset(tick);

    return () => {
      clearTimeout(immediate);
      clearInterval(interval);
      unsubscribe();
    };
  }, [startedAt]);

  if (!startedAt) return 0;
  const startedMs = Date.parse(startedAt);
  if (isNaN(startedMs)) return 0;
  return Math.max(0, Math.floor((nowMs - startedMs) / 1000));
}
