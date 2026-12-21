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
  plan: (Pick<PlanItem, 'name' | 'day' | 'time' | 'info' | 'kind' | 'order'> & Partial<Pick<PlanItem, 'lat' | 'lng'>>)[];
  country: PrepCountry | null;
  countryName: string;
  guide: CityGuide | null;
  city: { city: string; cur: string; lang: string; plug: string; tz: number } | null;
  /** [묶음, 우리말, 현지 글, 한글 발음] */
  phrases: string[][] | null;
  consular: string;
  /** 표지 사진으로 쓸 그 도시 사진 (위키미디어 공용, 출처 함께) */
  coverPlace?: { src: string; credit: string } | null;
}

export type CoverPhoto = { kind: 'trip'; id: string } | { kind: 'place'; src: string; credit: string };

export interface BookLine { time?: string | null; name: string; info?: string; kind?: string; /** 동선 지도의 번호 */ no?: number }
export interface MapPt { x: number; y: number; name: string; no?: number }
export type BookPage =
  | { kind: 'cover'; title: string; dates: string; place: string; hopes: string[]; go?: string; stay?: string; kicker?: string; photo?: CoverPhoto | null }
  | { kind: 'look'; line: string; hopes: string[]; again: string[]; sealed?: string }
  | { kind: 'story'; n: number; day: string; label: string; items: BookLine[]; notes: { text: string; by: string }[]; photos: string[] }
  | { kind: 'notes'; notes: { text: string; by: string }[] }
  | { kind: 'places'; items: { name: string; kind: string; verdict?: string; reviews: { by: string; text: string }[] }[] }
  | { kind: 'glance'; rows: { k: string; v: string }[]; stay: { name: string; addr?: string; inOut?: string } | null; flights: { title: string; when: string; code: string }[] }
  | { kind: 'entry'; items: { t: string; d: string; url: string; label: string; when?: string; warn?: string }[]; passport: string; bans: PrepItem[] }
  | { kind: 'arrive'; getIn: TD[]; around: TD[] }
  | { kind: 'map'; w: number; h: number; days: { label: string; color: string; pts: MapPt[] }[]; loose: MapPt[]; stay: MapPt | null }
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

/** 날마다 다른 색 (보라·분홍·파랑·초록·호박·남색) — 흑백으로 찍어도 번호로 구분된다 */
export const DAY_COLORS = ['#5B3FD1', '#E0607E', '#2B57B5', '#1E7A4A', '#B07A00', '#1E1640'];

/**
 * 동선 지도: 바깥 지도 없이(인터넷 없이 열리는 파일에도) 그리도록 자리를 0~1로 펴 둔다. 북쪽이 위, 경도는 위도만큼 줄여 모양을 지킨다.
 * 자리 있는 곳이 둘보다 적으면 null.
 */
