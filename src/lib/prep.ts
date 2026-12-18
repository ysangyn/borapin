import data from '../data/prep.json';

/**
 * 나라별 '떠나기 전 준비' (src/data/prep.json): 입국 서류·여권 남은 기간·가져가면 안 되는 것·돈·교통·앱·급할 때.
 * 손으로 정리하고 공식 자료와 대조한 것만 넣는다. 모든 나라가 같은 틀을 채워야 한다 — prepProblems가 검사한다
 * (tests/unit/prep.test.ts). 입국 조건은 바뀌니 화면에는 기준 달과 공식 링크를 같이 보여 준다. 가격·벌금 숫자는 넣지 않는다.
 */
export interface PrepLink { url: string; label: string }
export interface PrepEntry extends PrepLink { t: string; d: string; warn?: string; /** 도착 며칠 전부터 작성할 수 있나 */ open?: number }
export interface PrepItem { t: string; d: string }
export interface PrepCountry {
  /** 기준 달 'YYYY-MM' */
  at: string;
  /** months: 입국일 기준 남아 있어야 하는 개월 수 (0이면 머무는 동안만 유효하면 됨) */
  passport: PrepLink & { months: number; line: string; /** true면 입국일이 아니라 '떠나는 날 뒤로' months개월 (홍콩·마카오) */ afterStay?: boolean };
  entry: PrepEntry[];
  ban: (PrepItem & PrepLink)[];
  money: PrepItem[];
  transit: PrepItem[];
  apps: { n: string; d: string }[];
  sos: { nums: { t: string; n: string }[]; mission: { name: string; tel: string; after?: string; addr?: string; how?: string; url: string; /** 지역 공관 (총영사관·분관) */ more?: { name: string; tel: string; after?: string }[] } };
}
export interface PrepData { at: string; countries: Record<string, PrepCountry> }

export const PREP = data as unknown as PrepData;
export const prepFor = (countryId: string): PrepCountry | null => PREP.countries[countryId] ?? null;
/** 영사콜센터 (서울, 24시간) */
export const CONSULAR_CALL = '+82-2-3210-0404';

const HTTPS = /^https:\/\/[^\s]+$/;
const TEL = /^\+\d[\d-]{6,}$/;
// 가격·벌금 숫자: '20만 대만달러', '5,000원', 'NT$200' 같은 것
const PRICE = /(\d[\d,.]*\s*(만|천)?\s*(원|엔|달러|대만달러|바트|동|위안|유로|페소|링깃))|(NT\$|US\$|\$|￥|€)\s*\d/;
const texts = (c: PrepCountry): string[] => [c.passport?.line, ...(c.entry ?? []).flatMap((e) => [e.t, e.d, e.warn]), ...(c.ban ?? []).flatMap((e) => [e.t, e.d]), ...(c.money ?? []).flatMap((e) => [e.t, e.d]), ...(c.transit ?? []).flatMap((e) => [e.t, e.d]), ...(c.apps ?? []).flatMap((e) => [e.n, e.d])].filter((x): x is string => !!x);

