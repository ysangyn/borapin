/**
 * 여행 날짜 날씨 예보: Open-Meteo (무료, 열쇠 없음, 비상업 이용) — 순수 함수.
 * 앞으로 16일까지만 예보가 있어서, 그보다 먼 여행은 앱이 평년 기후(wear.json)를 보여 준다.
 */
export interface DayWx { d: string; hi: number; lo: number; pop: number | null; code: number }

export function weatherUrl(lat: number, lng: number, from: string, to: string): string {
  const q = new URLSearchParams({
    latitude: lat.toFixed(2), longitude: lng.toFixed(2), start_date: from, end_date: to, timezone: 'auto',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code',
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

export function parseWeather(j: unknown): DayWx[] {
  const d = (j as { daily?: Record<string, unknown[]> } | null)?.daily;
  const time = d?.time;
  if (!Array.isArray(time)) return [];
  const out: DayWx[] = [];
  time.forEach((t, i) => {
    const hi = d?.temperature_2m_max?.[i], lo = d?.temperature_2m_min?.[i], pop = d?.precipitation_probability_max?.[i], code = d?.weather_code?.[i];
    if (typeof t !== 'string' || typeof hi !== 'number' || typeof lo !== 'number') return;
    out.push({ d: t, hi: Math.round(hi), lo: Math.round(lo), pop: typeof pop === 'number' ? Math.round(pop) : null, code: typeof code === 'number' ? code : -1 });
  });
  return out;
}
