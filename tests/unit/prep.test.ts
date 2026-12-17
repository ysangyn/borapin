import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { entryWindow, passportCheck, prepCoverage, prepProblems, type PrepData } from '../../src/lib/prep';

const D = JSON.parse(fs.readFileSync('src/data/prep.json', 'utf8')) as PrepData;
const WORLD = JSON.parse(fs.readFileSync('src/data/world.json', 'utf8')) as { cities: { c: string }[] };

test('채운 나라는 모든 칸이 있고, 공식 링크·기준 달이 있고, 가격 숫자가 없다', () => {
  const ids = new Set(WORLD.cities.map((c) => c.c));
  for (const [id, c] of Object.entries(D.countries)) {
    assert.ok(ids.has(id), `${id}: world.json에 없는 나라`);
    assert.deepEqual(prepProblems(id, c), [], `${id}`);
  }
});

test('빠진 칸을 잡아낸다 (틀이 무너지지 않게)', () => {
  const bad = JSON.parse(JSON.stringify(D.countries.TWN));
  bad.entry[0].url = 'http://example.com';
  bad.money = [];
  bad.ban[0].d = '벌금 20만 대만달러예요';
  delete bad.sos.mission.tel;
  const p = prepProblems('X', bad).join(' | ');
  assert.match(p, /entry.*https/);
  assert.match(p, /money/);
  assert.match(p, /가격 숫자/);
  assert.match(p, /mission/);
});

test('대만: 입국신고서는 공식 주소·도착 7일 전부터, 여권은 입국일 기준 6개월 (12-17 공식 자료 대조)', () => {
  const t = D.countries.TWN;
  assert.equal(t.passport.months, 6);
  const twac = t.entry.find((e) => /TWAC/.test(t.entry[0].t) && e.open != null)!;
  assert.equal(twac.url, 'https://twac.immigration.gov.tw/');
  assert.equal(twac.open, 7);
  assert.deepEqual(t.sos.nums.map((n) => n.n), ['110', '119']);
});

test('작성할 수 있는 때: 도착 7일 전부터', () => {
  const e = { t: 'x', d: 'y', url: 'https://a.b', label: 'l', open: 7 };
  assert.deepEqual(entryWindow(e, '2026-12-23', '2026-12-10'), { state: 'before', from: '2026-12-16', line: '12월 16일부터 작성할 수 있어요' });
  assert.equal(entryWindow(e, '2026-12-23', '2026-12-17')?.state, 'open');
  assert.match(entryWindow(e, '2026-12-23', '2026-12-17')!.line, /지금 작성할 수 있어요/);
  assert.equal(entryWindow(e, '2026-12-23', '2026-12-24')?.state, 'after');
  assert.equal(entryWindow({ ...e, open: undefined }, '2026-12-23', '2026-12-10'), null);
  assert.equal(entryWindow(e, null, '2026-12-10'), null);
});

test('여권 남은 기간: 입국일 기준 6개월', () => {
  assert.equal(passportCheck(6, '2026-12-23', '2027-06-23').ok, true);
  assert.equal(passportCheck(6, '2026-12-23', '2027-06-22').ok, false);
  assert.match(passportCheck(6, '2026-12-23', '2027-06-22').line, /2027년 6월 23일/);
  // 머무는 동안만 유효하면 되는 나라(0개월)는 돌아오는 날까지
  assert.equal(passportCheck(0, '2026-12-23', '2026-12-26', '2026-12-26').ok, true);
  assert.equal(passportCheck(0, '2026-12-23', '2026-12-25', '2026-12-26').ok, false);
  // 달 끝: 8월 31일 + 6개월 = 2월 말
  assert.equal(passportCheck(6, '2026-08-31', '2027-02-28').ok, true);
});

test('채움 보고: 세계 도시의 나라 중 몇 곳을 채웠나, 다음 차례', () => {
  const r = prepCoverage(D, ['TWN', 'JPN', 'VNM'], ['JPN', 'VNM', 'TWN']);
  assert.deepEqual(r, { total: 3, filled: ['TWN'], next: ['JPN', 'VNM'] });
});
