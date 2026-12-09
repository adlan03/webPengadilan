import { useState, useEffect } from 'react';

export function useClockWita() {
  const [witaTime, setWitaTime] = useState(() => getWitaComponents());

  useEffect(() => {
    const timer = setInterval(() => {
      setWitaTime(getWitaComponents());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return witaTime;
}

function getWitaComponents() {
  const now = new Date();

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
