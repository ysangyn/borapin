import { entryWindow, type PrepCountry, type PrepItem } from './prep';
import { needsAdapter } from './rules';
import { nightsDays, tripDays } from './dates';
import { HOME_QUARANTINE } from './prepList';
import type { CityGuide, GuideArea, GuideTrip, TD } from './guides';
import type { Booking, PackItem, PlanItem, Trip } from './types';

/**
 * 가이드북 한 권 (12-21 사용자: '가이드북으로 저장하기'). 계획이 곧 가이드북 — 우리가 적은 일정·예약에
 * 손으로 정리한 나라 준비(prep.json)·도시 가이드(guides.json)·한마디(phrases.json)를 쪽으로 엮는다.
 * 규칙만 쓰는 순수 함수. 빈 자료는 쪽을 만들지 않는다(하루 쪽·메모 쪽은 손으로 적을 줄로 남김).
 * 여권번호·만료일은 입력에 없다 (가이드북은 파일로 나갈 수 있어서).
 */
export interface BookInput {
  trip: Pick<Trip, 'title' | 'when' | 'places'> & Partial<Pick<Trip, 'bookings' | 'packing' | 'stay' | 'hopes'>>;
  plan: Pick<PlanItem, 'name' | 'day' | 'time' | 'info' | 'kind' | 'order'>[];
  country: PrepCountry | null;
  countryName: string;
  guide: CityGuide | null;
  city: { city: string; cur: string; lang: string; plug: string; tz: number } | null;
  /** [묶음, 우리말, 현지 글, 한글 발음] */
  phrases: string[][] | null;
  consular: string;
}

export interface BookLine { time?: string | null; name: string; info?: string; kind?: string }
export type BookPage =
  | { kind: 'cover'; title: string; dates: string; place: string; hopes: string[]; go?: string; stay?: string }
  | { kind: 'glance'; rows: { k: string; v: string }[]; stay: { name: string; addr?: string; inOut?: string } | null; flights: { title: string; when: string; code: string }[] }
  | { kind: 'entry'; items: { t: string; d: string; url: string; label: string; when?: string; warn?: string }[]; passport: string; bans: PrepItem[] }
  | { kind: 'arrive'; getIn: TD[]; around: TD[] }
  | { kind: 'day'; n: number; day: string; label: string; items: BookLine[] }
  | { kind: 'loose'; items: BookLine[] }
  | { kind: 'areas'; areas: GuideArea[]; trips: GuideTrip[] }
  | { kind: 'money'; money: PrepItem[]; transit: PrepItem[]; apps: { n: string; d: string }[]; tips: string[] }
  | { kind: 'buy'; buy: TD[]; home: { t: string; line: string } }
  | { kind: 'phrases'; lang: string; items: { g: string; ko: string; nat: string; snd: string }[] }
  | { kind: 'sos'; nums: { t: string; n: string }[]; mission: PrepCountry['sos']['mission'] | null; consular: string }
  | { kind: 'packing'; items: PackItem[] }
  | { kind: 'memo' }
  | { kind: 'back'; at: string; sources: string[] };

