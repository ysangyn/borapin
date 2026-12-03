import guidesData from '../data/guides.json';
import type { Place } from './types';

/**
 * 손으로 정리한 도시 가이드 (2층: 많이 찾는 도시부터 사람이 확인해 채운다). 키는 '나라:도시'.
 * 바뀌기 쉬운 것(교통·가는 법)은 화면에 '기준 달'과 '떠나기 전 확인'을 같이 보여 준다. 가격 숫자는 넣지 않는다.
 */
export interface TD { t: string; d: string }
export interface GuideArea { name: string; line: string; see: string[]; eat: string[] }
export interface GuideTrip { name: string; line: string; how: string; time: string }
export interface CityGuide { at: string; getIn: TD[]; around: TD[]; areas: GuideArea[]; trips: GuideTrip[]; tips: string[]; buy: TD[] }

export const GUIDES = guidesData as Record<string, CityGuide>;

export function guideFor(p: Place | undefined | null): CityGuide | null {
  if (!p || p.t !== 'country' || !p.city) return null;
  return GUIDES[`${p.id}:${p.city}`] ?? null;
}