/** 틀 검사: 빠진 칸·공식 링크·기준 달·가격 숫자. 문제를 글로 돌려준다 (없으면 []) */
export function prepProblems(id: string, c: PrepCountry): string[] {
  const p: string[] = [];
  const need = (ok: unknown, msg: string) => { if (!ok) p.push(`${id}: ${msg}`); };
  need(/^\d{4}-(0[1-9]|1[0-2])$/.test(c.at ?? ''), 'at은 YYYY-MM');
  need(c.passport && Number.isInteger(c.passport.months) && c.passport.months >= 0 && c.passport.months <= 12 && c.passport.line, 'passport.months·line');
  need(HTTPS.test(c.passport?.url ?? '') && c.passport?.label, 'passport 공식 링크는 https');
  need(Array.isArray(c.entry), 'entry 칸 (없으면 빈 목록)');
  for (const e of c.entry ?? []) need(e.t && e.d && e.label && HTTPS.test(e.url ?? ''), `entry '${e.t}' 공식 링크는 https`);
  need(Array.isArray(c.ban), 'ban 칸 (없으면 빈 목록)');
  for (const e of c.ban ?? []) need(e.t && e.d && e.label && HTTPS.test(e.url ?? ''), `ban '${e.t}' 공식 링크는 https`);
  need((c.money?.length ?? 0) >= 2, 'money 두 줄 이상 (카드·현금)');
  need((c.transit?.length ?? 0) >= 1, 'transit 한 줄 이상');
  need((c.apps?.length ?? 0) >= 2, 'apps 두 개 이상');
  need((c.sos?.nums?.length ?? 0) >= 1 && c.sos.nums.every((n) => /^\d{2,4}$/.test(n.n)), 'sos 긴급 번호');
  need(c.sos?.mission && c.sos.mission.name && TEL.test(c.sos.mission.tel ?? '') && HTTPS.test(c.sos.mission.url ?? '') && (!c.sos.mission.after || TEL.test(c.sos.mission.after)), 'sos.mission 이름·전화(+국가번호)·링크');
  for (const m of c.sos?.mission?.more ?? []) need(m.name && TEL.test(m.tel ?? '') && (!m.after || TEL.test(m.after)), `지역 공관 '${m.name}' 전화(+국가번호)`);
  for (const t of texts(c)) {
    if (PRICE.test(t)) p.push(`${id}: 가격 숫자가 있어요 — "${t.slice(0, 30)}"`);
    if (t.length > 220) p.push(`${id}: 글이 너무 길어요 — "${t.slice(0, 30)}"`);
  }
  return p;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const md = (s: string) => `${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일`;
const ymdKo = (s: string) => `${+s.slice(0, 4)}년 ${md(s)}`;

/** 온라인 신고서를 작성할 수 있는 때 (도착 open일 전부터 도착하는 날까지). 날짜가 없거나 기간 규칙이 없으면 null */
export function entryWindow(e: PrepEntry, firstDay: string | null | undefined, today: string): { state: 'before' | 'open' | 'after'; from: string; line: string } | null {
  if (!firstDay || e.open == null) return null;
  const from = ymd(new Date(Date.parse(`${firstDay}T00:00:00Z`) - e.open * 86400000));
  if (today < from) return { state: 'before', from, line: `${md(from)}부터 작성할 수 있어요` };
  if (today <= firstDay) return { state: 'open', from, line: '지금 작성할 수 있어요 · 입국 심사 전까지' };
  return { state: 'after', from, line: '' };
}

/** YYYY-MM-DD에 n개월 더하기 (달 끝은 그 달 마지막 날로) */
function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return ymd(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, last))));
}

/** 여권이 충분히 남았나: months개월(입국일 기준, afterStay면 떠나는 날 기준), 0이면 돌아오는 날까지 */
export function passportCheck(months: number, entryDay: string, expiry: string, lastDay?: string | null, afterStay = false): { ok: boolean; need: string; line: string } {
  const need = months > 0 ? addMonths(afterStay ? (lastDay ?? entryDay) : entryDay, months) : (lastDay ?? entryDay);
  const ok = expiry >= need;
  return { ok, need, line: ok ? `여권이 충분히 남았어요 (${ymdKo(expiry)}까지)` : `여권이 ${ymdKo(need)}까지는 남아 있어야 해요 · 지금 여권은 ${ymdKo(expiry)}까지예요` };
}

/** 채움 보고: 대상 나라 중 채운 곳, 차례 문서 순서대로 다음에 채울 곳 */
export function prepCoverage(d: PrepData, countryIds: string[], queue: string[]): { total: number; filled: string[]; next: string[] } {
  const ids = [...new Set(countryIds)];
  const filled = ids.filter((id) => d.countries[id]);
  const rest = ids.filter((id) => !d.countries[id]);
  const next = [...queue.filter((id) => rest.includes(id)), ...rest.filter((id) => !queue.includes(id))];
  return { total: ids.length, filled, next };
}
