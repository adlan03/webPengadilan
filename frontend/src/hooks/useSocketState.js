import { useState, useEffect, useCallback, useRef } from 'react';
import { socketClient } from '../services/socketClient.js';
import { apiClient } from '../services/apiClient.js';
import { updateServerTimeOffset } from '../utils/serverTimeSync.js';

function playQueueChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(783.99, ctx.currentTime);
    gain1.gain.setValueAtTime(0.25, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.5);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.35);
    gain2.gain.setValueAtTime(0.25, ctx.currentTime + 0.35);
    gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.9);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(ctx.currentTime + 0.35);
    osc2.stop(ctx.currentTime + 0.95);
  } catch (e) {
    console.debug('[AudioChime] Autoplay policy prevented playback:', e);
  }
}

export function useSocketState() {
  const [settings, setSettings] = useState(null);
  const [frames, setFrames] = useState([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [recentCall, setRecentCall] = useState(null);
  const recentCallTimerRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    async function loadInitial() {
      try {
        const [sett, frm] = await Promise.all([
          apiClient.getSettings(),
          apiClient.getFrames()
        ]);
        if (isMounted) {
          setSettings(sett);
          setFrames(frm);
          setLoading(false);
        }
      } catch (err) {
        console.warn('[useSocketState] Initial HTTP fetch failed, waiting for socket:', err.message);
        if (isMounted) setLoading(false);
      }
    }

    loadInitial();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const socket = socketClient.connect();

    const syncServerClock = () => {
      const clientSentAt = Date.now();
      socket.emit('time:sync', { clientSentAt }, (res) => {
        if (res && res.serverNow) {
          updateServerTimeOffset(res.serverNow, Date.now() - clientSentAt);
        }
      });
    };

    const handleConnect = () => {
      setConnected(true);
      syncServerClock();
    };
    const handleDisconnect = () => setConnected(false);

    const handleInitData = (data) => {
      if (data.serverNow) updateServerTimeOffset(data.serverNow);
      if (data.settings) setSettings(data.settings);
      if (data.frames) setFrames(data.frames);
      setLoading(false);
    };

    const handleServerTime = (payload) => {
      if (payload && payload.serverNow) {
        updateServerTimeOffset(payload.serverNow);
      }
    };

    const handleFrameUpdated = (updatedFrame) => {
      setFrames((prev) =>
        prev.map((f) => {
          if (f.slug === updatedFrame.slug || f.id === updatedFrame.id) {
            if (updatedFrame.lastCalledAt && f.lastCalledAt && updatedFrame.lastCalledAt !== f.lastCalledAt) {
              setRecentCall({ slug: updatedFrame.slug, timestamp: Date.now() });
              if (recentCallTimerRef.current) clearTimeout(recentCallTimerRef.current);
              recentCallTimerRef.current = setTimeout(() => {
                setRecentCall(null);
              }, 4000);
            }
            return updatedFrame;
          }
          return f;
        })
      );
    };

    const handleFramesSynced = (syncedFrames) => {
      setFrames(syncedFrames);
    };

    const handleSettingsUpdated = (updatedSettings) => {
      setSettings(updatedSettings);
    };

    const handleQueueCalled = ({ slug, frame }) => {
      setRecentCall({ slug, timestamp: Date.now() });

      if (recentCallTimerRef.current) clearTimeout(recentCallTimerRef.current);
      recentCallTimerRef.current = setTimeout(() => {
        setRecentCall(null);
      }, 4000);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('init:data', handleInitData);
    socket.on('server:time', handleServerTime);
    socket.on('frame:updated', handleFrameUpdated);
    socket.on('frames:synced', handleFramesSynced);
    socket.on('settings:updated', handleSettingsUpdated);
    socket.on('queue:called', handleQueueCalled);

    if (socket.connected) {
      setConnected(true);
      syncServerClock();
    }

    const clockSyncInterval = setInterval(() => {
      if (socket.connected) {
        syncServerClock();
      }
    }, 5 * 60 * 1000);

    return () => {
      clearInterval(clockSyncInterval);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('init:data', handleInitData);
      socket.off('server:time', handleServerTime);
      socket.off('frame:updated', handleFrameUpdated);
      socket.off('frames:synced', handleFramesSynced);
      socket.off('settings:updated', handleSettingsUpdated);
      socket.off('queue:called', handleQueueCalled);
      if (recentCallTimerRef.current) clearTimeout(recentCallTimerRef.current);
    };
  }, []);

  const updateFrame = useCallback(async (slug, data) => {
    try {
      await socketClient.emit('frame:update', { slug, data });
    } catch {
      await apiClient.updateFrame(slug, data);
    }
  }, []);

  const callNext = useCallback(async (slug) => {
    try {
      await socketClient.emit('queue:next', { slug });
    } catch {
      await apiClient.callNextQueue(slug);
    }
  }, []);

  const recallQueue = useCallback(async (slug) => {
    let handled = false;
    try {
      const recallPromise = socketClient.emit('queue:recall', { slug });
      const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 500));
      await Promise.race([recallPromise, timeoutPromise]);
      handled = true;
    } catch {}

    if (!handled) {
      try {
        await apiClient.recallQueue(slug);
        handled = true;
      } catch {}
    }

    if (!handled) {
      await updateFrame(slug, {
        lastCalledAt: new Date().toISOString(),
        status: 'MELAYANI',
        isRest: false
      });
    }

    setRecentCall({ slug, timestamp: Date.now() });
    if (recentCallTimerRef.current) clearTimeout(recentCallTimerRef.current);
    recentCallTimerRef.current = setTimeout(() => {
      setRecentCall(null);
    }, 4000);
  }, [updateFrame]);

  const setQueue = useCallback(async (slug, queueCurrent, queueNext, extra = {}) => {
    try {
      await socketClient.emit('queue:set', { slug, queueCurrent, queueNext, ...extra });
    } catch {
      await apiClient.setQueue(slug, { queueCurrent, queueNext, ...extra });
    }
  }, []);

  const resetQueue = useCallback(async (slug) => {
    try {
      await socketClient.emit('queue:reset', { slug });
    } catch {
      await apiClient.resetQueue(slug);
    }
  }, []);

  const toggleRest = useCallback(async (slug, isRest, restReturnTime) => {
    try {
      await socketClient.emit('rest:toggle', { slug, isRest, restReturnTime });
    } catch {
      await apiClient.toggleRest(slug, { isRest, restReturnTime });
    }
  }, []);

  const setLoketStatus = useCallback(async (slug, status, restReturnTime) => {
    try {
      await socketClient.emit('status:set', { slug, status, restReturnTime });
    } catch {
      await apiClient.setLoketStatus(slug, { status, restReturnTime });
    }
  }, []);

  const bulkSetStatus = useCallback(async (status, restReturnTime) => {
    try {
      await socketClient.emit('bulk:set-status', { status, restReturnTime });
    } catch {
      await apiClient.bulkSetStatus(status, restReturnTime);
    }
  }, []);

  const updateSettings = useCallback(async (data) => {
    try {
      await socketClient.emit('settings:update', data);
    } catch {
      await apiClient.updateSettings(data);
    }
  }, []);

  const bulkRestAll = useCallback(async (isRest, restReturnTime) => {
    try {
      await socketClient.emit('bulk:rest-all', { restReturnTime });
    } catch {
      await apiClient.bulkRest(isRest, restReturnTime);
    }
  }, []);

  const bulkOpenAll = useCallback(async () => {
    try {
      await socketClient.emit('bulk:open-all', {});
    } catch {
      await apiClient.bulkRest(false);
    }
  }, []);

  const bulkResetQueues = useCallback(async () => {
    try {
      await socketClient.emit('bulk:reset-all-queues', {});
    } catch {
      await apiClient.bulkResetQueues();
    }
  }, []);

  const bulkSetQueueDigits = useCallback(async (queueDigits) => {
    try {
      await apiClient.bulkSetQueueDigits(queueDigits);
    } catch (e) {
      console.error('bulkSetQueueDigits error:', e);
    }
  }, []);

  return {
    settings,
    frames,
    connected,
    loading,
    recentCall,
    callNext,
    recallQueue,
    setQueue,
    resetQueue,
    toggleRest,
    updateFrame,
    updateSettings,
    bulkRestAll,
    bulkOpenAll,
    bulkResetQueues,
    bulkSetQueueDigits,
    setLoketStatus,
    bulkSetStatus
  };
}
