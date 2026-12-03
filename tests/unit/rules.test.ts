import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holidaysIn, moveHint, needsAdapter, packHints, sunTimes } from '../../src/lib/rules';

const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));

test('해 뜨고 지는 시각: 타이베이 12월 23일은 6시 반쯤 뜨고 5시 10분쯤 진다 (UTC+8)', () => {
  const s = sunTimes(25.03, 121.56, '2026-12-23', 480)!;
  assert.ok(Math.abs(toMin(s.rise) - toMin('06:34')) <= 8, s.rise);
  assert.ok(Math.abs(toMin(s.set) - toMin('17:12')) <= 8, s.set);
});

test('해 시각: 서울 6월 21일은 5시 10분쯤 뜨고 7시 57분쯤 진다', () => {
  const s = sunTimes(37.57, 126.98, '2026-06-21', 540)!;
  assert.ok(Math.abs(toMin(s.rise) - toMin('05:11')) <= 8, s.rise);
  assert.ok(Math.abs(toMin(s.set) - toMin('19:57')) <= 8, s.set);
});

test('해 시각: 한겨울 북극권은 해가 안 뜬다', () => {
  assert.equal(sunTimes(78.2, 15.6, '2026-12-21', 60), null);
});

test('이동 어림: 가까우면 걸어서, 멀면 탈것으로', () => {
  const a = { lat: 25.0346, lng: 121.5218 }; // 중정기념당
  const b = { lat: 25.0330, lng: 121.5297 }; // 융캉제 (800m쯤)
  const c = { lat: 25.0340, lng: 121.5645 }; // 타이베이 101 (4km쯤)
  const w = moveHint(a, b);
  assert.equal(w.how, 'walk');
  assert.match(w.text, /^걸어서 1\d분$/);
  const r = moveHint(a, c);
  assert.equal(r.how, 'ride');
  assert.match(r.text, /^탈것으로 \d+분쯤$/);
  assert.match(moveHint(a, { lat: 25.109, lng: 121.845 }).text, /^탈것으로/); // 지우펀
});

test('여행 날짜에 걸린 공휴일', () => {
  const hs = [{ d: '2026-12-25', name: 'Constitution Day' }, { d: '2027-01-01', name: "New Year's Day" }];
  assert.deepEqual(holidaysIn(hs, '2026-12-23', '2026-12-26').map((h) => h.d), ['2026-12-25']);
  assert.deepEqual(holidaysIn(hs, '2026-12-10', '2026-12-20'), []);
});

test('콘센트: C·F형이 없으면 어댑터', () => {
  assert.equal(needsAdapter('A(110V)'), true);
  assert.equal(needsAdapter('A·I(220V)'), true);
  assert.equal(needsAdapter('A·C(220V)'), false);
  assert.equal(needsAdapter('G(220V)'), true);
  assert.equal(needsAdapter('C·F(230V)'), false);
  assert.equal(needsAdapter(''), false);
});

test('날씨·콘센트로 챙길 것: 비 잦은 겨울, 더운 우기', () => {
  const winter = { hi: Array(12).fill(18), lo: Array(12).fill(13), r: Array(12).fill(9) };
  assert.deepEqual(packHints(winter, 12, 'A(110V)'), ['접는 우산', '젖어도 되는 신발', '아침저녁 겉옷', '콘센트 어댑터']);
  const hot = { hi: Array(12).fill(32), lo: Array(12).fill(25), r: Array(12).fill(2) };
  assert.deepEqual(packHints(hot, 7, 'C·F(220V)'), ['선크림', '모자', '얇은 옷', '벌레 기피제']);
  assert.deepEqual(packHints(null, null), []);
});

test('가기 좋은 달: 선선하고 덜 젖는 달, 이어진 달은 묶어서', async () => {
  const { bestMonths, monthsText } = await import('../../src/lib/rules');
  const taipei = { hi: [19, 20, 22, 26, 29, 32, 34, 33, 31, 27, 24, 21], r: [9, 11, 11, 10, 11, 10, 7, 9, 9, 8, 7, 7] };
  const seoul = { hi: [2, 5, 11, 18, 23, 27, 29, 30, 26, 20, 12, 4], r: [3, 3, 5, 6, 6, 8, 14, 12, 7, 4, 6, 4] };
  assert.deepEqual(bestMonths(seoul), [4, 5, 9, 10]);
  assert.equal(monthsText(bestMonths(seoul)), '4·5, 9·10월');
  assert.deepEqual(bestMonths(taipei), [11, 12]);
  const rainy = { hi: Array(12).fill(31), r: [12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 9, 12] };
  assert.equal(bestMonths(rainy).length, 2); // 맞는 달이 없으면 가장 나은 두 달
  assert.equal(monthsText([3, 4, 5, 10, 11]), '3~5, 10·11월');
  assert.deepEqual(bestMonths(null), []);
});
