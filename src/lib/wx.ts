import type { When } from './types';

/** 하루 예보 (뒷단 /weather, Open-Meteo) */
export interface DayWx { d: string; hi: number; lo: number; pop: number | null; code: number }

export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const add = (s: string, n: number) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };

/**
 * 예보를 볼 수 있는 구간 (순수 함수): 예보는 오늘부터 15일 뒤까지만 있다.
 * 여행 날짜(날까지 정한 것)가 그 안에 걸치면 겹치는 날들을, 아니면 null (그땐 평년 기후를 보여 준다).
 */
export function forecastWindow(when: When, today: string): { from: string; to: string } | null {
  if (when.y == null || when.m == null || when.d == null) return null;
  const p = (n: number) => String(n).padStart(2, '0');
  const start = `${when.y}-${p(when.m)}-${p(when.d)}`;
  const end = when.d2 != null ? `${when.y2 ?? when.y}-${p(when.m2 ?? when.m)}-${p(when.d2)}` : start;
  const last = add(today, 15);
  if (end < today || start > last) return null;
  return { from: start < today ? today : start, to: end > last ? last : end };
}

/** 날씨 번호(WMO) → 짧은 말과 그림 */
export function wxWord(code: number): { t: string; e: string } {
  if (code === 0) return { t: '맑음', e: '☀️' };
  if (code <= 2) return { t: '구름 조금', e: '🌤️' };
  if (code === 3) return { t: '흐림', e: '☁️' };
  if (code === 45 || code === 48) return { t: '안개', e: '🌫️' };
  if (code >= 51 && code <= 57) return { t: '이슬비', e: '🌦️' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { t: '비', e: '🌧️' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { t: '눈', e: '🌨️' };
  if (code >= 95) return { t: '천둥번개', e: '⛈️' };
  return { t: '', e: '🌡️' };
}

/** 예보 한 줄 요약: '낮 18~21° · 아침 13~15° · 비 오는 날 2일(우산)' */
export function wxSummary(days: readonly DayWx[]): string {
  if (!days.length) return '';
  const hi = days.map((d) => d.hi), lo = days.map((d) => d.lo);
  const span = (a: number[]) => (Math.min(...a) === Math.max(...a) ? `${a[0]}°` : `${Math.min(...a)}~${Math.max(...a)}°`);
  const wet = days.filter((d) => (d.pop ?? 0) >= 60 || ['비', '눈', '천둥번개'].includes(wxWord(d.code).t)).length;
  return `낮 ${span(hi)} · 아침 ${span(lo)}${wet ? ` · 비·눈 오는 날 ${wet}일(우산)` : ''}`;
}

