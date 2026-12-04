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
