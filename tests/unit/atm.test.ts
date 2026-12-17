import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atmQuery, parseAtms } from '../../worker/src/atmParse';
import { atmMapUrl, atmCardsLine, atmWhere } from '../../src/lib/atm';

// 숙소(중산역 근처)에서 찾는다고 치고
const AT = { lat: 25.0527, lng: 121.5203 };

// Overpass 응답 모양: ATM 점, 은행(atm=yes) 건물, 편의점 안 ATM, 이름 없는 ATM, 같은 자리 겹친 것, 멀리 있는 것
const RAW = {
  elements: [
    { type: 'node', id: 1, lat: 25.0531, lon: 121.5206, tags: { amenity: 'atm', operator: '中國信託', 'operator:en': 'CTBC Bank', network: 'Plus;Cirrus', opening_hours: '24/7' } },
    { type: 'way', id: 2, center: { lat: 25.0540, lon: 121.5212 }, tags: { amenity: 'bank', atm: 'yes', name: '台北富邦銀行 中山分行', 'name:en': 'Taipei Fubon Bank', opening_hours: 'Mo-Fr 09:00-15:30', 'payment:visa': 'yes', 'payment:mastercard': 'yes' } },
    { type: 'node', id: 3, lat: 25.0522, lon: 121.5199, tags: { amenity: 'atm', brand: '台新銀行', shop: 'convenience', name: '7-ELEVEN 中山門市', 'payment:unionpay': 'yes', 'payment:jcb': 'yes' } },
    { type: 'node', id: 4, lat: 25.0545, lon: 121.5190, tags: { amenity: 'atm' } },
    // 1번과 거의 같은 자리·같은 운영사 (지도에 두 번 그려진 것) → 하나만
    { type: 'node', id: 5, lat: 25.05311, lon: 121.52061, tags: { amenity: 'atm', operator: '中國信託' } },
    // 자리가 없는 것은 버린다
    { type: 'node', id: 6, tags: { amenity: 'atm', operator: 'X' } },
    // 3km 밖 (반경 밖으로 잘못 끼어도 거르기)
    { type: 'node', id: 7, lat: 25.08, lon: 121.55, tags: { amenity: 'atm', operator: 'Far' } },
  ],
};

test('Overpass 질의: ATM과 ATM 있는 은행만, 반경·자리', () => {
  const q = atmQuery(25.0527, 121.5203, 500);
  assert.match(q, /around:500,25\.052700,121\.520300/);
  assert.match(q, /\[amenity=atm\]/);
  assert.match(q, /\[amenity=bank\]\[atm=yes\]/);
  assert.match(q, /^\[out:json\]\[timeout:\d+\];/);
});

test('가까운 순, 겹친 것·자리 없는 것·멀리 있는 것은 뺀다', () => {
  const r = parseAtms(RAW, AT.lat, AT.lng);
  assert.deepEqual(r.map((a) => a.id), ['on1', 'on3', 'ow2', 'on4']);
  assert.ok(r.every((a, i) => i === 0 || a.dist >= r[i - 1].dist));
  assert.ok(r[0].dist < 60 && r[0].walk >= 1);
});

test('이름: 우리말·영어 이름을 같이, 없으면 운영사, 그것도 없으면 ATM', () => {
  const r = Object.fromEntries(parseAtms(RAW, AT.lat, AT.lng).map((a) => [a.id, a]));
  assert.equal(r.on1.name, 'CTBC Bank ATM');
  assert.equal(r.on1.local, '中國信託');
  assert.equal(r.ow2.name, 'Taipei Fubon Bank');
  assert.equal(r.ow2.local, '台北富邦銀行 中山分行');
  assert.equal(r.on3.name, '台新銀行 ATM');
  assert.equal(r.on4.name, 'ATM');
});

test('24시간·영업 시간·은행 안·편의점 안·받는 카드', () => {
  const r = Object.fromEntries(parseAtms(RAW, AT.lat, AT.lng).map((a) => [a.id, a]));
  assert.equal(r.on1.h24, true);
  assert.equal(r.ow2.h24, false);
  assert.equal(r.ow2.hours, 'Mo-Fr 09:00-15:30');
  assert.equal(r.ow2.inside, 'bank');
  assert.equal(r.on3.inside, 'store');
  assert.deepEqual(r.on1.cards, ['Plus', 'Cirrus']);
  assert.deepEqual(r.ow2.cards, ['Visa', 'Mastercard']);
  assert.deepEqual(r.on3.cards, ['UnionPay', 'JCB']);
  assert.deepEqual(r.on4.cards, []);
});

test('화면 글: 어디 있는지·받는 카드', () => {
  const r = Object.fromEntries(parseAtms(RAW, AT.lat, AT.lng).map((a) => [a.id, a]));
  assert.equal(atmWhere(r.on1), '24시간');
  assert.equal(atmWhere(r.ow2), '은행 안 · 은행 문 여는 시간에');
  assert.equal(atmWhere(r.on3), '편의점 안');
  assert.equal(atmWhere(r.on4), '');
  assert.equal(atmCardsLine(r.on1), 'Plus · Cirrus');
  // 카드 표시가 없으면 아무것도 단정하지 않는다
  assert.equal(atmCardsLine(r.on4), '');
});

test('지도 링크: 자리가 있으면 그 둘레 ATM, 없으면 도시 이름으로', () => {
  assert.equal(atmMapUrl({ lat: 25.0527, lng: 121.5203 }, '타이베이'), 'https://www.google.com/maps/search/ATM/@25.0527,121.5203,16z');
  assert.equal(atmMapUrl(null, '타이베이'), 'https://www.google.com/maps/search/?api=1&query=ATM%20%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4');
  assert.equal(atmMapUrl(null, ''), 'https://www.google.com/maps/search/?api=1&query=ATM');
});
