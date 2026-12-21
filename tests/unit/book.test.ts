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

/* ── 다녀온 뒤 '여행책' (12-21) ── */
import { buildStoryBook, pickCover, type StoryInput } from '../../src/lib/book';

const story = (over: Partial<StoryInput> = {}): StoryInput => ({
  ...input(),
  trip: { ...input().trip, status: 'done' },
  plan: [
    { name: '닝샤 야시장', day: '2026-12-23', time: '19:00', info: '', kind: 'eat', order: 1, lat: 25.056, lng: 121.515, done: true, doneDay: '2026-12-23', again: true },
    { name: '지우펀', day: '2026-12-24', time: '13:00', info: '', kind: 'see', order: 2, lat: 25.109, lng: 121.845, done: true, doneDay: '2026-12-24' },
    { name: '스린 야시장', day: '2026-12-24', time: '19:00', info: '', kind: 'eat', order: 3, lat: 25.088, lng: 121.524, done: false },
    { name: '융캉제', day: null, time: null, info: '', kind: 'eat', order: 4, lat: 25.033, lng: 121.529, done: true, doneDay: '2026-12-25', again: true },
  ],
  notes: [
    { text: '야시장 굴전이 최고', by: '보라', day: '2026-12-23' },
    { text: '비 오는 지우펀도 좋았어', by: '영상', day: '2026-12-24' },
    { text: '1년 뒤에 열어 봐', by: '영상', day: null, openAt: '2027-12-24' },
    { text: '또 오자', by: '보라', day: null },
  ],
  photos: [
    { id: 'p3', taken: '2026-12-24T14:00', w: 4000, h: 3000, takenGuess: false },
    { id: 'p1', taken: '2026-12-23T19:30', w: 3000, h: 4000, takenGuess: false },
    { id: 'p2', taken: '2026-12-23T20:10', w: 4000, h: 3000, takenGuess: false },
    { id: 'p9', taken: null, w: 4000, h: 3000, takenGuess: true },
  ],
  recs: [],
  today: '2026-12-28',
  ...over,
});

test('여행책 쪽 차례: 표지(사진) → 돌아보면 → 동선(간 곳) → 하루씩(한 일·이야기·사진) → 날짜 없는 이야기 → 메모 → 뒤표지', () => {
  const b = buildStoryBook(story());
  assert.deepEqual(kinds(b), ['cover', 'look', 'map', 'story', 'story', 'story', 'story', 'notes', 'memo', 'back']); // 우리 장소 기록이 없으면 그 쪽은 없음
  const cover = b.pages[0];
  assert.ok(cover.kind === 'cover');
  assert.equal(cover.kicker, '다녀온 여행');
  assert.deepEqual(cover.photo, { kind: 'trip', id: 'p2' }); // 날짜 있는 가로 사진 중 가장 먼저 찍은 것
});

test('돌아보면: 한 줄 요약(숫자 카드 대신 문장), 떠나기 전 기대, 또 가고 싶은 곳, 아직 못 연 편지', () => {
  const l = buildStoryBook(story()).pages.find((p) => p.kind === 'look');
  assert.ok(l && l.kind === 'look');
  assert.equal(l.line, '4일 동안 3곳에 가고, 사진 4장과 이야기 3개를 남겼어요.');
  assert.deepEqual(l.hopes, ['야시장에서 실컷 먹기']);
  assert.deepEqual(l.again, ['닝샤 야시장', '융캉제']);
  assert.match(l.sealed ?? '', /2027년 12월 24일에 열리는 편지 1통/);
  // 조사: 사진만 있으면 '을', 아무것도 없으면 '다녀왔어요'
  const only = buildStoryBook(story({ notes: [] })).pages.find((p) => p.kind === 'look');
  assert.ok(only && only.kind === 'look');
  assert.equal(only.line, '4일 동안 3곳에 가고, 사진 4장을 남겼어요.');
  const none = buildStoryBook(story({ notes: [], photos: [] })).pages.find((p) => p.kind === 'look');
  assert.ok(none && none.kind === 'look');
  assert.equal(none.line, '4일 동안 3곳에 다녀왔어요.');
});

