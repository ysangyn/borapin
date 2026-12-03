import { test } from 'node:test';
import assert from 'node:assert/strict';
import { curOf, curText, evalAmount, fromKrw, krwText, roundKrw, toKrw } from '../../src/lib/fxCalc';

test('가격 읽기: 쉼표·곱하기·더하기, 곱셈 먼저', () => {
  assert.equal(evalAmount('350'), 350);
  assert.equal(evalAmount('1,200'), 1200);
  assert.equal(evalAmount('350×2'), 700);
  assert.equal(evalAmount('350*2+80'), 780);
  assert.equal(evalAmount('100+50×2'), 200);
  assert.equal(evalAmount('99.5 × 2'), 199);
  assert.equal(evalAmount('1000÷4'), 250);
});

test('치는 중(끝이 연산자)이면 그 앞까지만', () => {
  assert.equal(evalAmount('350×'), 350);
  assert.equal(evalAmount('350+80+'), 430);
});

test('못 읽는 것: 빈칸·글자·0으로 나누기·음수', () => {
  assert.equal(evalAmount(''), null);
  assert.equal(evalAmount('abc'), null);
  assert.equal(evalAmount('alert(1)'), null);
  assert.equal(evalAmount('5/0'), null);
  assert.equal(evalAmount('3-10'), null);
  assert.equal(evalAmount('×5'), null);
  assert.equal(evalAmount('1..2'), null);
});

test('환산: 대만 달러 350 × 43.5원 = 15,225원 → 15,200원, 카드 수수료 2%면 15,500원', () => {
  assert.equal(krwText(toKrw(350, 43.5)), '15,200원');
  assert.equal(krwText(toKrw(350, 43.5, 2)), '15,500원');
});

test('거꾸로: 5만 원은 대만 달러 약 1,149', () => {
  assert.equal(curText(fromKrw(50000, 43.5)), '1,149');
});

test('원화 어림: 작은 돈 10원, 중간 100원, 큰돈 1,000원 단위', () => {
  assert.equal(roundKrw(874), 870);
  assert.equal(roundKrw(15225), 15200);
  assert.equal(roundKrw(1234567), 1235000);
});

test('돈 이름 풀기', () => {
  assert.deepEqual(curOf('대만 달러 TWD'), { code: 'TWD', unit: '대만 달러' });
  assert.deepEqual(curOf('엔 JPY'), { code: 'JPY', unit: '엔' });
  assert.equal(curOf('달러'), null);
});