export interface Book { title: string; dates: string; pages: BookPage[] }

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const md = (d: string) => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일`;
const dow = (d: string) => DOW[new Date(`${d}T00:00:00Z`).getUTCDay()];
const atKo = (at: string) => `${+at.slice(0, 4)}년 ${+at.slice(5, 7)}월`;
const byTime = (a: BookLine, b: BookLine) => (a.time ?? '99').localeCompare(b.time ?? '99');

function tzLine(tz: number): string {
  if (!tz) return '한국과 같아요';
  const h = Math.abs(tz);
  const hh = Number.isInteger(h) ? `${h}시간` : `${Math.floor(h)}시간 ${Math.round((h % 1) * 60)}분`;
  return tz < 0 ? `한국보다 ${hh} 늦어요` : `한국보다 ${hh} 빨라요`;
}

/** 그날 비행기·숙소가 만드는 줄 (도착 시각·체크인·체크아웃) */
function bookingLines(bs: Booking[], day: string): BookLine[] {
  const out: BookLine[] = [];
  for (const b of bs) {
    if (b.kind === 'stay') {
      if (b.date === day) out.push({ time: b.time, name: `${b.title} 체크인`, kind: 'stay' });
      if (b.end === day) out.push({ time: b.endTime ?? null, name: `${b.title} 체크아웃`, kind: 'stay' });
    } else if (b.date === day) {
      const info = [b.endTime ? `→ ${b.endTime} 도착` : '', b.code ? `예약번호 ${b.code}` : ''].filter(Boolean).join(' · ');
      out.push({ time: b.time, name: b.title, kind: b.kind, ...(info ? { info } : {}) });
    }
  }
  return out;
}

export function buildGuideBook(x: BookInput): Book {
  const t = x.trip;
  const days = tripDays(t.when);
  const nd = nightsDays(t.when);
  const dates = days.length ? `${days[0].slice(0, 4)}년 ${md(days[0])}${days.length > 1 ? ` – ${md(days[days.length - 1])}` : ''}${nd ? ` · ${nd}` : ''}` : '';
  const bookings = t.bookings ?? [];
  const c = x.country;
  const abroad = t.places.some((p) => p.t === 'country');
  const pages: BookPage[] = [];

  // 한눈에: 숙소(현지 주소 크게) · 비행기 · 돈·말·콘센트·시차
  const stayB = bookings.find((b) => b.kind === 'stay');
  const stay = stayB ? { name: stayB.title, ...(stayB.addr ? { addr: stayB.addr } : {}), ...(stayB.date ? { inOut: `${md(stayB.date)}${stayB.time ? ` ${stayB.time}` : ''} 체크인${stayB.end ? ` · ${md(stayB.end)}${stayB.endTime ? ` ${stayB.endTime}` : ''} 체크아웃` : ''}` } : {}) }
    : t.stay?.name ? { name: t.stay.name } : null;
  const flights = bookings.filter((b) => b.kind === 'flight').map((b) => ({
    title: b.title,
    when: [b.date ? `${md(b.date)} (${dow(b.date)})` : '', b.time ? `${b.time} 출발` : '', b.endTime ? `${b.endTime} 도착` : ''].filter(Boolean).join(' · '),
    code: b.code,
  }));
  // 표지: 가는 편(첫 비행기·기차) 한 줄과 숙소 이름
  const goB = bookings.filter((b) => b.kind !== 'stay' && b.date && (!days[0] || b.date <= days[0])).sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`))
    .find((b) => b.date === (days[0] ?? b.date));
  pages.push({
    kind: 'cover', title: t.title, dates, place: [x.countryName, x.city?.city].filter(Boolean).join(' · '), hopes: Object.values(t.hopes ?? {}).filter(Boolean),
    ...(goB ? { go: `${goB.title}${goB.time ? ` · ${goB.time}` : ''}` } : {}),
    ...(stay ? { stay: stay.name } : {}),
  });

  const rows: { k: string; v: string }[] = [];
  if (x.city) {
    rows.push({ k: '돈', v: x.city.cur });
    rows.push({ k: '말', v: x.city.lang });
    rows.push({ k: '콘센트', v: needsAdapter(x.city.plug) ? `${x.city.plug} · 한국 플러그는 어댑터가 있어야 해요` : `${x.city.plug} · 한국 플러그 그대로` });
    rows.push({ k: '시차', v: tzLine(x.city.tz) });
  }
  pages.push({ kind: 'glance', rows, stay, flights });

  if (c) {
    pages.push({
      kind: 'entry',
      items: c.entry.map((e) => {
        // 인쇄해도 맞도록 '지금' 대신 날짜로: 12월 16일부터 (도착 7일 전)
        const from = e.open != null && days[0] ? entryWindow(e, days[0], '0000-00-00')?.from ?? null : null;
        const when = from ? `${md(from)}부터 작성할 수 있어요 (도착 ${e.open}일 전)` : undefined;
        return { t: e.t, d: e.d, url: e.url, label: e.label, ...(when ? { when } : {}), ...(e.warn ? { warn: e.warn } : {}) };
      }),
      passport: c.passport.line,
      bans: c.ban.map((b) => ({ t: b.t, d: b.d })),
    });
  }
  if (x.guide && (x.guide.getIn.length || x.guide.around.length)) pages.push({ kind: 'arrive', getIn: x.guide.getIn, around: x.guide.around });

  // 하루 한 쪽: 비행기·숙소 시각 + 그날 일정 (시각 순, 시각 없는 곳은 뒤에 담은 차례대로)
  const dated = new Set(days);
  days.forEach((day, i) => {
    const plan = x.plan.filter((p) => p.day === day).sort((a, b) => a.order - b.order)
      .map((p) => ({ time: p.time, name: p.name, ...(p.info ? { info: p.info } : {}), ...(p.kind ? { kind: p.kind } : {}) }));
    const items = [...bookingLines(bookings, day), ...plan].sort(byTime);
    pages.push({ kind: 'day', n: i + 1, day, label: `${i + 1}일째 · ${md(day)} (${dow(day)})`, items });
  });
  const loose = x.plan.filter((p) => !p.day || !dated.has(p.day)).sort((a, b) => a.order - b.order)
    .map((p) => ({ name: p.name, ...(p.info ? { info: p.info } : {}), ...(p.kind ? { kind: p.kind } : {}) }));
  if (loose.length) pages.push({ kind: 'loose', items: loose });

  if (x.guide && (x.guide.areas.length || x.guide.trips.length)) pages.push({ kind: 'areas', areas: x.guide.areas, trips: x.guide.trips });
  if (c) pages.push({ kind: 'money', money: c.money, transit: c.transit, apps: c.apps, tips: x.guide?.tips ?? [] });
  if (abroad && (x.guide?.buy.length || c)) pages.push({ kind: 'buy', buy: x.guide?.buy ?? [], home: { t: HOME_QUARANTINE.t, line: HOME_QUARANTINE.line } });

  // 한마디: 묶음마다 앞의 두 문장 (인사·식당·길·숙소·쇼핑·급할 때 → 12문장)
  if (x.phrases?.length) {
    const seen = new Map<string, number>();
    const items = x.phrases.filter(([g]) => { const n = seen.get(g) ?? 0; seen.set(g, n + 1); return n < 2; })
      .map(([g, ko, nat, snd]) => ({ g, ko, nat, snd }));
    pages.push({ kind: 'phrases', lang: x.city?.lang ?? '', items });
  }
  if (c) pages.push({ kind: 'sos', nums: c.sos.nums, mission: c.sos.mission, consular: x.consular });
  if ((t.packing ?? []).length) pages.push({ kind: 'packing', items: t.packing ?? [] });
  pages.push({ kind: 'memo' });

  const sources = [
    c ? `나라 준비: 각 나라 공식 안내·외교부 재외공관과 대조 (${atKo(c.at)} 기준)` : '',
    x.guide ? `도시 가이드: 보라핀이 손으로 정리 (${atKo(x.guide.at)} 기준)` : '',
    x.phrases?.length ? '한마디: 보라핀이 손으로 정리' : '',
  ].filter(Boolean);
  pages.push({ kind: 'back', at: atKo(c?.at ?? x.guide?.at ?? `${days[0] ?? '2026-01'}`), sources });

  return { title: t.title, dates, pages };
}

/** 파일 이름: 글자(모든 말)·숫자·공백·. _ - 만 (데스크톱 앱이 바꾸는 기호는 뺀다) */
export function bookFileName(title: string, first: string | null): string {
  const clean = title.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim();
  return `보라핀 가이드북 - ${clean}${first ? ` ${first}` : ''}.html`;
}
