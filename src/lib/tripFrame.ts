import type { Booking } from './types';

/**
 * 예약으로 날마다 '다닐 수 있는 때'를 정한다 (순수 함수, AI 없음).
 *  - 첫날: 마지막으로 도착하는 탈것의 도착 시각 + 여유(해외 비행기는 입국·시내까지 1시간 반) → 30분 단위로 올림
 *  - 마지막 날: 가장 먼저 떠나는 탈것의 출발 시각 − 여유(해외 비행기는 공항 가는 길 포함 3시간) → 30분 단위로 내림
 *  - 숙소 체크인·체크아웃 시각은 그날 한 줄로
 *  - weight: 보통 하루(9시~21시) 대비 다닐 수 있는 몫 → 동선 정리(route.arrange)가 덜 바쁜 날에 덜 넣는다
 */
export interface DayFrame { day: string; from?: string; to?: string; lines: string[]; weight: number }

const MOVE = new Set(['flight', 'train', 'bus']);
const DAY_START = 9 * 60, DAY_END = 21 * 60;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toHm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const pad = (t: string) => (t.length === 4 ? `0${t}` : t);
const hm = (t: string) => pad(t).replace(/^0(\d):/, '$1:');

/** 도착 뒤 여유(분) */
const after = (k: string, abroad: boolean) => (k === 'flight' ? (abroad ? 90 : 60) : 30);
/** 출발 전 여유(분) */
const before = (k: string, abroad: boolean) => (k === 'flight' ? (abroad ? 180 : 90) : 40);
/** 도착 시각을 모를 때 출발 시각에 더해 짐작하는 시간(분) */
const GUESS_RIDE = 180;

export function tripFrame(days: string[], bookings: Booking[], abroad: boolean): DayFrame[] {
  const out: DayFrame[] = days.map((day) => ({ day, lines: [], weight: 1 }));
  if (!days.length) return out;
  const first = days[0], last = days[days.length - 1];
  const moves = bookings.filter((b) => MOVE.has(b.kind) && b.date);

  // 첫날 도착: 그날 도착하는 것 중 가장 늦게 닿는 것
  const arrivals = moves
    .filter((b) => (b.end ?? b.date) === first && (b.endTime || b.time))
    .map((b) => ({ b, at: b.endTime ? toMin(pad(b.endTime)) : toMin(pad(b.time!)) + GUESS_RIDE, guess: !b.endTime }))
    .sort((x, y) => y.at - x.at);
  if (arrivals[0]) {
    const { b, at, guess } = arrivals[0];
    const from = Math.ceil((at + after(b.kind, abroad)) / 30) * 30;
    out[0].lines.push(guess ? `${hm(b.time!)} 출발 · 도착 시각을 적으면 첫날을 더 잘 맞춰요` : `${hm(b.endTime!)} 도착`);
    if (from >= DAY_END - 60) { out[0].weight = 0; out[0].lines.push('늦게 도착해요 · 이날은 숙소로 바로 가요'); }
    else out[0].from = toHm(Math.max(from, DAY_START));
  }

  // 마지막 날 출발: 그날 떠나는 것 중 가장 이른 것 (하루짜리 여행이면 도착한 그 탈것은 빼고)
  const leaving = moves
    .filter((b) => b.date === last && b.time && !(days.length === 1 && arrivals[0]?.b === b))
    .sort((x, y) => toMin(pad(x.time!)) - toMin(pad(y.time!)));
  if (leaving[0]) {
    const b = leaving[0];
    const to = Math.floor((toMin(pad(b.time!)) - before(b.kind, abroad)) / 30) * 30;
    const i = days.length - 1;
    out[i].lines.push(`${hm(b.time!)} 출발${b.kind === 'flight' ? ` · 공항엔 ${abroad ? '2시간' : '1시간'} 전까지` : ''}`);
    if (to <= DAY_START + 60) { out[i].weight = 0; out[i].lines.push('아침에 떠나요 · 이날은 일정 없이'); }
    else out[i].to = toHm(Math.min(to, DAY_END));
  }

  // 숙소
  for (const s of bookings.filter((b) => b.kind === 'stay' && b.date)) {
    const ci = days.indexOf(s.date!);
    if (ci >= 0) out[ci].lines.push(`${s.title ? `${s.title} ` : ''}체크인${s.time ? ` ${hm(s.time)}` : ''}`);
    const co = s.end ? days.indexOf(s.end) : -1;
    if (co >= 0) out[co].lines.push(`체크아웃${s.endTime ? ` ${hm(s.endTime)}` : ''}${co === days.length - 1 ? ' · 짐은 프런트에 맡길 수 있는지 물어봐요' : ''}`);
  }

  for (const f of out) {
    if (f.weight === 0) continue;
    const a = f.from ? toMin(f.from) : DAY_START, z = f.to ? toMin(f.to) : DAY_END;
    f.weight = Math.max(0, Math.min(1, (z - a) / (DAY_END - DAY_START)));
  }
  return out;
}

/** 한 줄로: '12:30부터 · 10:40 도착 · 중산 호텔 체크인 15:00' */
export function frameLine(f: DayFrame): string {
  const span = f.weight === 0 ? '' : f.from && f.to ? `${hm(f.from)}~${hm(f.to)}` : f.from ? `${hm(f.from)}부터` : f.to ? `${hm(f.to)}까지` : '';
  return [span, ...f.lines].filter(Boolean).join(' · ');
}
