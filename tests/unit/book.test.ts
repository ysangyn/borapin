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
    stay: { name: '중산 호텔', lat: 25.053, lng: 121.52 },
    hopes: { a: '야시장에서 실컷 먹기' },
  },
  plan: [
    { name: '지우펀', day: '2026-12-24', time: '13:00', info: '버스로', kind: 'see', order: 1, lat: 25.109, lng: 121.845 },
    { name: '닝샤 야시장', day: '2026-12-23', time: '19:00', info: '', kind: 'eat', order: 2, lat: 25.056, lng: 121.515 },
    { name: '융캉제', day: null, time: null, info: '', kind: 'eat', order: 3, lat: 25.033, lng: 121.529 },
    { name: '스린 야시장', day: '2026-12-24', time: '19:00', info: '', kind: 'eat', order: 4, lat: 25.088, lng: 121.524 },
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
  assert.deepEqual(kinds(b), ['cover', 'glance', 'entry', 'arrive', 'map', 'day', 'day', 'day', 'day', 'loose', 'areas', 'money', 'buy', 'phrases', 'sos', 'packing', 'memo', 'back']);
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
  // 지도 쪽 번호가 하루 쪽에도: 첫날 1번 닝샤 야시장
  assert.equal(d1.items[2].no, 1);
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

test('동선 지도 (12-21): 자리 있는 곳을 날마다 다른 색 번호로, 숙소는 집 표시, 인터넷 없이 그릴 수 있게 0~1 좌표로', () => {
  const m = buildGuideBook(input()).pages.find((p) => p.kind === 'map');
  assert.ok(m && m.kind === 'map');
  assert.equal(m.days.length, 2); // 23일(닝샤), 24일(지우펀·스린) — 자리 없는 날은 빠짐
  assert.deepEqual(m.days.map((d) => d.label), ['1일째', '2일째']);
  assert.deepEqual(m.days[1].pts.map((p) => [p.no, p.name]), [[1, '지우펀'], [2, '스린 야시장']]);
  assert.notEqual(m.days[0].color, m.days[1].color);
  assert.deepEqual(m.loose.map((p) => p.name), ['융캉제']);
  assert.ok(m.stay);
  for (const p of [...m.days.flatMap((d) => d.pts), ...m.loose, m.stay!]) {
    assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1, `${JSON.stringify(p)}`);
  }
  // 북쪽이 위: 지우펀(동쪽)이 닝샤(서쪽)보다 오른쪽, 스린(북쪽)이 융캉제(남쪽)보다 위
  const pt = (n: string) => [...m.days.flatMap((d) => d.pts), ...m.loose].find((p) => p.name === n)!;
  assert.ok(pt('지우펀').x > pt('닝샤 야시장').x);
  assert.ok(pt('스린 야시장').y < pt('융캉제').y);
  // 가로세로 비율을 지킨다 (위도에 따른 경도 줄임)
  assert.ok(m.w > 0 && m.h > 0);
});

test('자리 있는 곳이 둘보다 적으면 지도 쪽은 없다', () => {
  const b = buildGuideBook(input({ plan: [{ name: '지우펀', day: '2026-12-24', time: null, info: '', kind: 'see', order: 1, lat: 25.1, lng: 121.8 }], trip: { ...input().trip, stay: { name: '중산 호텔' } } }));
  assert.ok(!b.pages.some((p) => p.kind === 'map'));
});
