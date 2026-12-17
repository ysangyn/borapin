/**
 * 숙소 이름 → 후보 (OpenStreetMap Nominatim). 위치와 현지 글자 주소를 돌려준다 — 택시 기사님께 크게 보여 줄 주소.
 * 순수 함수: 주소 만들기·후보 고르기. 요청은 worker/src/index.ts의 /hotel.
 */
export interface HotelHit {
  /** 보여 줄 이름: 한글 → 영어 → 현지 */
  name: string;
  /** 현지 글자 이름 */
  local: string;
  /** 현지 글자 주소 (대만·중국·홍콩·일본은 큰 곳부터 붙여 씀) */
  addr: string;
  lat: number;
  lng: number;
  /** 호텔·게스트하우스처럼 묵는 곳인가 */
  lodging: boolean;
}

interface Raw {
  lat: string; lon: string; class?: string; type?: string; display_name?: string;
  namedetails?: Record<string, string>; address?: Record<string, string>;
}

const LODGING = new Set(['hotel', 'guest_house', 'hostel', 'motel', 'apartment', 'chalet', 'resort']);
const LANG: Record<string, string> = { tw: 'zh-TW', hk: 'zh-HK', mo: 'zh-HK', cn: 'zh-CN', jp: 'ja', kr: 'ko', th: 'th', vn: 'vi' };
const BIG_FIRST = new Set(['tw', 'hk', 'mo', 'cn', 'jp']);
const NUM_SUFFIX: Record<string, string> = { tw: '號', hk: '號', mo: '號', cn: '号' };

export function hotelUrl(q: string, cc: string, near?: { lat: number; lng: number } | null): string {
  const box = near ? `&viewbox=${near.lng - 0.6},${near.lat + 0.55},${near.lng + 0.6},${near.lat - 0.55}&bounded=1` : '';
  return `https://nominatim.openstreetmap.org/search?format=json&limit=10&addressdetails=1&namedetails=1&countrycodes=${cc}&accept-language=${LANG[cc] ?? 'en'}&q=${encodeURIComponent(q)}${box}`;
}

function localAddr(r: Raw, cc: string, local: string): string {
  const a = r.address ?? {};
  if (BIG_FIRST.has(cc)) {
    const parts = [a.province ?? a.state, a.city ?? a.town ?? a.county, a.city_district ?? a.district ?? a.suburb, a.quarter, a.road, a.house_number ? `${a.house_number}${NUM_SUFFIX[cc] ?? ''}` : '']
      .filter((x): x is string => !!x);
    const seen = new Set<string>();
    const body = parts.filter((x) => !seen.has(x) && !!seen.add(x)).join('');
    return [body, local].filter(Boolean).join(' ');
  }
  const country = a.country;
  return (r.display_name ?? '').split(', ').filter((x) => x && x !== country).join(', ');
}

export function parseHotels(raw: unknown, cc: string): HotelHit[] {
  if (!Array.isArray(raw)) return [];
  const out: HotelHit[] = [];
  for (const r of raw as Raw[]) {
    const lat = Number(r.lat), lng = Number(r.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const nd = r.namedetails ?? {};
    const local = nd.name ?? (r.display_name ?? '').split(', ')[0] ?? '';
    if (!local) continue;
    const name = nd['name:ko'] || nd['name:en'] || local;
    const lodging = (r.class === 'tourism' && LODGING.has(r.type ?? '')) || (r.class === 'building' && r.type === 'hotel');
    if (out.some((h) => h.local === local && Math.abs(h.lat - lat) < 0.002 && Math.abs(h.lng - lng) < 0.002)) continue;
    out.push({ name: name.slice(0, 80), local: local.slice(0, 80), addr: localAddr(r, cc, local).slice(0, 200), lat, lng, lodging });
  }
  return out.sort((x, y) => Number(y.lodging) - Number(x.lodging)).slice(0, 5);
}