export function routeMap(days: string[], plan: BookInput['plan'], stay: { name: string; lat: number; lng: number } | null): Extract<BookPage, { kind: 'map' }> | null {
  const has = (p: BookInput['plan'][number]): p is BookInput['plan'][number] & { lat: number; lng: number } => p.lat != null && p.lng != null;
  const withPos = plan.filter(has);
  if (withPos.length + (stay ? 1 : 0) < 2 || withPos.length < 1) return null;
  const all = [...withPos.map((p) => [p.lat, p.lng]), ...(stay ? [[stay.lat, stay.lng]] : [])];
  const k = Math.cos((all.reduce((a, [la]) => a + la, 0) / all.length) * Math.PI / 180);
  const X = (lng: number) => lng * k, Y = (lat: number) => -lat;
  const xs = all.map(([, lo]) => X(lo)), ys = all.map(([la]) => Y(la));
  let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  // 한 줄에 놓인 곳도 그릴 수 있게 가장 좁은 폭을 둔다, 둘레 여백 10%
  const span = Math.max(maxX - minX, maxY - minY, 0.002);
  const fit = (lo: number, hi: number) => { const m = (lo + hi) / 2, h = Math.max(hi - lo, span * 0.35) / 2; return [m - h, m + h]; };
  [minX, maxX] = fit(minX, maxX); [minY, maxY] = fit(minY, maxY);
  const padX = (maxX - minX) * 0.1, padY = (maxY - minY) * 0.1;
  minX -= padX; maxX += padX; minY -= padY; maxY += padY;
  const w = maxX - minX, h = maxY - minY, big = Math.max(w, h);
  const at = (lat: number, lng: number) => ({ x: (X(lng) - minX) / w, y: (Y(lat) - minY) / h });
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const pt = (lat: number, lng: number, name: string, no?: number): MapPt => { const p = at(lat, lng); return { x: r3(p.x), y: r3(p.y), name, ...(no ? { no } : {}) }; };
  const ordered = (list: typeof withPos) => [...list].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || a.order - b.order);
  const dayList = days.map((d, i) => ({ i, pts: ordered(withPos.filter((p) => p.day === d)).map((p, j) => pt(p.lat, p.lng, p.name, j + 1)) }))
    .filter((d) => d.pts.length)
    .map((d) => ({ label: `${d.i + 1}일째`, color: DAY_COLORS[d.i % DAY_COLORS.length], pts: d.pts }));
  const set = new Set(days);
  const loose = withPos.filter((p) => !p.day || !set.has(p.day)).sort((a, b) => a.order - b.order).map((p) => pt(p.lat, p.lng, p.name));
  return { kind: 'map', w: r3(w / big), h: r3(h / big), days: dayList, loose, stay: stay ? pt(stay.lat, stay.lng, stay.name) : null };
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
    photo: pickCover([], x.coverPlace ?? null),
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

  const stayPos = stayB?.lat != null && stayB?.lng != null ? { name: stayB.title, lat: stayB.lat, lng: stayB.lng }
    : t.stay?.lat != null && t.stay?.lng != null ? { name: t.stay.name, lat: t.stay.lat, lng: t.stay.lng } : null;
  const map = routeMap(days, x.plan, stayPos);
  if (map) pages.push(map);
  const noOf = new Map<string, number>();
  for (const [i, d] of days.entries()) {
    const dm = map?.days.find((m) => m.label === `${i + 1}일째`);
    dm?.pts.forEach((p) => noOf.set(`${d}|${p.name}`, p.no!));
  }

  // 하루 한 쪽: 비행기·숙소 시각 + 그날 일정 (시각 순, 시각 없는 곳은 뒤에 담은 차례대로)
  const dated = new Set(days);
  days.forEach((day, i) => {
    const plan = x.plan.filter((p) => p.day === day).sort((a, b) => a.order - b.order)
      .map((p) => ({ time: p.time, name: p.name, ...(p.info ? { info: p.info } : {}), ...(p.kind ? { kind: p.kind } : {}), ...(noOf.has(`${day}|${p.name}`) ? { no: noOf.get(`${day}|${p.name}`) } : {}) }));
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
    x.coverPlace ? `표지 ${x.coverPlace.credit} (위키미디어 공용)` : '',
  ].filter(Boolean);
  pages.push({ kind: 'back', at: atKo(c?.at ?? x.guide?.at ?? `${days[0] ?? '2026-01'}`), sources });

  return { title: t.title, dates, pages };
}

/** 파일 이름: 글자(모든 말)·숫자·공백·. _ - 만 (데스크톱 앱이 바꾸는 기호는 뺀다) */
export function bookFileName(title: string, first: string | null, what: '가이드북' | '여행책' = '가이드북'): string {
  const clean = title.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim();
  return `보라핀 ${what} - ${clean}${first ? ` ${first}` : ''}.html`;
}

/* ── 다녀온 뒤 '여행책' (12-21): 같은 쪽 틀에 우리가 한 일·이야기·사진을 ── */
export interface StoryInput extends BookInput {
  trip: BookInput['trip'] & { status?: Trip['status'] };
  plan: (BookInput['plan'][number] & { done?: boolean; doneDay?: string | null; again?: boolean })[];
  notes: { text: string; by: string; day?: string | null; openAt?: string }[];
  photos: { id: string; taken: string | null; w: number; h: number; takenGuess: boolean }[];
  /** 우리 장소 기록 (다녀왔어요): 한 줄 평·또 갈래 */
  recs: { name: string; kind: string; verdict: 'again' | 'once' | 'meh' | null; reviews: Record<string, string>; lat?: number; lng?: number }[];
  today: string;
}

/** 우리 장소 평가 글 (lib/placeRecs.ts VERDICTS와 같은 말 — 그쪽은 firebase를 불러 여기서 못 씀) */
const VERDICT_KO = { again: '또 갈래요', once: '한 번이면 충분', meh: '별로' } as const;
const RANK = { again: 0, once: 1, meh: 2 } as const;

/** 표지 사진: 날짜 있는 가로 사진 중 먼저 찍은 것 → 가로 사진 → 아무 사진 → 그 도시 사진 */
export function pickCover(photos: StoryInput['photos'], place: { src: string; credit: string } | null): CoverPhoto | null {
  const by = (a: StoryInput['photos'][number], b: StoryInput['photos'][number]) => (a.taken ?? '9').localeCompare(b.taken ?? '9');
  const wide = (p: StoryInput['photos'][number]) => p.w >= p.h;
  const p = [...photos].sort(by).find((q) => wide(q) && !q.takenGuess && q.taken) ?? photos.find(wide) ?? photos[0];
  if (p) return { kind: 'trip', id: p.id };
  return place ? { kind: 'place', src: place.src, credit: place.credit } : null;
}

