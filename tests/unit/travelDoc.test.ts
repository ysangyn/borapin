import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanMiles, cleanPassportNo, expiryNotice, maskPassportNo, tripPassport, validExpiry, PASSPORT_KEY } from '../../src/lib/travelDoc';

test('여권 만료일: 날짜 모양만 받는다', () => {
  assert.equal(validExpiry('2031-05-20'), true);
  assert.equal(validExpiry('2031-13-20'), false);
  assert.equal(validExpiry('20310520'), false);
  assert.equal(validExpiry(''), false);
});

test('마일리지: 빈 줄 빼고, 길이 자르고, 열 개까지', () => {
  const m = cleanMiles([{ air: ' 대한항공 ', no: ' 1234 5678 9012 ' }, { air: '', no: '' }, { air: '아시아나', no: '' }, ...Array.from({ length: 12 }, (_, i) => ({ air: `항공${i}`, no: `${i}` }))]);
  assert.deepEqual(m[0], { air: '대한항공', no: '1234 5678 9012' });
  assert.equal(m.length, 10);
  assert.ok(m.every((x) => x.air && x.no && x.air.length <= 20 && x.no.length <= 30));
});

test('여권번호: 영문·숫자만 대문자로, 화면에는 가려서', () => {
  assert.equal(cleanPassportNo(' m123a4567 '), 'M123A4567');
  assert.equal(cleanPassportNo('M123-45 67!'), 'M1234567');
  assert.equal(cleanPassportNo('x'.repeat(30)).length, 12);
  assert.equal(maskPassportNo('M123A4567'), 'M12••••••');
  assert.equal(maskPassportNo(''), '');
});

test('여권번호는 사람마다 다른 칸에, 이 기기에만 (칸 이름에 계정 번호)', () => {
  assert.equal(PASSPORT_KEY('abc'), 'bp.passportNo.abc');
});

test('만료 알림: 1년 안이면 알려 주고, 6개월 안이면 서두르라고, 지났으면 지났다고', () => {
  assert.equal(expiryNotice('2030-01-01', '2026-12-17'), null);
  assert.match(expiryNotice('2027-10-01', '2026-12-17')!.line, /9개월 남았어요/);
  assert.equal(expiryNotice('2027-10-01', '2026-12-17')!.level, 'soon');
  assert.equal(expiryNotice('2027-05-01', '2026-12-17')!.level, 'warn');
  assert.match(expiryNotice('2027-05-01', '2026-12-17')!.line, /6개월 이상/);
  assert.equal(expiryNotice('2026-12-01', '2026-12-17')!.level, 'expired');
});

test('여행마다: 그 나라 기준이 있으면 그 기준으로, 없으면 6개월로 조심스럽게', () => {
  const days = ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'];
  // 대만: 입국일 기준 6개월
  assert.equal(tripPassport(days, 6, '2027-06-23')!.ok, true);
  const bad = tripPassport(days, 6, '2027-06-01')!;
  assert.equal(bad.ok, false);
  assert.equal(bad.sure, true);
  assert.match(bad.line, /2027년 6월 23일까지는 남아 있어야/);
  // 기준을 모르는 나라: 6개월 미만이면 '확인해 보세요'
  const unk = tripPassport(days, undefined, '2027-03-01')!;
  assert.equal(unk.ok, false);
  assert.equal(unk.sure, false);
  assert.match(unk.line, /확인/);
  // 머무는 동안만 유효하면 되는 나라
  assert.equal(tripPassport(days, 0, '2026-12-26')!.ok, true);
  assert.equal(tripPassport(days, 0, '2026-12-25')!.ok, false);
  // 날짜나 만료일이 없으면 판단하지 않는다
  assert.equal(tripPassport([], 6, '2027-06-23'), null);
  assert.equal(tripPassport(days, 6, null), null);
  // 여행 중에 끝나는 여권은 기준을 몰라도 확실히 안 됨
  assert.equal(tripPassport(days, undefined, '2026-12-24')!.sure, true);
});
