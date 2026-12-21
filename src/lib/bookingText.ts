import data from '../data/airlines.json';
import iata from '../data/iata.json';
import type { Booking } from './types';

/**
 * 전자항공권·숙소 예약증 PDF에서 뽑은 '글'을 예약 칸으로 바꾼다 (순수 함수 — 폰 안에서만 돈다).
 * - 뽑는 것: 편명·공항·날짜·시각·예약번호 / 숙소 이름·주소·체크인·체크아웃·예약번호.
 * - 뽑지 않는 것: 이름, 항공권 번호, 여권번호, 전화, 카드 — 그런 칸은 아예 읽지 않는다.
 * 결과는 사용자가 확인하고 고친 뒤에만 저장한다 (components/BookingPdf.tsx). 원본 파일과 글은 버린다.
 */

type Airline = { name: string; bag?: string };
const AIRLINES = data.list as Record<string, Airline>;
const AIRPORT_KO = data.airports as Record<string, string>;
// 도시 코드(TYO·OSA 등)도 공항처럼 받아 준다. 이름은 iata.json의 첫 도시
const CITY_OF: Record<string, string> = {};
for (const [city, code] of Object.entries(iata as Record<string, string>)) CITY_OF[code] ??= city;
const AIRPORTS = new Set([...Object.keys(AIRPORT_KO), ...Object.keys(CITY_OF)]);
const airportName = (c: string) => AIRPORT_KO[c] ?? CITY_OF[c] ?? c;

export type ReadKind = 'flight' | 'stay' | 'none' | 'empty';
export interface ReadResult { kind: ReadKind; items: Booking[] }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const p2 = (n: number) => String(n).padStart(2, '0');

function realDate(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCMonth() === m - 1 ? `${y}-${p2(m)}-${p2(d)}` : null;
}
/** 해가 없는 날: 여행 날(ref)에서 반년 안쪽이 되는 해로 */
function guessYear(m: number, d: number, ref: string): string | null {
  const ry = +ref.slice(0, 4);
  const r = Date.parse(ref);
  for (const y of [ry, ry + 1, ry - 1]) {
    const s = realDate(y, m, d);
    if (s && Math.abs(Date.parse(s) - r) <= 183 * 86400_000) return s;
  }
  return realDate(ry, m, d);
}

export interface Found { i: number; end: number; ymd: string }

