import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildGuideBook, bookFileName, type BookInput } from '../../src/lib/book';
import { prepFor, CONSULAR_CALL } from '../../src/lib/prep';
import { GUIDES } from '../../src/lib/guides';
import type { PhraseData } from '../../src/lib/phrases';

const PH = JSON.parse(fs.readFileSync('src/data/phrases.json', 'utf8')) as PhraseData;
const WORLD = JSON.parse(fs.readFileSync('src/data/world.json', 'utf8')) as { cities: { c: string; city: string; cur: string; lang: string; plug: string; tz: number }[] };
const city = WORLD.cities.find((c) => c.city === '타이베이')!;

const input = (over: Partial<BookInput> = {}): BookInput => ({
  trip: {
    title: '타이베이 여행',
    when: { p: 'day', y: 2026, m: 12, d: 23, d2: 26 },
    places: [{ t: 'country', id: 'TWN', city: '타이베이' }],
    bookings: [
      { id: '1', kind: 'flight', title: 'CI161 인천→타오위안', date: '2026-12-23', time: '09:00', endTime: '10:40', code: 'QK7P2M', memo: '' },
      { id: '2', kind: 'stay', title: '중산 호텔', date: '2026-12-23', time: '15:00', end: '2026-12-26', endTime: '11:00', code: '', memo: '', addr: '台北市中山區南京西路1號' },
      { id: '3', kind: 'flight', title: 'CI160 타오위안→인천', date: '2026-12-26', time: '11:50', code: 'QK7P2M', memo: '' },
    ],
    packing: [{ t: '여권', who: null, done: true }, { t: '우산', who: null, done: false }],
    stay: { name: '중산 호텔' },
    hopes: { a: '야시장에서 실컷 먹기' },
  },
  plan: [
    { name: '지우펀', day: '2026-12-24', time: '13:00', info: '버스로', kind: 'see', order: 1 },
    { name: '닝샤 야시장', day: '2026-12-23', time: '19:00', info: '', kind: 'eat', order: 2 },
    { name: '융캉제', day: null, time: null, info: '', kind: 'eat', order: 3 },
  ],
  country: prepFor('TWN'),
  countryName: '대만',
  guide: GUIDES['TWN:타이베이'],
  city,
  phrases: PH.langs.tw?.items ?? PH.langs.zh.items,
  consular: CONSULAR_CALL,
  ...over,
});

const kinds = (b: ReturnType<typeof buildGuideBook>) => b.pages.map((p) => p.kind);

test('가이드북 쪽 차례: 표지 → 한눈에 → 입국 → 도착해서 → 하루씩 → 날짜 안 정한 곳 → 동네·근교 → 돈·교통 → 사 올 것 → 한마디 → 급할 때 → 준비물 → 메모 → 뒤표지', () => {
  const b = buildGuideBook(input());
  assert.deepEqual(kinds(b), ['cover', 'glance', 'entry', 'arrive', 'day', 'day', 'day', 'day', 'loose', 'areas', 'money', 'buy', 'phrases', 'sos', 'packing', 'memo', 'back']);
  assert.equal(b.title, '타이베이 여행');
  assert.match(b.dates, /2026년 12월 23일/);
  assert.match(b.dates, /3박 4일/);
  // 표지: 첫날 가는 편과 숙소
  const cover = b.pages[0];
  assert.ok(cover.kind === 'cover');
  assert.equal(cover.go, 'CI161 인천→타오위안 · 09:00');
  assert.equal(cover.stay, '중산 호텔');
});

test('하루 쪽: 그날 일정을 시각 순으로, 비행기·숙소 시각이 그날 앞뒤에', () => {
  const days = buildGuideBook(input()).pages.filter((p) => p.kind === 'day');
  const d1 = days[0];
  assert.ok(d1.kind === 'day');
  assert.match(d1.label, /1일째 · 12월 23일 \(수\)/);
  assert.deepEqual(d1.items.map((i) => i.name), ['CI161 인천→타오위안', '중산 호텔 체크인', '닝샤 야시장']);
  assert.equal(d1.items[0].time, '09:00');
  assert.match(d1.items[0].info ?? '', /10:40 도착/);
  const d4 = days[3];
  assert.ok(d4.kind === 'day');
  assert.deepEqual(d4.items.map((i) => i.name), ['중산 호텔 체크아웃', 'CI160 타오위안→인천']);
  // 비어 있는 날도 쪽은 남긴다 (손으로 적을 줄)
  const d3 = days[2];
  assert.ok(d3.kind === 'day');
  assert.equal(d3.items.length, 0);
});

test('한눈에: 숙소 현지 주소와 예약번호, 돈·말·콘센트·시차', () => {
  const g = buildGuideBook(input()).pages.find((p) => p.kind === 'glance');
  assert.ok(g && g.kind === 'glance');
  assert.equal(g.stay?.addr, '台北市中山區南京西路1號');
  assert.ok(g.flights.some((f) => f.code === 'QK7P2M'));
  const row = (k: string) => g.rows.find((r) => r.k === k)?.v;
  assert.equal(row('돈'), 'TWD 대만달러');
  assert.match(row('콘센트') ?? '', /A\(110V\)/);
  assert.match(row('콘센트') ?? '', /어댑터/);
  assert.equal(row('시차'), '한국보다 1시간 늦어요');
});

test('입국·급할 때는 손으로 정리한 자료 그대로 (기준 달 함께), 한마디는 12문장, 묶음마다 두 문장', () => {
  const b = buildGuideBook(input());
  const e = b.pages.find((p) => p.kind === 'entry');
  assert.ok(e && e.kind === 'entry');
  assert.equal(e.items[0].url, 'https://twac.immigration.gov.tw/');
  assert.match(e.items[0].when ?? '', /12월 16일부터/);
  assert.ok(e.bans.some((x) => /고기/.test(x.t)));
  const s = b.pages.find((p) => p.kind === 'sos');
  assert.ok(s && s.kind === 'sos');
  assert.deepEqual(s.nums.map((n) => n.n), ['110', '119']);
  assert.equal(s.consular, CONSULAR_CALL);
  const ph = b.pages.find((p) => p.kind === 'phrases');
  assert.ok(ph && ph.kind === 'phrases');
  assert.equal(ph.items.length, 12);
  assert.ok(ph.items.some((x) => x.g === '급할 때'));
  const back = b.pages.at(-1)!;
  assert.ok(back.kind === 'back');
  assert.match(back.at, /2026년 12월/);
});

test('빈 자료는 쪽을 만들지 않는다 (국내·가이드 없는 도시)', () => {
  const b = buildGuideBook(input({ country: null, guide: null, city: null, phrases: null, plan: [], trip: { ...input().trip, places: [{ t: 'kr', code: '11' }], bookings: [], packing: [] } }));
  assert.deepEqual(kinds(b), ['cover', 'glance', 'day', 'day', 'day', 'day', 'memo', 'back']);
});

test('여권번호·만료일은 가이드북에 들어가지 않는다 (입력에 없음)', () => {
  const s = JSON.stringify(buildGuideBook(input()));
  assert.ok(!/passNo|passExp|여권번호/.test(s));
});

test('파일 이름: 글자·숫자·공백·._- 만', () => {
  assert.equal(bookFileName('타이베이 여행 (겨울)', '2026-12-23'), '보라핀 가이드북 - 타이베이 여행 겨울 2026-12-23.html');
  assert.equal(bookFileName('A&B #1', null), '보라핀 가이드북 - AB 1.html');
});
