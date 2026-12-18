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
  const only = { at: D.at, countries: { TWN: D.countries.TWN } };
  const r = prepCoverage(only, ['TWN', 'JPN', 'VNM'], ['JPN', 'VNM', 'TWN']);
  assert.deepEqual(r, { total: 3, filled: ['TWN'], next: ['JPN', 'VNM'] });
});

test('묶음 1 (12-18 공식 자료 대조): 일본·베트남·태국·필리핀·중국·홍콩·마카오가 대만과 같은 틀로 채워져 있다', () => {
  for (const id of ['JPN', 'VNM', 'THA', 'PHL', 'CHN', 'HKG', 'MAC']) assert.ok(D.countries[id], `${id} 없음`);
  const c = D.countries;
  // 여권: 일본·중국은 머무는 동안, 베트남·태국·필리핀은 입국일 기준 6개월, 홍콩·마카오는 '떠나는 날 뒤로' 1개월·3개월
  assert.deepEqual(['JPN', 'VNM', 'THA', 'PHL', 'CHN', 'HKG', 'MAC'].map((id) => c[id].passport.months), [0, 6, 6, 6, 0, 1, 3]);
  assert.equal(c.HKG.passport.afterStay, true);
  assert.equal(c.MAC.passport.afterStay, true);
  assert.equal(c.VNM.passport.afterStay, undefined);
  // 입국 서류: 공식 주소와 작성할 수 있는 때
  const entry = (id: string) => c[id].entry.map((e) => [e.url, e.open]);
  assert.deepEqual(entry('THA'), [['https://tdac.immigration.go.th/', 2]]);
  assert.deepEqual(entry('PHL'), [['https://etravel.gov.ph/', 3]]);
  assert.deepEqual(entry('VNM'), [['https://prearrival.immigration.gov.vn/', 3]]);
  assert.deepEqual(entry('CHN'), [['https://s.nia.gov.cn/ArrivalCardFillingPC/', undefined]]);
  assert.deepEqual(entry('JPN'), [['https://services.digital.go.jp/en/visit-japan-web/', undefined]]);
  assert.deepEqual(entry('HKG'), []);
  assert.deepEqual(entry('MAC'), []);
  // 전자담배를 못 가져가는 곳
  for (const id of ['VNM', 'THA', 'HKG', 'MAC']) assert.ok(c[id].ban.some((b) => /전자담배/.test(b.t)), `${id} 전자담배`);
  assert.ok(c.JPN.ban.some((b) => /고기/.test(b.t)));
  // 급할 때: 공관 전화 (각 공관 누리집 대조)
  const tel = (id: string) => [c[id].sos.mission.tel, c[id].sos.mission.after];
  assert.deepEqual(tel('JPN'), ['+81-3-3452-7611', '+81-70-2153-5454']);
  assert.deepEqual(tel('VNM'), ['+84-24-3771-0404', '+84-90-402-6126']);
  assert.deepEqual(tel('THA'), ['+66-2-481-6000', '+66-81-914-5803']);
  assert.deepEqual(tel('PHL'), ['+63-2-8856-9210', '+63-917-817-5703']);
  assert.deepEqual(tel('CHN'), ['+86-10-8531-0700', '+86-186-1173-0089']);
  assert.deepEqual(tel('HKG'), ['+852-2529-4141', '+852-9731-0092']);
  assert.deepEqual(tel('MAC'), tel('HKG'));
  // 지역 공관: 누르면 걸리는 전화로
  assert.ok(c.JPN.sos.mission.more!.some((m) => /오사카/.test(m.name) && m.tel === '+81-6-4256-2345'));
  assert.ok(c.VNM.sos.mission.more!.some((m) => /다낭/.test(m.name)));
});

