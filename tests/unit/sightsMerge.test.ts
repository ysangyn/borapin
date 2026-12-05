import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanName, mergeSights } from '../../scripts/sights-merge';

test('볼 곳 이름 다듬기: 괄호 꼬리와 뒤에 붙은 원어를 뗀다', () => {
  assert.equal(cleanName('여왕의 피라미드 (G III-B)'), '여왕의 피라미드');
  assert.equal(cleanName('렐루서점 Lello & Irmão'), '렐루서점');
  assert.equal(cleanName('마이즈루공원(후쿠오카성터)'), '마이즈루공원');
});

test('볼 곳 이름 다듬기: 약자(TV·JR·HMS)는 둔다', () => {
  assert.equal(cleanName('나고야 TV탑'), '나고야 TV탑');
  assert.equal(cleanName('JR 타워'), 'JR 타워');
  assert.equal(cleanName('HMS 벨파스트'), 'HMS 벨파스트');
});

test('볼 곳 이름 다듬기: 한글이 없으면 버린다', () => {
  assert.equal(cleanName('Lello'), null);
  assert.equal(cleanName('(G III)'), null);
});

test('합치기: 도시마다 더 많이 받은 쪽, 같은 이름은 하나만', () => {
  const a = { at: '2026-12', cities: { 'JPN:나고야': { src: 'Nagoya', items: [{ n: '나고야성', e: 'Nagoya Castle', la: 1, lo: 2 }] } } };
  const b = { at: '2026-12', cities: { 'JPN:나고야': { src: 'Nagoya', items: [{ n: '나고야성', e: 'Nagoya Castle', la: 1, lo: 2 }, { n: '나고야성 (본성)', e: 'x', la: 1, lo: 2 }, { n: '아쓰타 신궁', e: 'Atsuta Shrine', la: 3, lo: 4 }] } } };
  const m = mergeSights([a, b]);
  assert.deepEqual(m.cities['JPN:나고야'].items.map((i) => i.n), ['나고야성', '아쓰타 신궁']);
});

test('합치기: 도시 이름과 똑같은 이름은 뺀다 (교토역이 "교토"로 잡힌 경우)', () => {
  const a = { at: '2026-12', cities: { 'JPN:교토': { src: 'Kyoto', items: [{ n: '교토', e: 'Kyoto Station', la: 1, lo: 2 }, { n: '니조성', e: 'Nijo Castle', la: 1, lo: 2 }] } } };
  assert.deepEqual(mergeSights([a]).cities['JPN:교토'].items.map((i) => i.n), ['니조성']);
});

test('합치기 갈아 끼우기: replace로 준 파일은 그 도시를 통째로 바꾼다 (규칙을 조인 뒤 다시 받은 결과가 적어도)', () => {
  const base = { at: '2026-12', cities: { 'ESP:그라나다': { src: 'Granada', items: [{ n: '알람브라', e: 'Alhambra', la: 1, lo: 2 }, { n: '아르케올로히코 박물관', e: 'x', la: 1, lo: 2 }] }, 'JPN:나고야': { src: 'Nagoya', items: [{ n: '나고야성', e: 'Nagoya Castle', la: 1, lo: 2 }] } } };
  const again = { at: '2026-12', cities: { 'ESP:그라나다': { src: 'Granada', items: [{ n: '알람브라', e: 'Alhambra', la: 1, lo: 2 }] } } };
  const m = mergeSights([base], [again]);
  assert.deepEqual(m.cities['ESP:그라나다'].items.map((i) => i.n), ['알람브라']);
  assert.equal(m.cities['JPN:나고야'].items.length, 1);
});

test('이름 다듬기: 한 글자 "크·스" 조각이 든 이름은 버린다', () => {
  assert.equal(cleanName('크 크 탐보마차이 성당'), null);
  assert.equal(cleanName('스 조반니 인 브라고라'), null);
  assert.equal(cleanName('트레비 분수'), '트레비 분수');
  assert.equal(cleanName('USS 미주리'), 'USS 미주리');
});

test('합치기: 손 목록(deny)에 적은 이름은 뺀다', () => {
  const a = { at: '2026-12', cities: { 'ITA:로마': { src: 'Rome', items: [{ n: '로만 오우세스', e: 'Roman Houses', la: 1, lo: 2 }, { n: '핀초', e: 'Pincio', la: 1, lo: 2 }] } } };
  const m = mergeSights([a], [], { 'ITA:로마': ['로만 오우세스'] });
  assert.deepEqual(m.cities['ITA:로마'].items.map((i) => i.n), ['핀초']);
});
