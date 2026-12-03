/** 열람 세기에 받는 곳 이름: '나라 ISO3:도시' · '나라 ISO3' · 'kr:시군 번호' (순수 함수) */
export function isPlaceKey(k: string): boolean {
  return /^[A-Z]{3}(:[^:/?#\s][^:/?#]{0,29})?$/.test(k) || /^kr:\d{2,5}$/.test(k);
}
