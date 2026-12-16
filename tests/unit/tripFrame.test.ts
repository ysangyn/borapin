import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tripFrame } from '../../src/lib/tripFrame';
import { arrange } from '../../src/lib/route';
import type { Booking } from '../../src/lib/types';

const b = (x: Partial<Booking>): Booking => ({ id: Math.random().toString(36).slice(2), kind: 'flight', title: '', date: null, time: null, code: '', memo: '', ...x });
const DAYS = ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'];

test('해외 첫날: 도착 시각 + 입국·시내까지 1시간 반, 30분 단위로 올림', () => {
  const f = tripFrame(DAYS, [b({ title: 'CI161 인천→타오위안', date: '2026-12-23', time: '09:00', end: '2026-12-23', endTime: '10:40' })], true);
  assert.equal(f[0].from, '12:30');
  assert.match(f[0].lines.join(' '), /10:40 도착/);
  assert.equal(f[1].from, undefined);
});

test('해외 마지막 날: 출발 3시간 전까지만 다님, 30분 단위로 내림', () => {
  const f = tripFrame(DAYS, [b({ title: 'CI160 타오위안→인천', date: '2026-12-26', time: '15:50' })], true);
  assert.equal(f[3].to, '12:30');
  assert.match(f[3].lines.join(' '), /15:50 출발/);
});

test('도착 시각이 없으면 출발 시각으로 짐작하고 적어 달라고 한다', () => {
  const f = tripFrame(DAYS, [b({ date: '2026-12-23', time: '09:00' })], true);
  assert.equal(f[0].from, '13:30');
  assert.match(f[0].lines.join(' '), /도착 시각을 적으면/);
});

test('숙소 체크인·체크아웃 시각이 첫날·마지막 날 줄에 나온다', () => {
  const f = tripFrame(DAYS, [b({ kind: 'stay', title: '중산 호텔', date: '2026-12-23', time: '15:00', end: '2026-12-26', endTime: '11:00' })], true);
  assert.match(f[0].lines.join(' '), /체크인 15:00/);
  assert.match(f[3].lines.join(' '), /체크아웃 11:00/);
});

test('밤늦게 도착하면 그날은 비운다 (무게 0)', () => {
  const f = tripFrame(DAYS, [b({ date: '2026-12-23', time: '18:00', end: '2026-12-23', endTime: '20:30' })], true);
  assert.equal(f[0].weight, 0);
  assert.match(f[0].lines.join(' '), /숙소로/);
});

test('국내 기차는 앞뒤 여유가 짧다', () => {
  const f = tripFrame(['2026-05-01', '2026-05-02'], [
    b({ kind: 'train', date: '2026-05-01', time: '08:00', end: '2026-05-01', endTime: '10:40' }),
    b({ kind: 'train', date: '2026-05-02', time: '18:00' }),
  ], false);
  assert.equal(f[0].from, '11:30');
  assert.equal(f[1].to, '17:00');
});

test('갈아타는 비행기는 마지막 편 도착으로, 돌아오는 날은 첫 편 출발로', () => {
  const f = tripFrame(DAYS, [
    b({ date: '2026-12-23', time: '06:00', end: '2026-12-23', endTime: '07:30' }),
    b({ date: '2026-12-23', time: '09:00', end: '2026-12-23', endTime: '11:00' }),
    b({ date: '2026-12-26', time: '14:00' }),
    b({ date: '2026-12-26', time: '19:00' }),
  ], true);
  assert.equal(f[0].from, '12:30');
  assert.equal(f[3].to, '11:00');
});

test('하루의 무게: 반나절이면 1보다 작다', () => {
  const f = tripFrame(DAYS, [b({ date: '2026-12-23', time: '09:00', end: '2026-12-23', endTime: '13:00' })], true);
  assert.ok(f[0].weight > 0 && f[0].weight < 0.6, String(f[0].weight));
  assert.equal(f[1].weight, 1);
});

test('동선 정리: 무게 0인 날엔 아무것도 안 넣고, 반나절 날엔 덜 넣는다', () => {
  const stops = Array.from({ length: 9 }, (_, i) => ({ id: `s${i}`, lat: 25 + i * 0.01, lng: 121.5 }));
  const r = arrange(stops, ['d1', 'd2', 'd3', 'd4'], null, [0, 1, 1, 0.5]);
  const n = (d: string) => r.filter((x) => x.day === d).length;
  assert.equal(n('d1'), 0);
  assert.equal(r.length, 9);
  assert.ok(n('d4') <= n('d2') && n('d4') <= n('d3'), JSON.stringify([n('d2'), n('d3'), n('d4')]));
});

test('동선 정리: 무게를 안 주면 예전처럼 고르게', () => {
  const stops = Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, lat: 25 + i * 0.01, lng: 121.5 }));
  const r = arrange(stops, ['d1', 'd2', 'd3']);
  for (const d of ['d1', 'd2', 'd3']) assert.equal(r.filter((x) => x.day === d).length, 2);
});
