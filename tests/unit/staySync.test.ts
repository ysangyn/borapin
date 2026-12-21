import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncStayBooking } from '../../src/lib/staySync';
import type { Booking } from '../../src/lib/types';

const days = ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'];

test("'어디서 자요?'에서 고른 숙소는 숙소 예약이 된다 (12-21 사용자: 넣는 길이 많아 헷갈림 → 정보 하나로)", () => {
  const out = syncStayBooking([], { name: 'Hotel Proverbs', lat: 25.05, lng: 121.52, addr: '台北市中山區' }, days, () => 'x1');
  assert.deepEqual(out, [{ id: 'x1', kind: 'stay', title: 'Hotel Proverbs', date: '2026-12-23', time: null, end: '2026-12-26', endTime: null, code: '', memo: '', addr: '台北市中山區', lat: 25.05, lng: 121.52 }]);
});

test('같은 숙소 예약이 이미 있으면 새로 만들지 않고 빈 자리·주소만 채운다', () => {
  const b: Booking = { id: 'b', kind: 'stay', title: 'hotel proverbs', date: '2026-12-23', time: '15:00', end: '2026-12-26', endTime: '11:00', code: 'ORD1', memo: '' };
  const out = syncStayBooking([b], { name: 'Hotel Proverbs', lat: 25.05, lng: 121.52, addr: '台北市' }, days, () => 'x');
  assert.equal(out.length, 1);
  assert.deepEqual([out[0].lat, out[0].lng, out[0].addr, out[0].time, out[0].code], [25.05, 121.52, '台北市', '15:00', 'ORD1']);
});

test('다른 숙소 예약만 있으면(숙소를 옮기는 여행) 그 예약은 그대로 두고 새 숙소를 더한다', () => {
  const b: Booking = { id: 'b', kind: 'stay', title: 'Taipei Hamp Court Palace', date: '2026-12-25', time: '15:00', end: '2026-12-26', endTime: '11:00', code: '', memo: '' };
  const out = syncStayBooking([b], { name: '중산 호텔' }, days, () => 'n');
  assert.equal(out.length, 2);
  assert.deepEqual(out[0], b);
  assert.equal(out[1].title, '중산 호텔');
  // 다음 숙소에 들어가는 날 나온다 (23~25일 · 25~26일)
  assert.deepEqual([out[1].date, out[1].end], ['2026-12-23', '2026-12-25']);
  // 이름이 비었으면 아무것도 바꾸지 않는다
  assert.deepEqual(syncStayBooking([b], { name: '  ' }, days, () => 'n'), [b]);
});
