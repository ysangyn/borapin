import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPlaceKey } from '../../worker/src/placeKey';

test('열람 세기 이름: 나라:도시·나라·국내 시군만', () => {
  for (const k of ['TWN:타이베이', 'JPN', 'kr:11', 'kr:31110', 'USA:New York']) assert.ok(isPlaceKey(k), k);
  for (const k of ['', 'twn:타이베이', 'TWN:', 'TWN:a:b', 'kr:abc', 'TWN:타이베이?x=1', 'X'.repeat(60), 'uid:abc']) assert.ok(!isPlaceKey(k), k);
});
