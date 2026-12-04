import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sightsFor, sightsKey, type SightsData } from '../../src/lib/sights';

const D: SightsData = { at: '2026-12', cities: { 'JPN:나고야': { src: 'Nagoya', items: [{ n: '나고야성', e: 'Nagoya Castle', la: 35.18, lo: 136.9, c: '성' }] } } };

test('볼 곳: 나라+도시로 찾는다', () => {
  assert.equal(sightsKey({ t: 'country', id: 'JPN', city: '나고야' }), 'JPN:나고야');
  assert.equal(sightsFor(D, { t: 'country', id: 'JPN', city: '나고야' })?.items[0].n, '나고야성');
});

test('볼 곳: 도시가 없거나 국내면 없음', () => {
  assert.equal(sightsFor(D, { t: 'country', id: 'JPN' }), null);
  assert.equal(sightsFor(D, { t: 'country', id: 'JPN', city: '고베' }), null);
  assert.equal(sightsKey({ t: 'kr', id: '11' } as never), null);
});

test('볼 곳: 대표 볼거리에 이미 있는 이름은 한 번만 (띄어쓰기 달라도)', async () => {
  const { withoutKnown } = await import('../../src/lib/sights');
  const items = [{ n: '나고야 성', e: 'Nagoya Castle', la: 0, lo: 0 }, { n: '아쓰타 신궁', e: 'Atsuta', la: 0, lo: 0 }];
  assert.deepEqual(withoutKnown(items, ['나고야성', '오스']).map((i) => i.n), ['아쓰타 신궁']);
});