/** 글 속 날짜를 모두 (자리 순서로). ref는 여행 첫날 'YYYY-MM-DD' */
export function findDates(text: string, ref: string): Found[] {
  const out: Found[] = [];
  const add = (i: number, len: number, ymd: string | null) => {
    if (!ymd || out.some((f) => i < f.end && i + len > f.i)) return;
    out.push({ i, end: i + len, ymd });
  };
  const run = (re: RegExp, fn: (m: RegExpExecArray) => string | null) => { for (const m of text.matchAll(re)) add(m.index!, m[0].length, fn(m as RegExpExecArray)); };
  const mon = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;
  const yy = (s: string | undefined) => (s ? (s.length === 2 ? 2000 + +s : +s) : null);
  // 2026-12-23 · 2026.12.23 · 2026/12/23 · 2026년 12월 23일
  run(/(?<!\d)(20\d\d)\s*(?:[-./]|년)\s*(\d{1,2})\s*(?:[-./]|월)\s*(\d{1,2})(?!\d)\s*일?/g, (m) => realDate(+m[1], +m[2], +m[3]));
  // 12월 23일 (해 없음)
  run(/(?<!\d)(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, (m) => guessYear(+m[1], +m[2], ref));
  // December 23, 2026 · Dec 23 2026
  run(new RegExp(`(?<![A-Za-z])${MON}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d\\d)(?!\\d)`, 'gi'), (m) => realDate(+m[3], mon(m[1]), +m[2]));
  // 23DEC26 · 23DEC · 23 Dec 2026 · 23 December 2026 (뒤 숫자가 시각이면 해로 먹지 않는다)
  run(new RegExp(`(?<![\\dA-Za-z])(\\d{1,2})\\s?${MON}(?![a-z])(?:\\s?(20\\d\\d)|(\\d\\d))?(?![\\d:])`, 'gi'), (m) => {
    const y = yy(m[3] ?? m[4]);
    return y ? realDate(y, mon(m[2]), +m[1]) : guessYear(mon(m[2]), +m[1], ref);
  });
  return out.sort((a, b) => a.i - b.i);
}

interface FoundTime { i: number; hm: string }
function findTimes(text: string): FoundTime[] {
  const out: FoundTime[] = [];
  for (const m of text.matchAll(/(?:(오전|오후)\s*)?(?<!\d)(\d{1,2})\s?:\s?([0-5]\d)(?!\d)(?:\s*([AaPp])\.?\s?[Mm]\.?(?![A-Za-z]))?/g)) {
    let h = +m[2];
    const pm = m[1] === '오후' || (m[4] ?? '').toLowerCase() === 'p';
    const am = m[1] === '오전' || (m[4] ?? '').toLowerCase() === 'a';
    if (pm && h < 12) h += 12;
    if (am && h === 12) h = 0;
    if (h > 23) continue;
    out.push({ i: m.index! + (m[1] ? m[0].indexOf(m[2]) : 0), hm: `${p2(h)}:${m[3]}` });
  }
  return out;
}

const nextDay = (ymd: string) => new Date(Date.parse(ymd) + 86400_000).toISOString().slice(0, 10);
const blank = (o: Partial<Booking>): Booking => ({ id: '', kind: 'etc', title: '', date: null, time: null, code: '', memo: '', end: null, endTime: null, addr: '', ...o });

// ── 예약번호 ─────────────────────────────────────────────
const LABEL_SEP = '(?:\\s*\\([^)\\n]{0,12}\\))?\\s*[:：#]?\\s*';
const FLIGHT_CODE_LABEL = '(?:예약\\s*번호|예약\\s*코드|Booking\\s*(?:Reference|Ref\\.?|Code|No\\.?|Number)|Reservation\\s*(?:Number|No\\.?|Code)|PNR|Record\\s*Locator|Confirmation\\s*(?:Number|No\\.?|Code))';
const STAY_CODE_LABEL = '(?:예약\\s*확인\\s*번호|예약\\s*번호|확인\\s*번호|Booking\\s*(?:ID|Number|No\\.?|Reference)|Confirmation\\s*(?:Number|No\\.?|Code)|Reservation\\s*(?:Number|No\\.?|ID)|Itinerary\\s*(?:Number|No\\.?))';

/** 항공 예약번호(PNR)는 6자리. 칸 이름 뒤 몇 줄 안에서 찾되 승객 이름(HWANG/BORA)·칸 이름 낱말은 건너뛴다 */
const NOT_PNR = new Set(['NUMBER', 'STATUS', 'ISSUED', 'TICKET', 'PERSON', 'ADULTS', 'SEARCH', 'RECORD', 'FLIGHT', 'AIRWAY']);
/** 예약번호들을 나온 차례대로 (구간마다 다른 예약번호를 주는 여행사: 트립닷컴) */
function flightCodes(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(new RegExp(FLIGHT_CODE_LABEL, 'gi'))) {
    const tail = text.slice(m.index! + m[0].length, m.index! + m[0].length + 90);
    for (const t of tail.matchAll(/(?<![A-Za-z0-9/])([A-Za-z0-9]{2,})(?![A-Za-z0-9])(\s*\/)?/g)) {
      if (t[2]) continue; // 성/이름
      if (/^\s*\((?:성|이름|First|Last)/.test(tail.slice(t.index! + t[0].length))) continue; // HONG (성) GILDONG (이름)
      const w = t[1].toUpperCase();
      if (w.length !== 6 || t[1] !== w || NOT_PNR.has(w) || /^\d+$/.test(w)) continue;
      if (FLIGHT_ONE.test(w)) continue;
      if (!out.includes(w)) out.push(w);
      break;
    }
  }
  return out;
}
function stayCode(text: string): string {
  for (const m of text.matchAll(new RegExp(`${STAY_CODE_LABEL}${LABEL_SEP}([A-Za-z0-9][A-Za-z0-9.\\-]{2,24}[A-Za-z0-9])(?![A-Za-z0-9])`, 'gi'))) {
    if (/\d/.test(m[1])) return m[1];
  }
  return '';
}

// ── 항공권 ───────────────────────────────────────────────
const CODES = Object.keys(AIRLINES).sort((a, b) => b.length - a.length).join('|');
const FLIGHT_RE = new RegExp(`(?<![A-Za-z0-9])(${CODES})\\s?(\\d{1,4})(?![\\d:])`, 'g');
const FLIGHT_ONE = new RegExp(`^(${CODES})\\d{1,4}$`);

/** 공항 이름으로도 (트립닷컴: '김포국제공항', 'Taipei Songshan Airport') — 코드가 없는 표 */
const PORT_EN: Record<string, string> = { Incheon: 'ICN', Gimpo: 'GMP', Gimhae: 'PUS', Jeju: 'CJU', Songshan: 'TSA', Taoyuan: 'TPE', Kaohsiung: 'KHH', Narita: 'NRT', Haneda: 'HND', Kansai: 'KIX', Fukuoka: 'FUK', 'New Chitose': 'CTS', Naha: 'OKA', Changi: 'SIN', Suvarnabhumi: 'BKK', 'Don Mueang': 'DMK', 'Noi Bai': 'HAN', 'Tan Son Nhat': 'SGN', 'Da Nang': 'DAD', 'Hong Kong': 'HKG', Macau: 'MFM', Pudong: 'PVG', Hongqiao: 'SHA' };
const KO_PORTS = Object.entries(AIRPORT_KO).sort((a, b) => b[1].length - a[1].length);
function portsIn(seg: string): string[] {
  const found: { i: number; c: string }[] = [];
  for (const m of seg.matchAll(/(?<![A-Za-z])([A-Z]{3})(?![A-Za-z])/g)) if (AIRPORTS.has(m[1])) found.push({ i: m.index!, c: m[1] });
  for (const [c, ko] of KO_PORTS) for (const m of seg.matchAll(new RegExp(`${ko}(?:\\s?국제)?\\s?공항`, 'g'))) found.push({ i: m.index!, c });
  for (const [en, c] of Object.entries(PORT_EN)) for (const m of seg.matchAll(new RegExp(`${en}\\s+(?:International\\s+)?Airport`, 'g'))) found.push({ i: m.index!, c });
  const out: string[] = [];
  for (const f of found.sort((a, b) => a.i - b.i)) if (out.at(-1) !== f.c) out.push(f.c);
  return out;
}
const nearest = (ds: Found[], at: number) => [...ds].sort((a, b) => Math.abs(a.i - at) - Math.abs(b.i - at))[0];

/** 전자항공권 글 → 비행기 예약들 (편마다 하나) */
export function parseFlightText(raw: string, ref: string): Booking[] {
  const text = raw.replace(/[\u2236\uFF1A]/g, ':'); // '∶'(비율 기호)·'：'(전각)도 시각 구분으로
  const hits = [...text.matchAll(FLIGHT_RE)]
    .filter((m) => +m[2] > 0)
    .map((m) => ({ i: m.index!, end: m.index! + m[0].length, no: `${m[1]}${+m[2]}` }));
  const codes = flightCodes(text);
  const code = codes[0] ?? '';
  const out: Booking[] = [];
  // 편명이 출발·도착 시각 '뒤'에 오는 표 (트립닷컴): 첫 편명 앞에 시각이 둘 이상 있으면 그 편의 글은 앞쪽에서 찾는다
  const trailing = hits.length > 0 && findTimes(text.slice(0, hits[0].i)).length >= 2;
  const keep = (b: Booking, no: string) => {
    const same = out.findIndex((x) => x.title.split(' ')[0] === no && x.date === b.date);
    const filled = (x: Booking) => [x.end, x.endTime, x.title.includes('→')].filter(Boolean).length;
    if (same < 0) out.push(b);
    else if (filled(b) > filled(out[same])) out[same] = b;
  };
  if (trailing) {
    hits.forEach((h, k) => {
      const from = Math.max(k ? hits[k - 1].end : 0, h.i - 400);
      const win = text.slice(from, h.i);
      const times = findTimes(win);
      if (!times.length) return;
      const t1 = times.length >= 2 ? times[times.length - 2] : times[times.length - 1];
      const t2 = times.length >= 2 ? times[times.length - 1] : undefined;
      const lineStart = win.lastIndexOf('\n', t1.i) + 1;
      const dates = findDates(win.slice(lineStart), ref).map((d) => ({ ...d, i: d.i + lineStart }));
      const date = nearest(dates.filter((d) => !t2 || d.i < t2.i), t1.i)?.ymd ?? null;
      if (!date) return;
      let end = t2 ? nearest(dates.filter((d) => d.i > t1.i), t2.i)?.ymd ?? null : null;
      if (end && end < date) end = null;
      if (!end && t2) end = t2.hm < t1.hm ? nextDay(date) : date;
      const ports = portsIn(win.slice(lineStart));
      const route = ports.length >= 2 ? ` ${airportName(ports[0])}→${airportName(ports[1])}` : '';
      keep(blank({ kind: 'flight', title: `${h.no}${route}`, date, time: t1.hm, end, endTime: t2?.hm ?? null, code }), h.no);
    });
  }
  if (!trailing) hits.forEach((h, k) => {
    const nextOther = hits.slice(k + 1).find((x) => x.no !== h.no);
    const fwd = text.slice(h.end, Math.min(nextOther?.i ?? text.length, h.end + 400));
    const lineStart = text.lastIndexOf('\n', h.i) + 1;
    const back = text.slice(Math.max(lineStart, h.i - 40), h.i);
    const times = findTimes(fwd);
    const dates = findDates(fwd, ref);
    const t1 = times[0];
    const t2 = times[1];
    const date = dates.find((d) => !t1 || d.i < t1.i)?.ymd ?? findDates(back, ref).at(-1)?.ymd ?? null;
    let end = t1 && t2 ? dates.find((d) => d.i > t1.i && d.i < t2.i)?.ymd ?? null : null;
    const ports = portsIn(t2 ? fwd.slice(0, t2.i) : fwd);
    if (!date || !t1) return; // 편명처럼 생긴 글자일 뿐
    if (!end && t2) end = t2.hm < t1.hm ? nextDay(date) : date;
    const route = ports.length >= 2 ? ` ${airportName(ports[0])}→${airportName(ports[1])}` : '';
    keep(blank({ kind: 'flight', title: `${h.no}${route}`, date, time: t1.hm, end, endTime: t2?.hm ?? null, code }), h.no);
  });
  // 구간마다 예약번호가 다르면(나온 차례 = 편 차례) 하나씩 나눠 준다
  out.sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  if (codes.length > 1 && codes.length === out.length) out.forEach((b, i) => { b.code = codes[i]; });
  return out;
}

// ── 숙소 ─────────────────────────────────────────────────
const NAMED = /^\s*(?:Hotel\s*Name|Property\s*Name|Accommodation|숙소\s*명|숙소\s*이름|호텔\s*명|호텔\s*이름|숙박\s*시설\s*명?)\s*[:：]?\s*(.+)$/im;
const BARE = /^\s*(?:Hotel|Property|숙소|호텔)\s*[:：]\s*(.+)$/im;
const ADDR = /^\s*(?:Hotel\s*Address|Property\s*Address|Address|숙소\s*주소|주소)\s*[:：]?\s*(.+)$/im;
const HEADING = /(confirm|receipt|voucher|itinerary|booking|invoice|확인|영수|바우처|예약|일정)/i;

const CHECK_LABEL = /(?:Check[\s-]?(?:in|out)|체크\s*(?:인|아웃))(?![a-z])/i;
function dateTimeAfter(text: string, label: RegExp, ref: string): { date: string; time: string | null } | null {
  for (const m of text.matchAll(label)) {
    // 'Check-in voucher' 같은 제목 줄은 칸 이름이 아니다
    const lineEnd0 = text.indexOf('\n', m.index!);
    if (HEADING.test(text.slice(m.index! + m[0].length, lineEnd0 < 0 ? undefined : lineEnd0))) continue;
    const tail = text.slice(m.index! + m[0].length, m.index! + m[0].length + 90);
    const d = findDates(tail, ref)[0];
    if (!d) continue;
    // 시각은 같은 줄, 없으면 다음 칸 이름(체크아웃 등) 전까지 몇 줄 안에서 (트립닷컴: 다음 줄 'After 3:00 PM')
    const rest = tail.slice(d.end);
    const next = rest.search(CHECK_LABEL);
    return { date: d.ymd, time: findTimes(next < 0 ? rest.slice(0, 50) : rest.slice(0, next))[0]?.hm ?? null };
  }
  return null;
}

/** 주소: 줄이 쉼표로 끝나면 다음 줄까지 (트립닷컴은 우편번호가 다음 줄로) */
function addrOf(text: string): string {
  const m = ADDR.exec(text);
  if (!m) return '';
  let a = m[1].trim();
  if (/,$/.test(a)) {
    const after = text.slice(m.index! + m[0].length).replace(/^\r?\n/, '');
    const nl = after.split('\n')[0]?.trim() ?? '';
    if (nl && !/[:：]/.test(nl) && nl.length <= 80) a = `${a} ${nl}`;
  }
  return a;
}

/** 숙소 예약증 글 → 숙소 예약 하나 (체크인 날짜가 없으면 null) */
export function parseStayText(text: string, ref: string): Booking | null {
  const cin = dateTimeAfter(text, /(?:Check[\s-]?in|체크\s*인)(?![a-z])/gi, ref);
  if (!cin) return null;
  const cout = dateTimeAfter(text, /(?:Check[\s-]?out|체크\s*아웃)(?![a-z])/gi, ref);
  let title = (NAMED.exec(text)?.[1] ?? BARE.exec(text)?.[1] ?? '').trim();
  if (!title) {
    const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
    // 제목 줄('Check-in voucher')이 아니라 칸 이름 'Check-in'이 나오기 전 몇 줄에서
    const stop = lines.findIndex((l) => /check[\s-]?in|체크\s*인/i.test(l) && !HEADING.test(l));
    title = lines.slice(0, stop < 0 ? 6 : Math.min(stop, 8)).find((l) => !HEADING.test(l) && !/[:：]/.test(l) && !/^\W*\d/.test(l) && !/^\+?[\d\s()-]{7,}$/.test(l) && l.length <= 80) ?? '';
  }
  return blank({
    kind: 'stay',
    title: title.slice(0, 80),
    date: cin.date,
    time: cin.time,
    end: cout && cout.date >= cin.date ? cout.date : null,
    endTime: cout?.time ?? null,
    addr: addrOf(text).slice(0, 200),
    code: stayCode(text).slice(0, 40),
  });
}

/** 글 → 항공권이면 비행기들, 아니면 숙소, 글자가 거의 없으면 'empty'(사진만 있는 PDF) */
export function readBookingText(text: string, ref: string): ReadResult {
  if (text.replace(/\s+/g, '').length < 20) return { kind: 'empty', items: [] };
  const flights = parseFlightText(text, ref);
  if (flights.length) return { kind: 'flight', items: flights.slice(0, 8) };
  const stay = parseStayText(text, ref);
  return stay ? { kind: 'stay', items: [stay] } : { kind: 'none', items: [] };
}

// ── pdf.js 글 조각 잇기 ─────────────────────────────────
export interface PdfItem { str: string; hasEOL?: boolean; transform?: number[]; width?: number; height?: number }

/** 조각을 줄로 잇는다. 자리를 알면 붙어 있는 조각은 띄우지 않는다(한 글자씩 쪼개진 한글) */
export function joinPdfLines(items: PdfItem[]): string {
  const lines: string[] = [];
  let cur = '';
  let prev: PdfItem | null = null;
  for (const it of items) {
    const s = it.str;
    if (s.trim()) {
      const px = prev?.transform?.[4];
      const x = it.transform?.[4];
      const touching = prev && px != null && x != null && prev.width != null && Math.abs(x - (px + prev.width)) < Math.max(1, (it.height ?? it.transform![0] ?? 10) * 0.15) && Math.abs((it.transform![5] ?? 0) - (prev.transform![5] ?? 0)) < 2;
      cur = !cur ? s.trim() : touching && !/\s$/.test(prev!.str) && !/^\s/.test(s) ? cur + s.trim() : `${cur} ${s.trim()}`;
      prev = it;
    }
    if (it.hasEOL) { if (cur.trim()) lines.push(cur.replace(/\s+/g, ' ').trim()); cur = ''; prev = null; }
  }
  if (cur.trim()) lines.push(cur.replace(/\s+/g, ' ').trim());
  return lines.join('\n');
}

// ── 수하물 규정 ─────────────────────────────────────────
/** 예약 이름 맨 앞 편명에서 항공사 */
export function airlineOf(title: string): (Airline & { code: string }) | null {
  const m = /^\s*([A-Z0-9]{2})\s?\d{1,4}(?!\d)/.exec(title);
  const a = m && AIRLINES[m[1]];
  return a ? { code: m![1], ...a } : null;
}

/** 공식 수하물 안내 주소, 없으면 '항공사 수하물 규정' 검색 */
export function baggageLink(title: string): { name: string; url: string; official: boolean } | null {
  const a = airlineOf(title);
  if (!a) return null;
  return a.bag
    ? { name: a.name, url: a.bag, official: true }
    : { name: a.name, url: `https://www.google.com/search?q=${encodeURIComponent(`${a.name} 수하물 규정`)}`, official: false };
}
