import type { Booking } from './types';

/**
 * 숙소는 정보 하나로 (12-21 사용자: 넣는 길이 많아 헷갈림).
 * 계획하기 '어디서 자요?'에서 고른 숙소를 숙소 예약(bookings)에 맞춘다:
 * - 같은 이름의 숙소 예약이 있으면 비어 있는 자리·주소만 채운다 (시각·예약번호는 그대로)
 * - 없으면 첫날 체크인, 다음 숙소에 들어가는 날(없으면 마지막 날) 체크아웃으로 하나 만든다
 */
export function syncStayBooking(
  bookings: Booking[],
  stay: { name: string; lat?: number; lng?: number; addr?: string },
  days: string[],
  newId: () => string,
): Booking[] {
  const name = stay.name.trim();
  if (!name) return bookings;
  const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const i = bookings.findIndex((b) => b.kind === 'stay' && key(b.title) === key(name));
  if (i >= 0) {
    const b = bookings[i];
    const filled: Booking = {
      ...b,
      ...(b.lat == null && stay.lat != null && stay.lng != null ? { lat: stay.lat, lng: stay.lng } : {}),
      ...(!b.addr?.trim() && stay.addr ? { addr: stay.addr } : {}),
    };
    return bookings.map((x, k) => (k === i ? filled : x));
  }
  const first = days[0] ?? null, last = days[days.length - 1] ?? null;
  const nextIn = bookings.filter((b) => b.kind === 'stay' && b.date && first && b.date > first).map((b) => b.date!).sort()[0];
  return [...bookings, {
    id: newId(), kind: 'stay', title: name.slice(0, 80), date: first, time: null, end: nextIn ?? last, endTime: null, code: '', memo: '',
    ...(stay.addr ? { addr: stay.addr.slice(0, 200) } : {}),
    ...(stay.lat != null && stay.lng != null ? { lat: stay.lat, lng: stay.lng } : {}),
  }];
}
