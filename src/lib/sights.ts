import { useEffect, useState } from 'react';
import type { Place } from './types';

/**
 * 자동 가이드(B층) '볼 곳': 위키보이저 목록 중 OpenStreetMap에서 확인되고 한글 이름이 있는 곳.
 * scripts/sights-build.ts가 만든다 (AI 없음). 이름은 OSM·위키데이터의 한국어 이름, 없으면 외래어 표기법 규칙.
 */
export interface Sight { /** 한글 이름 */ n: string; /** 위키보이저 영어 이름 */ e: string; la: number; lo: number; /** 갈래 (박물관·절…) */ c?: string; /** 동네 */ a?: string }
export interface SightsData { at: string; cities: Record<string, { src: string; items: Sight[] }> }

let cache: Promise<SightsData> | null = null;
export function loadSights(): Promise<SightsData> {
  if (!cache) {
    cache = import('../data/sights.json').then((m) => m.default as unknown as SightsData);
    cache.catch(() => { cache = null; });
  }
  return cache;
}

export const sightsKey = (p: Place | null | undefined) => (p && p.t === 'country' && p.city ? `${p.id}:${p.city}` : null);

export function sightsFor(d: SightsData | null, p: Place | null | undefined): { src: string; items: Sight[] } | null {
  const k = sightsKey(p);
  return (k && d?.cities[k]) || null;
}

export function useSights(p: Place | null | undefined) {
  const [d, setD] = useState<SightsData | null>(null);
  const k = sightsKey(p);
  useEffect(() => {
    if (!k) return;
    let on = true;
    void loadSights().then((x) => on && setD(x));
    return () => { on = false; };
  }, [k]);
  return { at: d?.at ?? '', city: sightsFor(d, p) };
}

const flat = (s: string) => s.replace(/[\s·・()（）-]/g, '');

/** 위에 이미 보여 준 이름(대표 볼거리 등)은 빼기. 띄어쓰기·가운뎃점은 무시하고 견준다 */
export function withoutKnown(items: Sight[], known: string[]): Sight[] {
  const k = new Set(known.map(flat));
  return items.filter((s) => !k.has(flat(s.n)));
}
