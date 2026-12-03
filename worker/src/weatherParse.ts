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

/** 평년 기후 (어느 도시든): 지난 세 해의 날씨 기록을 달별로 평균 — Open-Meteo 기록 자료 */
export function climateUrl(lat: number, lng: number, now = new Date()): string {
  const y = now.getUTCFullYear();
  const q = new URLSearchParams({
    latitude: lat.toFixed(2), longitude: lng.toFixed(2), start_date: `${y - 3}-01-01`, end_date: `${y - 1}-12-31`, timezone: 'auto',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
  });
  return `https://archive-api.open-meteo.com/v1/archive?${q}`;
}

/** 달별 { hi 낮 최고, lo 아침 최저, r 비 오는 날 수(1mm 이상) } + 현지 시차(분). 앱의 wear.json과 같은 모양 */
export interface Climate { hi: number[]; lo: number[]; r: number[]; off: number }
export function parseClimate(j: unknown): Climate | null {
  const o = j as { daily?: Record<string, unknown[]>; utc_offset_seconds?: number } | null;
  const d = o?.daily, time = d?.time;
  if (!Array.isArray(time) || time.length < 300) return null;
  const sum = Array.from({ length: 12 }, () => ({ hi: 0, lo: 0, n: 0, wet: 0, days: 0 }));
  const years = new Set<string>();
  time.forEach((t, i) => {
    if (typeof t !== 'string') return;
    const m = Number(t.slice(5, 7)) - 1;
    years.add(t.slice(0, 4));
    const hi = d?.temperature_2m_max?.[i], lo = d?.temperature_2m_min?.[i], p = d?.precipitation_sum?.[i];
    if (typeof hi === 'number' && typeof lo === 'number') { sum[m].hi += hi; sum[m].lo += lo; sum[m].n++; }
    if (typeof p === 'number') { sum[m].days++; if (p >= 1) sum[m].wet++; }
  });
  if (sum.some((s) => !s.n)) return null;
  const ny = Math.max(1, years.size);
  return {
    hi: sum.map((s) => Math.round((s.hi / s.n) * 10) / 10),
    lo: sum.map((s) => Math.round((s.lo / s.n) * 10) / 10),
    r: sum.map((s) => Math.round((s.wet / ny) * 10) / 10),
    off: Math.round((o?.utc_offset_seconds ?? 0) / 60),
  };
}

/** 나라 공휴일 (Nager.Date, 무료·열쇠 없음): cc는 두 글자 */
export const holidaysUrl = (cc: string, year: number) => `https://date.nager.at/api/v3/PublicHolidays/${year}/${cc.toUpperCase()}`;
export interface Holiday { d: string; name: string; local: string }
export function parseHolidays(j: unknown): Holiday[] {
  if (!Array.isArray(j)) return [];
  return (j as { date?: unknown; name?: unknown; localName?: unknown; global?: unknown }[])
    .filter((h) => typeof h.date === 'string' && typeof h.name === 'string' && h.global !== false)
    .map((h) => ({ d: h.date as string, name: (h.name as string).slice(0, 60), local: typeof h.localName === 'string' ? (h.localName as string).slice(0, 60) : '' }));
}