test('묶음 2 (12-18 공식 자료 대조): 싱가포르·말레이시아·인도네시아·괌·사이판·미국·호주가 대만과 같은 틀로 채워져 있다', () => {
  const ids = ['SGP', 'MYS', 'IDN', 'GUM', 'MNP', 'USA', 'AUS'];
  for (const id of ids) assert.ok(D.countries[id], `${id} 없음`);
  const c = D.countries;
  // 여권: 싱가포르·말레이시아·인도네시아는 입국일 기준 6개월, 미국(괌·사이판 포함)·호주는 머무는 동안
  assert.deepEqual(ids.map((id) => c[id].passport.months), [6, 6, 6, 0, 0, 0, 0]);
  for (const id of ids) assert.equal(c[id].passport.afterStay, undefined, id);
  // 입국 서류: 공식 주소와 작성할 수 있는 때 (도착 며칠 전부터)
  const entry = (id: string) => c[id].entry.map((e) => [e.url, e.open]);
  assert.deepEqual(entry('SGP'), [['https://eservices.ica.gov.sg/sgarrivalcard/', 3]]);
  assert.deepEqual(entry('MYS'), [['https://imigresen-online.imi.gov.my/mdac/main', 3]]);
  assert.deepEqual(entry('IDN').slice(0, 2), [['https://allindonesia.imigrasi.go.id/', 3], ['https://evisa.imigrasi.go.id/', undefined]]);
  assert.ok(c.IDN.entry.some((e) => /발리/.test(e.t)));
  assert.deepEqual(entry('GUM'), [['https://g-cnmi-eta.cbp.dhs.gov/', undefined], ['https://cqa.guam.gov/', 3]]);
  assert.deepEqual(entry('MNP'), [['https://g-cnmi-eta.cbp.dhs.gov/', undefined]]);
  assert.deepEqual(entry('USA'), [['https://esta.cbp.dhs.gov/', undefined]]);
  assert.equal(c.AUS.entry.length, 1);
  assert.match(c.AUS.entry[0].t, /ETA/);
  // 가져가면 안 되는 것
  for (const t of [/전자담배/, /껌/, /담배/]) assert.ok(c.SGP.ban.some((b) => t.test(b.t)), `SGP ${t}`);
  assert.ok(c.USA.ban.some((b) => /고기/.test(b.t)));
  assert.ok(c.AUS.ban.some((b) => /음식/.test(b.t)));
  // 급할 때: 긴급 번호와 공관 전화 (각 공관 누리집 대조)
  const nums = (id: string) => c[id].sos.nums.map((n) => n.n);
  assert.deepEqual(nums('SGP'), ['999', '995']);
  assert.deepEqual(nums('MYS'), ['999']);
  assert.deepEqual(nums('IDN'), ['110', '113']);
  for (const id of ['GUM', 'MNP', 'USA']) assert.deepEqual(nums(id), ['911'], id);
  assert.deepEqual(nums('AUS'), ['000']);
  const tel = (id: string) => [c[id].sos.mission.tel, c[id].sos.mission.after];
  assert.deepEqual(tel('SGP'), ['+65-6256-1188', '+65-9654-3528']);
  assert.deepEqual(tel('MYS'), ['+60-3-4251-2336', '+60-17-623-8343']);
  assert.deepEqual(tel('IDN'), ['+62-21-2967-2555', '+62-811-852-446']);
  assert.deepEqual(tel('GUM'), ['+1-671-647-6488', undefined]);
  assert.deepEqual(tel('MNP'), tel('GUM'));
  assert.deepEqual(tel('USA'), ['+1-202-939-5600', '+1-202-641-8761']);
  assert.deepEqual(tel('AUS'), ['+61-2-6270-4100', '+61-408-815-922']);
  // 지역 공관
  assert.ok(c.MYS.sos.mission.more!.some((m) => /코타키나발루/.test(m.name) && m.tel === '+60-88-206-110'));
  assert.ok(c.IDN.sos.mission.more!.some((m) => /발리/.test(m.name) && m.tel === '+62-361-9588-040'));
  assert.ok(c.USA.sos.mission.more!.some((m) => /로스앤젤레스/.test(m.name) && m.after === '+1-213-700-1147'));
  assert.ok(c.USA.sos.mission.more!.some((m) => /호놀룰루/.test(m.name)));
  assert.ok(c.AUS.sos.mission.more!.some((m) => /시드니/.test(m.name) && m.after === '+61-403-546-058'));
});

test('여권: 떠나는 날 뒤로 세는 나라 (홍콩 1개월·마카오 3개월)', () => {
  // 12-23 입국, 12-26 출국. 홍콩은 1-26까지 남아 있어야
  assert.equal(passportCheck(1, '2026-12-23', '2027-01-26', '2026-12-26', true).ok, true);
  assert.equal(passportCheck(1, '2026-12-23', '2027-01-25', '2026-12-26', true).ok, false);
  assert.match(passportCheck(1, '2026-12-23', '2027-01-25', '2026-12-26', true).line, /2027년 1월 26일/);
  // 입국일 기준이면 1-23까지
  assert.equal(passportCheck(1, '2026-12-23', '2027-01-25', '2026-12-26').ok, true);
});

test('지역 공관 전화도 +국가번호 모양이어야 한다', () => {
  const bad = JSON.parse(JSON.stringify(D.countries.TWN));
  bad.sos.mission.more = [{ name: '어디 총영사관', tel: '06-1234-5678' }];
  assert.match(prepProblems('X', bad).join(' | '), /지역 공관/);
});
