import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecastWindow, wxSummary, wxWord } from '../../src/lib/wx';
import { parseWeather, weatherUrl } from '../../worker/src/weatherParse';
import type { When } from '../../src/lib/types';

const trip = { p: 'day', y: 2026, m: 12, d: 23, d2: 26 } as When;

test('예보 구간: 20일 남았으면 아직 없음, 12일 남으면 여행 날짜 그대로', () => {
  assert.equal(forecastWindow(trip, '2026-12-03'), null);
  assert.deepEqual(forecastWindow(trip, '2026-12-11'), { from: '2026-12-23', to: '2026-12-26' });
});

test('예보 구간: 15일 뒤까지만 걸치면 그날까지, 여행 중이면 오늘부터, 끝났으면 없음', () => {
  assert.deepEqual(forecastWindow(trip, '2026-12-09'), { from: '2026-12-23', to: '2026-12-24' });
  assert.deepEqual(forecastWindow(trip, '2026-12-25'), { from: '2026-12-25', to: '2026-12-26' });
  assert.equal(forecastWindow(trip, '2026-12-27'), null);
});

test('날까지 안 정한 여행·해를 넘기는 여행', () => {
  assert.equal(forecastWindow({ p: 'month', y: 2026, m: 12 } as When, '2026-12-20'), null);
  assert.deepEqual(forecastWindow({ p: 'day', y: 2026, m: 12, d: 30, y2: 2027, m2: 1, d2: 2 } as When, '2026-12-28'), { from: '2026-12-30', to: '2027-01-02' });
});

test('뒷단: 주소와 풀이', () => {
  const u = new URL(weatherUrl(25.03, 121.56, '2026-12-23', '2026-12-26'));
  assert.equal(u.searchParams.get('start_date'), '2026-12-23');
  assert.equal(u.searchParams.get('timezone'), 'auto');
  const days = parseWeather({ daily: { time: ['2026-12-23', '2026-12-24'], temperature_2m_max: [20.6, 18.2], temperature_2m_min: [14.4, 13.1], precipitation_probability_max: [80, null], weather_code: [61, 3] } });
  assert.deepEqual(days, [{ d: '2026-12-23', hi: 21, lo: 14, pop: 80, code: 61 }, { d: '2026-12-24', hi: 18, lo: 13, pop: null, code: 3 }]);
  assert.deepEqual(parseWeather({}), []);
  assert.equal(wxSummary(days), '낮 18~21° · 아침 13~14° · 비·눈 오는 날 1일(우산)');
});

test('날씨 말', () => {
  assert.equal(wxWord(0).t, '맑음');
  assert.equal(wxWord(63).t, '비');
  assert.equal(wxWord(73).t, '눈');
});