test('여행책 하루 쪽: 그날 간 곳(한 날 기준)·이야기·그날 찍은 사진(찍은 차례)', () => {
  const days = buildStoryBook(story()).pages.filter((p) => p.kind === 'story');
  const d1 = days[0];
  assert.ok(d1.kind === 'story');
  assert.deepEqual(d1.items.map((i) => i.name), ['닝샤 야시장']);
  assert.deepEqual(d1.notes, [{ text: '야시장 굴전이 최고', by: '보라' }]);
  assert.deepEqual(d1.photos, ['p1', 'p2']);
  const d3 = days[2];
  assert.ok(d3.kind === 'story');
  assert.deepEqual(d3.items.map((i) => i.name), ['융캉제']); // 날짜 안 정했던 곳도 간 날로
  // 동선 지도는 간 곳만
  const m = buildStoryBook(story()).pages.find((p) => p.kind === 'map');
  assert.ok(m && m.kind === 'map');
  assert.ok(!JSON.stringify(m).includes('스린 야시장'));
});

test('표지 사진 고르기: 여행 사진 → 없으면 그 도시 사진(출처 함께) → 없으면 없음', () => {
  assert.deepEqual(pickCover([{ id: 'a', taken: null, w: 10, h: 20, takenGuess: true }], null), { kind: 'trip', id: 'a' });
  assert.deepEqual(pickCover([], { src: '/media/taipei.webp', credit: '사진 Kim · CC BY-SA 4.0' }), { kind: 'place', src: '/media/taipei.webp', credit: '사진 Kim · CC BY-SA 4.0' });
  assert.equal(pickCover([], null), null);
  // 가이드북(떠나기 전)도 표지 사진: 도시 사진
  const g = buildGuideBook(input({ coverPlace: { src: '/media/taipei.webp', credit: '사진 Kim · CC BY-SA 4.0' } }));
  const c = g.pages[0];
  assert.ok(c.kind === 'cover');
  assert.deepEqual(c.photo, { kind: 'place', src: '/media/taipei.webp', credit: '사진 Kim · CC BY-SA 4.0' });
  const back = g.pages.at(-1)!;
  assert.ok(back.kind === 'back');
  assert.ok(back.sources.some((s) => s.includes('CC BY-SA 4.0')));
});

test('여행책: 우리 장소 기록(한 줄 평·또 갈래)도 간 곳으로 — 요약·또 가고 싶은 곳·우리 장소 쪽·동선', () => {
  const recs: StoryInput['recs'] = [
    { name: '아종 곱창국수', kind: 'food', verdict: 'again', reviews: { 보라: '줄 설 만해', 영상: '고수 빼고' }, lat: 25.044, lng: 121.507 },
    { name: '닝샤 야시장', kind: 'food', verdict: 'once', reviews: {} }, // 일정과 같은 곳은 한 번만 센다
  ];
  const b = buildStoryBook(story({ recs }));
  const l = b.pages.find((p) => p.kind === 'look');
  assert.ok(l && l.kind === 'look');
  assert.equal(l.line, '4일 동안 4곳에 가고, 사진 4장과 이야기 3개를 남겼어요.');
  assert.deepEqual(l.again, ['닝샤 야시장', '융캉제', '아종 곱창국수']);
  const pl = b.pages.find((p) => p.kind === 'places');
  assert.ok(pl && pl.kind === 'places');
  assert.deepEqual(pl.items.map((x) => [x.name, x.verdict]), [['아종 곱창국수', '또 갈래요'], ['닝샤 야시장', '한 번이면 충분']]);
  assert.deepEqual(pl.items[0].reviews, [{ by: '보라', text: '줄 설 만해' }, { by: '영상', text: '고수 빼고' }]);
  const m = b.pages.find((p) => p.kind === 'map');
  assert.ok(m && m.kind === 'map' && m.loose.some((p) => p.name === '아종 곱창국수'));
  // 간 곳이 하나도 없으면 '0곳에' 대신 남긴 것만
  const none = buildStoryBook(story({ plan: [], recs: [] })).pages.find((p) => p.kind === 'look');
  assert.ok(none && none.kind === 'look');
  assert.equal(none.line, '4일 동안 사진 4장과 이야기 3개를 남겼어요.');
});
