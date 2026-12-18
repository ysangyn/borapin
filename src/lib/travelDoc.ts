import { passportCheck } from './prep';

/**
 * 내 여행 서류 (순수 함수). 어디에 두는지가 핵심이다:
 *  - 여권 만료일·마일리지 번호: 내 계정에만 (users/{uid}/private/travel — 나만 읽고 쓴다. 같은 공간 사람도, 마을 주인도 못 읽는다)
 *  - 여권번호: 서버에 올리지 않는다. 이 기기에만 (localStorage). 백업·내보내기·신고·AI에 넣지 않는다.
 * 저장·읽기는 travelDocStore.ts.
 */
export interface Mile { air: string; no: string }
export interface TravelDoc { passExp: string | null; miles: Mile[] }

export const validExpiry = (s: string): boolean => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);

export function cleanMiles(list: Mile[]): Mile[] {
  return list
    .map((m) => ({ air: (m.air ?? '').trim().slice(0, 20), no: (m.no ?? '').trim().slice(0, 30) }))
    .filter((m) => m.air && m.no)
    .slice(0, 10);
}

/** 여권번호는 계정 번호가 붙은 칸에, 이 기기에만 */
export const PASSPORT_KEY = (uid: string) => `bp.passportNo.${uid}`;
export const cleanPassportNo = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
export const maskPassportNo = (s: string): string => (s ? s.slice(0, 3) + '•'.repeat(Math.max(0, s.length - 3)) : '');

const monthsBetween = (from: string, to: string) => {
  const [y1, m1, d1] = from.split('-').map(Number), [y2, m2, d2] = to.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
};
const ymdKo = (s: string) => `${+s.slice(0, 4)}년 ${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일`;

/** 여권 만료 알림 (여행과 상관없이): 1년 넘게 남았으면 null */
export function expiryNotice(expiry: string, today: string): { level: 'soon' | 'warn' | 'expired'; line: string } | null {
  if (expiry < today) return { level: 'expired', line: `여권이 ${ymdKo(expiry)}에 끝났어요 · 새로 만들어야 해요` };
  const m = monthsBetween(today, expiry);
  if (m >= 12) return null;
  if (m < 6) return { level: 'warn', line: `여권이 ${m}개월 남았어요 · 6개월 이상 남아야 들어갈 수 있는 나라가 많아요. 새로 만드는 걸 권해요` };
  return { level: 'soon', line: `여권이 ${m}개월 남았어요 (${ymdKo(expiry)}까지)` };
}

/**
 * 이 여행에 여권이 충분한가.
 * months: 그 나라 기준(입국일 기준 개월 수, 0이면 머무는 동안만). 기준을 모르면 undefined → 6개월로 조심스럽게 보고 '확인해 보세요'(sure=false).
 */
export function tripPassport(days: string[], months: number | undefined, expiry: string | null | undefined, afterStay = false): { ok: boolean; sure: boolean; line: string } | null {
  if (!days.length || !expiry) return null;
  const first = days[0], last = days[days.length - 1];
  if (expiry < last) return { ok: false, sure: true, line: `여권이 여행 중(${ymdKo(expiry)})에 끝나요 · 새로 만들어야 떠날 수 있어요` };
  if (months != null) {
    const c = passportCheck(months, first, expiry, last, afterStay);
    return { ok: c.ok, sure: true, line: c.line };
  }
  const c = passportCheck(6, first, expiry, last);
  return c.ok ? { ok: true, sure: false, line: c.line } : { ok: false, sure: false, line: `여권이 입국하는 날 기준 6개월이 안 남아요 · 이 나라가 몇 개월을 요구하는지 확인해 보세요` };
}
