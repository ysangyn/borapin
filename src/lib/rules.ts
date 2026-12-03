/**
 * 어느 지역에나 쓰는 규칙들 (AI 없이 계산만) — 사용자 의견 12-03: 가급적 규칙으로, 어디서나.
 * 해 뜨고 지는 시각 · 두 곳 사이 이동 시간 · 여행 날짜에 걸린 공휴일 · 날씨·콘센트로 챙길 것.
 */
import { km } from './planOrder';

const rad = Math.PI / 180;

/**
 * 해 뜨는·지는 시각 (NOAA 근사식, 몇 분 오차). offMin: 현지 시각이 UTC보다 몇 분 빠른지.
 * 돌려주는 값은 현지 시각 'HH:MM'. 백야·극야면 null.
 */
export function sunTimes(lat: number, lng: number, date: string, offMin: number): { rise: string; set: string } | null {
  const [y, m, d] = date.split('-').map(Number);
  const n = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
  const g = (2 * Math.PI / 365) * (n - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl);
  if (cosH > 1 || cosH < -1) return null;
  const h = Math.acos(cosH) / rad;
  const hm = (min: number) => { const t = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  return { rise: hm(720 - 4 * (lng + h) - eq + offMin), set: hm(720 - 4 * (lng - h) - eq + offMin) };
}

/**
 * 두 곳 사이 이동 어림 (직선거리로): 1.2km까지는 걸어서(시속 4.5km, 길이 굽으니 1.3배),
 * 그 위는 지하철·버스·택시로(시속 20km + 기다리는 10분). '걸어서 12분' · '차로 25분쯤'
 */
export function moveHint(a: { lat: number; lng: number }, b: { lat: number; lng: number }): { min: number; how: 'walk' | 'ride'; text: string } {
  const d = km(a, b) * 1.3;
  if (d <= 1.2 * 1.3) { const min = Math.max(1, Math.round((d / 4.5) * 60)); return { min, how: 'walk', text: `걸어서 ${min}분` }; }
  const min = Math.round((d / 20) * 60 + 10);
  return { min, how: 'ride', text: min >= 60 ? `탈것으로 ${Math.floor(min / 60)}시간${min % 60 >= 10 ? ` ${Math.round((min % 60) / 10) * 10}분` : ''}쯤` : `탈것으로 ${Math.round(min / 5) * 5}분쯤` };
}

/** 여행 날짜(시작~끝, 'YYYY-MM-DD')에 걸린 공휴일 */
export function holidaysIn<T extends { d: string }>(list: readonly T[], from: string, to: string): T[] {
  return list.filter((h) => h.d >= from && h.d <= to);
}

/** 우리 콘센트(C·F형)와 다른가: world.json의 plug 글 'A·C(220V)' · 'G(220V)'에서 형만 본다 */
export function needsAdapter(plug: string): boolean {
  const types = plug.replace(/\(.*?\)/g, '').split(/[·/,\s]+/).map((t) => t.replace(/형$/, '').trim()).filter((t) => /^[A-O]$/.test(t));
  if (!types.length) return false;
  return !types.some((t) => t === 'C' || t === 'F');
}

/** 그 달 날씨(평년)와 콘센트로 챙길 것: 규칙만 */
export function packHints(c: { hi: number[]; lo: number[]; r: number[] } | null | undefined, month: number | null, plug?: string): string[] {
  const out: string[] = [];
  if (c && month) {
    const i = month - 1, hi = c.hi[i], lo = c.lo[i], r = c.r[i];
    if (r >= 6) out.push('접는 우산', '젖어도 되는 신발');
    else if (r >= 3) out.push('작은 우산');
    if (hi >= 28) out.push('선크림', '모자', '얇은 옷');
    if (hi >= 24 && lo >= 20) out.push('벌레 기피제');
    if (lo <= 5) out.push('두꺼운 겉옷', '장갑·목도리');
    else if (lo <= 14 || hi - lo >= 9) out.push('아침저녁 겉옷');
  }
  if (plug && needsAdapter(plug)) out.push('콘센트 어댑터');
  return [...new Set(out)];
}

/**
 * 가기 좋은 달 (규칙): 낮 17~26°이고 비 오는 날(1mm 이상)이 한 달 8일 이하인 달. 하나도 없으면 가장 덜 더운·덜 추운·덜 젖는 두 달.
 */
export function bestMonths(c: { hi: number[]; r: number[] } | null | undefined): number[] {
  if (!c) return [];
  const ok = c.hi.map((hi, i) => (hi >= 17 && hi < 27 && c.r[i] <= 8 ? i + 1 : 0)).filter(Boolean);
  if (ok.length) return ok;
  const score = c.hi.map((hi, i) => ({ m: i + 1, s: Math.abs(hi - 22) + c.r[i] * 1.5 }));
  return score.sort((a, b) => a.s - b.s).slice(0, 2).map((x) => x.m).sort((a, b) => a - b);
}

/** [3,4,5,10,11] → '3~5월, 10·11월' */
export function monthsText(ms: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < ms.length; ) {
    let j = i;
    while (j + 1 < ms.length && ms[j + 1] === ms[j] + 1) j++;
    out.push(j - i >= 2 ? `${ms[i]}~${ms[j]}` : ms.slice(i, j + 1).join('·'));
    i = j + 1;
  }
  return out.length ? `${out.join(', ')}월` : '';
}
