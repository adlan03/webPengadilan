let serverOffsetMs = 0;
let isSynced = false;
const listeners = new Set();

export function updateServerTimeOffset(serverNowMs, rttMs = 0) {
  const parsedServerMs = Number(serverNowMs);
  if (!Number.isFinite(parsedServerMs) || parsedServerMs <= 0) return;

  const safeRtt = Number.isFinite(rttMs) && rttMs > 0 && rttMs < 15000 ? rttMs : 0;
  const estimatedServerNow = parsedServerMs + Math.round(safeRtt / 2);
  const nextOffset = estimatedServerNow - Date.now();

  // Only notify subscribers when first synced or drift exceeds 250ms
  const shouldNotify = !isSynced || Math.abs(nextOffset - serverOffsetMs) > 250;
  serverOffsetMs = nextOffset;
  isSynced = true;

  if (shouldNotify) {
    listeners.forEach((listener) => {
      try {
        listener(serverOffsetMs);
      } catch {
        // Ignore subscriber error
      }
    });
  }
}

export function getServerNowMs() {
  return Date.now() + serverOffsetMs;
}

export function getServerOffsetMs() {
  return serverOffsetMs;
}

export function subscribeServerTimeOffset(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
