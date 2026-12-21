import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepTodos, prepProgress } from '../../src/lib/prepList';
import { prepFor } from '../../src/lib/prep';
import type { Booking } from '../../src/lib/types';

const TWN = prepFor('TWN')!;
const base = {
  abroad: true,
  country: TWN,
  plug: 'A(110V)',
  first: '2026-12-23',
  last: '2026-12-26',
  today: '2026-12-10',
  bookings: [] as Booking[],
  packing: [] as { t: string; who: string | null; done: boolean }[],
  passport: 'none' as const,
  ticked: [] as string[],
};
const ids = (l: ReturnType<typeof prepTodos>) => l.map((x) => x.id);
const by = (l: ReturnType<typeof prepTodos>, id: string) => l.find((x) => x.id === id)!;

test('떠나기 전 할 일 (대만): 지금(여권·예약·돈·데이터·어댑터·앱·준비물) → 떠나기 가까이(입국신고서·가방 점검·가이드북) → 돌아올 때', () => {
  const l = prepTodos(base);
  assert.deepEqual(ids(l), ['passport', 'flight', 'stay', 'arrive', 'insurance', 'money', 'data', 'plug', 'apps', 'packing', 'entry:0', 'checkin', 'bag', 'book', 'back']);
  // 지금 / 떠나기 가까이 / 돌아올 때 세 묶음
  assert.deepEqual([...new Set(l.map((x) => x.when))], ['now', 'go', 'back']);
  assert.equal(by(l, 'entry:0').when, 'go');
  assert.equal(by(l, 'bag').when, 'go');
  assert.equal(by(l, 'back').when, 'back');
});

test('입국신고서: 아직 열리기 전이면 언제부터인지, 열리면 지금 할 일', () => {
  assert.equal(by(prepTodos(base), 'entry:0').state, 'later');
  assert.match(by(prepTodos(base), 'entry:0').line, /12월 16일부터/);
  const open = by(prepTodos({ ...base, today: '2026-12-21' }), 'entry:0');
  assert.equal(open.state, 'todo');
  assert.equal(open.act?.kind, 'url');
  assert.equal(open.act && 'href' in open.act ? open.act.href : '', 'https://twac.immigration.gov.tw/');
  // 표시하면 끝 (사람이 하는 일만 체크로)
  assert.equal(by(prepTodos({ ...base, today: '2026-12-21', ticked: ['entry:0'] }), 'entry:0').state, 'done');
});

test('저절로 아는 것은 체크 없이: 예약·여권·준비물', () => {
  const flight: Booking = { id: 'a', kind: 'flight', title: 'CI161', date: '2026-12-23', time: '09:00', code: '', memo: '' };
  const stayNoAddr: Booking = { id: 'b', kind: 'stay', title: '중산 호텔', date: '2026-12-23', time: null, code: '', memo: '' };
  let l = prepTodos({ ...base, bookings: [flight, stayNoAddr], ticked: ['flight', 'stay', 'packing'] });
  assert.equal(by(l, 'flight').state, 'done');
  assert.equal(by(l, 'flight').auto, true);
  // 숙소는 현지 글자 주소까지 있어야 끝 (택시 기사님께 보여 줄 것)
  assert.equal(by(l, 'stay').state, 'todo');
  assert.match(by(l, 'stay').line, /주소/);
  l = prepTodos({ ...base, bookings: [flight, { ...stayNoAddr, addr: '台北市中山區' }] });
  assert.equal(by(l, 'stay').state, 'done');
  // 체크를 눌러도 저절로 아는 칸은 자료대로 (예약이 없으면 끝이 아님)
  assert.equal(by(prepTodos({ ...base, ticked: ['flight'] }), 'flight').state, 'todo');
  // 여권: 적지 않음 → 할 일, 모자람 → 경고, 넉넉 → 끝
  assert.equal(by(l, 'passport').state, 'todo');
  assert.equal(by(prepTodos({ ...base, passport: { ok: false, line: '모자라요' } }), 'passport').state, 'warn');
  assert.equal(by(prepTodos({ ...base, passport: { ok: true, line: '넉넉해요' } }), 'passport').state, 'done');
  // 준비물: 없음 → 만들기, 일부 → n/m, 다 → 끝
  assert.match(by(l, 'packing').t, /준비물 목록/);
  const half = prepTodos({ ...base, packing: [{ t: '여권', who: null, done: true }, { t: '우산', who: null, done: false }] });
  assert.match(by(half, 'packing').t, /1\/2/);
  assert.equal(by(half, 'packing').state, 'todo');
  assert.equal(by(prepTodos({ ...base, packing: [{ t: '여권', who: null, done: true }] }), 'packing').state, 'done');
});

test('나라에 맞춰: 어댑터는 콘센트가 다를 때만, 가방 점검은 반입 금지가 있을 때만, 국내 여행은 해외 칸 없이', () => {
  assert.ok(!ids(prepTodos({ ...base, plug: 'C·F(230V)' })).includes('plug'));
  assert.match(by(prepTodos(base), 'plug').t, /어댑터/);
  assert.match(by(prepTodos(base), 'bag').line, /고기·육가공품/);
  assert.match(by(prepTodos(base), 'apps').t, /Uber/);
  const kr = prepTodos({ ...base, abroad: false, country: null, plug: null });
  assert.deepEqual(ids(kr), ['stay', 'packing', 'book']);
});

test('진행: 끝낸 것 / 전체, 아직 열리지 않은 칸도 셈에 든다', () => {
  const l = prepTodos({ ...base, ticked: ['money', 'data', 'plug'] });
  const p = prepProgress(l);
  assert.equal(p.total, l.length);
  assert.equal(p.done, 3);
});

test('공항에서 숙소 가는 길·여행자보험·모바일 체크인 (12-21 사용자)', () => {
  const getIn = [{ t: '타오위안 공항 → 시내', d: '공항철도로 타이베이역까지.' }, { t: '쑹산 공항 → 시내', d: '공항이 시내에 있어요. MRT 갈색선으로 바로.' }];
  const flight = { id: 'a', kind: 'flight' as const, title: 'TW667 김포→쑹산', date: '2026-12-23', time: '11:10', code: '', memo: '' };
  const l = prepTodos({ ...base, getIn, bookings: [flight] });
  // 도착 공항(쑹산)에 맞는 길을 골라 준다
  assert.match(by(l, 'arrive').line, /쑹산 공항 → 시내 — 공항이 시내에 있어요/);
  assert.equal(by(l, 'arrive').when, 'now');
  // 비행기가 없으면 길 이름들만
  assert.match(by(prepTodos({ ...base, getIn }), 'arrive').line, /타오위안 공항 → 시내 · 쑹산 공항 → 시내/);
  assert.equal(by(l, 'insurance').when, 'now');
  assert.match(by(l, 'insurance').line, /떠나기 전/);
  // 모바일 체크인: 비행기 예약에서 항공사 이름
  const ck = by(l, 'checkin');
  assert.equal(ck.when, 'go');
  assert.match(ck.t, /모바일 체크인/);
  assert.match(ck.line, /항공사마다/);
  // 국내 여행·비행기 없는 여행엔 체크인 칸이 없다
  assert.ok(!ids(prepTodos({ ...base, abroad: false, country: null, plug: null })).includes('checkin'));
});
