/**
 * 가까운 ATM (해외, worker /atm — 오픈스트리트맵, 부르기는 nearby.ts fetchAtms). 순수 함수만 — 못 받거나 뒷단이 없으면 null → 화면은 지도 검색 링크만.
 * 받는 카드는 지도에 적힌 것만 보여 준다. 수수료·한도 같은 숫자는 다루지 않는다(돈·통신 준비 카드가 공식 안내로).
 */
export interface AtmItem { id: string; name: string; local?: string; lat: number; lng: number; dist: number; walk: number; h24: boolean; hours?: string; inside?: 'bank' | 'store' | 'shop'; cards: string[] }
export type AtmResult = { items: AtmItem[]; home?: boolean } | null;

/** '24시간' · '은행 안 · 은행 문 여는 시간에' · '편의점 안' */
export function atmWhere(a: Pick<AtmItem, 'h24' | 'inside'>): string {
  const parts: string[] = [];
  if (a.h24) parts.push('24시간');
  if (a.inside === 'bank') parts.push('은행 안');
  if (a.inside === 'store') parts.push('편의점 안');
  if (a.inside === 'shop') parts.push('가게 안');
  if (a.inside === 'bank' && !a.h24) parts.push('은행 문 여는 시간에');
  return parts.join(' · ');
}

export const atmCardsLine = (a: Pick<AtmItem, 'cards'>) => a.cards.join(' · ');

/** 지도 앱에서 ATM 찾기: 자리가 있으면 그 둘레, 없으면 도시 이름으로 */
export function atmMapUrl(at: { lat: number; lng: number } | null, city: string): string {
  if (at) return `https://www.google.com/maps/search/ATM/@${at.lat.toFixed(4)},${at.lng.toFixed(4)},16z`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`ATM ${city}`.trim())}`;
}

/** 걸어서 가는 길 (구글 지도) */
export const atmWalkUrl = (a: Pick<AtmItem, 'lat' | 'lng'>) => `https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}&travelmode=walking`;
