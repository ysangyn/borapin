/**
 * 환율 계산기 (순수 함수) — 사용자 의견 12-03: 쇼핑 중 가격을 넣으면 바로 원화로.
 * rate = 그 나라 돈 1단위가 몇 원인지 (수출입은행 매매기준율, abroad.json).
 */

/** '350', '350×2', '1,200+80', '99.5*3' → 수. 숫자·+ − × ÷ 와 괄호 없는 사칙만. 못 읽으면 null */
export function evalAmount(input: string): number | null {
  const s = input.replace(/[,\s]/g, '').replace(/[×xX]/g, '*').replace(/[÷]/g, '/').replace(/[−–]/g, '-');
  if (!s || !/^[\d.+\-*/]+$/.test(s)) return null;
  const tokens = s.match(/\d+(?:\.\d+)?|\.\d+|[+\-*/]/g);
  if (!tokens || tokens.join('') !== s) return null;
  // 끝이 연산자면(치는 중) 그 앞까지만 계산한다
  while (tokens.length && /[+\-*/]/.test(tokens[tokens.length - 1])) tokens.pop();
  if (!tokens.length || tokens.length % 2 === 0) return null;
  // 곱셈·나눗셈 먼저
  const terms: number[] = [];
  const ops: string[] = [];
  let cur = Number(tokens[0]);
  if (!Number.isFinite(cur)) return null;
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i], n = Number(tokens[i + 1]);
    if (!/^[+\-*/]$/.test(op) || !Number.isFinite(n) || /^[+\-*/]$/.test(tokens[i + 1])) return null;
    if (op === '*') cur *= n;
    else if (op === '/') { if (n === 0) return null; cur /= n; }
    else { terms.push(cur); ops.push(op); cur = n; }
  }
  terms.push(cur);
  let total = terms[0];
  for (let i = 0; i < ops.length; i++) total = ops[i] === '+' ? total + terms[i + 1] : total - terms[i + 1];
  return Number.isFinite(total) && total >= 0 ? total : null;
}

/** 그 나라 돈 → 원 (feePct: 해외 카드 수수료 %) */
export const toKrw = (amount: number, rate: number, feePct = 0) => amount * rate * (1 + feePct / 100);
/** 원 → 그 나라 돈 */
export const fromKrw = (krw: number, rate: number, feePct = 0) => krw / (rate * (1 + feePct / 100));

/** 원화는 큰돈일수록 덜 자세히: 1,000원 미만은 10원, 10만 원 미만은 100원, 그 위는 1,000원 단위로 */
export function roundKrw(v: number): number {
  const u = v < 1000 ? 10 : v < 100000 ? 100 : 1000;
  return Math.round(v / u) * u;
}
export const krwText = (v: number) => `${roundKrw(v).toLocaleString('ko-KR')}원`;
/** 그 나라 돈: 작은 수는 소수 둘째 자리, 큰 수는 정수 */
export const curText = (v: number) => (v < 100 ? (Math.round(v * 100) / 100).toLocaleString('ko-KR') : Math.round(v).toLocaleString('ko-KR'));

/** '대만 달러 TWD' → { code: 'TWD', unit: '대만 달러' } */
export function curOf(cur: string): { code: string; unit: string } | null {
  const code = cur.match(/[A-Z]{3}/)?.[0];
  return code ? { code, unit: cur.replace(code, '').trim() || code } : null;
}
