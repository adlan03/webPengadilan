import { useState, useEffect } from 'react';
import { getServerNowMs, subscribeServerTimeOffset } from '../utils/serverTimeSync.js';

export function useClockWita() {
  const [witaTime, setWitaTime] = useState(() => getWitaComponents());

  useEffect(() => {
    const update = () => setWitaTime(getWitaComponents());
    const timer = setInterval(update, 1000);
    const unsubscribe = subscribeServerTimeOffset(update);

    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, []);

  return witaTime;
}

function getWitaComponents() {
  const now = new Date(getServerNowMs());

  const dateOptions = {
    timeZone: 'Asia/Makassar',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  };

  const timeOptions = {
    timeZone: 'Asia/Makassar',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  };

  const dateString = new Intl.DateTimeFormat('id-ID', dateOptions).format(now);
  const timeString = new Intl.DateTimeFormat('id-ID', timeOptions).format(now).replace(/\./g, ':');

  return {
    date: dateString,
    time: timeString,
    timezone: 'WITA',
    fullFormatted: `${dateString} | ${timeString} WITA`
  };
}
