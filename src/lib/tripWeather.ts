import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { aiAvailable, ASK_URL } from './ask/url';
import type { When } from './types';
import { forecastWindow, ymd, type DayWx } from './wx';

export function useTripWeather(user: User | null, pos: { lat: number; lng: number } | null, when: When): DayWx[] | null {
  const [days, setDays] = useState<DayWx[] | null>(null);
  const win = forecastWindow(when, ymd(new Date()));
  const key = win && pos ? `${pos.lat.toFixed(2)},${pos.lng.toFixed(2)},${win.from},${win.to}` : '';
  useEffect(() => {
    setDays(null);
    if (!key || !user || !aiAvailable() || !win || !pos) return;
    let on = true;
    void (async () => {
      try {
        const token = await user.getIdToken();
        const r = await fetch(`${ASK_URL}/weather?lat=${pos.lat.toFixed(2)}&lng=${pos.lng.toFixed(2)}&from=${win.from}&to=${win.to}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
        const j = r.ok ? ((await r.json()) as { days?: DayWx[] }) : null;
        if (on && j?.days?.length) setDays(j.days);
      } catch { /* 못 받으면 평년 기후만 */ }
    })();
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, user?.uid]);
  return days;
}
