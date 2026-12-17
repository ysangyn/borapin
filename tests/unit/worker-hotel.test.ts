import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hotelUrl, parseHotels } from '../../worker/src/hotelParse';

// Nominatim search 응답 모양 (addressdetails·namedetails)
const RAW = [
  {
    lat: '25.0539', lon: '121.5244', class: 'amenity', type: 'restaurant', display_name: '晶華 餐廳, 中山北路二段, 中山區, 臺北市, 臺灣',
    namedetails: { name: '晶華餐廳' }, address: { road: '中山北路二段', city_district: '中山區', city: '臺北市', country: '臺灣' },
  },
  {
    lat: '25.0536', lon: '121.5240', class: 'tourism', type: 'hotel', display_name: '晶華酒店, 41, 中山北路二段, 中山區, 臺北市, 10491, 臺灣',
    namedetails: { name: '晶華酒店', 'name:en': 'Regent Taipei', 'name:ko': '리젠트 타이베이' },
    address: { tourism: '晶華酒店', house_number: '41', road: '中山北路二段', city_district: '中山區', city: '臺北市', postcode: '10491', country: '臺灣', country_code: 'tw' },
  },
  {
    lat: '35.6655', lon: '139.7590', class: 'tourism', type: 'hotel', display_name: 'ホテル, 1, 銀座, 中央区, 東京都, 104-0061, 日本',
    namedetails: { name: 'ホテル銀座', 'name:en': 'Hotel Ginza' },
    address: { house_number: '1', road: '銀座', city_district: '中央区', province: '東京都', postcode: '104-0061', country: '日本', country_code: 'jp' },
  },
];

test('숙소 후보: 묵는 곳(호텔·게스트하우스)을 먼저, 식당은 뒤로', () => {
  const h = parseHotels(RAW, 'tw');
  assert.equal(h[0].local, '晶華酒店');
  assert.equal(h[h.length - 1].local, '晶華餐廳');
  assert.equal(h[0].lodging, true);
  assert.equal(h[h.length - 1].lodging, false);
});

test('숙소 후보: 한글 이름이 있으면 한글, 없으면 영어, 그것도 없으면 현지 이름', () => {
  const h = parseHotels(RAW, 'tw');
  assert.equal(h[0].name, '리젠트 타이베이');
  assert.equal(parseHotels([RAW[2]], 'jp')[0].name, 'Hotel Ginza');
});

test('대만 주소는 큰 곳부터 붙여 쓰고 번지에 號 (택시 기사님께 보여 줄 모양)', () => {
  assert.equal(parseHotels([RAW[1]], 'tw')[0].addr, '臺北市中山區中山北路二段41號 晶華酒店');
});

test('일본 주소는 큰 곳부터 붙여 쓴다', () => {
  assert.equal(parseHotels([RAW[2]], 'jp')[0].addr, '東京都中央区銀座1 ホテル銀座');
});

test('그 밖의 나라는 현지 표기 그대로에서 나라 이름만 뺀다', () => {
  const fr = { lat: '48.86', lon: '2.33', class: 'tourism', type: 'hotel', display_name: 'Hôtel Lutetia, 45, Boulevard Raspail, Paris, Île-de-France, 75006, France', namedetails: { name: 'Hôtel Lutetia' }, address: { country: 'France' } };
  assert.equal(parseHotels([fr], 'fr')[0].addr, 'Hôtel Lutetia, 45, Boulevard Raspail, Paris, Île-de-France, 75006');
});

test('같은 이름·같은 자리는 하나만, 많아야 다섯', () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ ...RAW[1], lat: String(25 + i * 0.01), namedetails: { name: `호텔${i}` } }));
  assert.equal(parseHotels([...many, RAW[1], RAW[1]], 'tw').length, 5);
});

test('찾는 주소: 현지 말로, 이름·주소 덧붙임, 그 도시 둘레', () => {
  const u = hotelUrl('Regent Taipei', 'tw', { lat: 25.05, lng: 121.53 });
  assert.match(u, /countrycodes=tw/);
  assert.match(u, /accept-language=zh-TW/);
  assert.match(u, /namedetails=1/);
  assert.match(u, /addressdetails=1/);
  assert.match(u, /viewbox=/);
  assert.match(u, /limit=10/);
});
