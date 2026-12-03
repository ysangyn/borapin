import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUIDES, guideFor } from '../../src/lib/guides';
import { CITIES } from '../../src/lib/geo';

test('가이드 키는 도시 목록에 있는 나라:도시', () => {
  for (const k of Object.keys(GUIDES)) {
    const [c, city] = k.split(':');
    assert.ok(CITIES.some((x) => x.country === c && x.name === city), k);
  }
});

test('가이드 모양: 기준 달, 빈 칸 없음, 가격 숫자 없음', () => {
  for (const [k, g] of Object.entries(GUIDES)) {
    assert.match(g.at, /^\d{4}-\d{2}$/, k);
    for (const list of [g.getIn, g.around, g.areas, g.trips, g.tips, g.buy]) assert.ok(list.length > 0, k);
    const text = JSON.stringify(g);
    assert.ok(!/(원|달러|NT\$|엔|위안)\s*\d|\d[\d,]*\s*(원|달러|NT|엔|위안)/.test(text), `${k}: 가격 숫자는 넣지 않는다`);
    for (const a of g.areas) assert.ok(a.name && a.line && a.see.length, `${k} ${a.name}`);
    for (const t of g.trips) assert.ok(t.name && t.how && t.time, `${k} ${t.name}`);
  }
});

test('찾기: 나라:도시로만', () => {
  assert.ok(guideFor({ t: 'country', id: 'TWN', city: '타이베이' }));
  assert.equal(guideFor({ t: 'country', id: 'TWN' }), null);
  assert.equal(guideFor({ t: 'kr', code: '11' }), null);
});