export function buildStoryBook(x: StoryInput): Book {
  const base = buildGuideBook(x);
  const days = tripDays(x.trip.when);
  const dayOf = (p: StoryInput['plan'][number]) => p.doneDay ?? p.day;
  const did = x.plan.filter((p) => p.done);
  const planNames = new Set(did.map((p) => p.name));
  const recsOnly = x.recs.filter((r) => !planNames.has(r.name));
  const placeCount = did.length + recsOnly.length;
  const open = x.notes.filter((n) => !n.openAt || n.openAt <= x.today);
  const sealed = x.notes.filter((n) => n.openAt && n.openAt > x.today);
  const pages: BookPage[] = [];

  const cover = base.pages[0];
  if (cover.kind === 'cover') pages.push({ ...cover, kicker: '다녀온 여행', photo: pickCover(x.photos, x.coverPlace ?? null) });

  const parts = [x.photos.length ? `사진 ${x.photos.length}장` : '', open.length ? `이야기 ${open.length}개` : ''].filter(Boolean);
  const lastPart = parts[parts.length - 1] ?? '';
  const left = parts.length ? `${parts.join('과 ')}${lastPart.endsWith('장') ? '을' : '를'} 남겼어요.` : '';
  const line = `${days.length ? `${days.length}일 동안 ` : ''}${placeCount ? `${placeCount}곳에 ${left ? `가고, ${left}` : '다녀왔어요.'}` : left || '다녀왔어요.'}`;
  const sealedBy = new Map<string, number>();
  sealed.forEach((n) => sealedBy.set(n.openAt!, (sealedBy.get(n.openAt!) ?? 0) + 1));
  const sealedLine = [...sealedBy].sort().map(([d, n]) => `${d.slice(0, 4)}년 ${md(d)}에 열리는 편지 ${n}통`).join(', ');
  pages.push({
    kind: 'look', line,
    hopes: Object.values(x.trip.hopes ?? {}).filter(Boolean),
    again: [...new Set([...did.filter((p) => p.again).sort((a, b) => a.order - b.order).map((p) => p.name), ...x.recs.filter((r) => r.verdict === 'again').map((r) => r.name)])],
    ...(sealedLine ? { sealed: `${sealedLine}이 있어요.` } : {}),
  });

  const stayB = (x.trip.bookings ?? []).find((b) => b.kind === 'stay');
  const stayPos = stayB?.lat != null && stayB?.lng != null ? { name: stayB.title, lat: stayB.lat, lng: stayB.lng }
    : x.trip.stay?.lat != null && x.trip.stay?.lng != null ? { name: x.trip.stay.name, lat: x.trip.stay.lat, lng: x.trip.stay.lng } : null;
  const recPts = recsOnly.filter((r) => r.lat != null && r.lng != null).map((r, i) => ({ name: r.name, day: null, time: null, info: '', order: 1000 + i, lat: r.lat, lng: r.lng }));
  const map = routeMap(days, [...did.map((p) => ({ ...p, day: dayOf(p) })), ...recPts], stayPos);
  if (map) pages.push(map);
  const noOf = new Map<string, number>();
  days.forEach((d, i) => map?.days.find((m) => m.label === `${i + 1}일째`)?.pts.forEach((p) => noOf.set(`${d}|${p.name}`, p.no!)));

  days.forEach((day, i) => {
    const items = did.filter((p) => dayOf(p) === day).sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || a.order - b.order)
      .map((p) => ({ time: p.time, name: p.name, ...(p.info ? { info: p.info } : {}), ...(p.kind ? { kind: p.kind } : {}), ...(noOf.has(`${day}|${p.name}`) ? { no: noOf.get(`${day}|${p.name}`) } : {}) }));
    const notes = open.filter((n) => n.day === day).map((n) => ({ text: n.text, by: n.by }));
    const photos = x.photos.filter((p) => p.taken?.startsWith(day)).sort((a, b) => a.taken!.localeCompare(b.taken!)).slice(0, 6).map((p) => p.id);
    pages.push({ kind: 'story', n: i + 1, day, label: `${i + 1}일째 · ${md(day)} (${dow(day)})`, items, notes, photos });
  });
  if (x.recs.length) {
    pages.push({
      kind: 'places',
      items: [...x.recs].sort((a, b) => (a.verdict ? RANK[a.verdict] : 3) - (b.verdict ? RANK[b.verdict] : 3)).map((r) => ({
        name: r.name, kind: r.kind,
        ...(r.verdict ? { verdict: VERDICT_KO[r.verdict] } : {}),
        reviews: Object.entries(r.reviews).filter(([, t]) => t?.trim()).map(([by, text]) => ({ by, text })),
      })),
    });
  }
  const set = new Set(days);
  const loose = open.filter((n) => !n.day || !set.has(n.day)).map((n) => ({ text: n.text, by: n.by }));
  if (loose.length) pages.push({ kind: 'notes', notes: loose });
  pages.push({ kind: 'memo' });
  const back = base.pages[base.pages.length - 1];
  if (back.kind === 'back') pages.push({ ...back, sources: back.sources.filter((s) => !s.startsWith('나라 준비') && !s.startsWith('한마디')) });
  return { title: base.title, dates: base.dates, pages };
}
