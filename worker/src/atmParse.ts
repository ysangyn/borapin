/**
 * 해외 '가까운 ATM': 오픈스트리트맵 Overpass API (무료, 열쇠 없음) — 순수 함수.
 * ATM 점(amenity=atm)과 ATM이 있는 은행(amenity=bank + atm=yes)만. 자료는 ODbL이라 화면에 '© OpenStreetMap 기여자'를 밝힌다.
 * 받는 카드(network·payment:*)는 지도에 적힌 것만 보여 준다 — 적혀 있지 않으면 아무것도 단정하지 않는다.
 */

export interface AtmItem {
  id: string;
  /** 보여 줄 이름 (우리말 → 영어 → 현지) */
  name: string;
  /** 현지 글 이름 (영어 이름을 보여 줄 때 같이, 길에서 간판을 찾으려고) */
  local?: string;
  lat: number;
  lng: number;
  dist: number;
  walk: number;
  h24: boolean;
  hours?: string;
  /** 은행 안 · 편의점 안 · 가게 안 */
  inside?: 'bank' | 'store' | 'shop';
  cards: string[];
}

export function atmQuery(lat: number, lng: number, radius: number): string {
  const a = `around:${radius},${lat.toFixed(6)},${lng.toFixed(6)}`;
  return `[out:json][timeout:10];(nwr(${a})[amenity=atm];nwr(${a})[amenity=bank][atm=yes];);out center 60;`;
}

const CARD: Record<string, string> = {
  visa: 'Visa', mastercard: 'Mastercard', unionpay: 'UnionPay', jcb: 'JCB', plus: 'Plus', cirrus: 'Cirrus',
  maestro: 'Maestro', american_express: 'Amex', amex: 'Amex', discover: 'Discover', diners_club: 'Diners', visa_electron: 'Visa',
};
const cardKey = (s: string) => s.trim().toLowerCase().replace(/[\s-]+/g, '_');

function meters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000, r = Math.PI / 180;
  const h = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lng2 - lng1) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

interface El { type?: string; id?: number; lat?: number; lon?: number; center?: { lat?: number; lon?: number }; tags?: Record<string, string> }

const clip = (s: string | undefined, n = 60) => (s ?? '').trim().slice(0, n) || undefined;

function naming(t: Record<string, string>): { name: string; local?: string } {
  if (t.amenity === 'bank') {
    const name = clip(t['name:ko']) ?? clip(t['name:en']) ?? clip(t.name) ?? clip(t.operator) ?? '은행';
    const local = clip(t.name);
    return { name, ...(local && local !== name ? { local } : {}) };
  }
  const ko = clip(t['name:ko']);
  if (ko) return { name: ko };
  const opEn = clip(t['operator:en']) ?? clip(t['brand:en']);
  const opLocal = clip(t.operator) ?? clip(t.brand);
  if (opEn) return { name: `${opEn} ATM`, ...(opLocal && opLocal !== opEn ? { local: opLocal } : {}) };
  if (opLocal) return { name: `${opLocal} ATM` };
  const en = clip(t['name:en']);
  if (en) return { name: en };
  // 편의점 안 ATM의 name은 가게 이름일 때가 많다 — 그때는 'ATM'으로
  if (t.name && !t.shop) return { name: clip(t.name)! };
  return { name: 'ATM' };
}

function cardsOf(t: Record<string, string>): string[] {
  const out: string[] = [];
  const add = (k: string) => { const c = CARD[cardKey(k)]; if (c && !out.includes(c)) out.push(c); };
  for (const n of (t.network ?? '').split(/[;,]/)) if (n.trim()) add(n);
  for (const [k, v] of Object.entries(t)) if (k.startsWith('payment:') && v === 'yes') add(k.slice(8));
  return out;
}

/** Overpass 응답 → 가까운 순 ATM (2km 안, 같은 운영사가 25m 안에 또 있으면 하나만) */
export function parseAtms(j: unknown, lat: number, lng: number): AtmItem[] {
  const els = (j as { elements?: unknown } | null)?.elements;
  if (!Array.isArray(els)) return [];
  const all: (AtmItem & { key: string })[] = [];
  for (const e of els as El[]) {
    const t = e.tags ?? {};
    const y = e.lat ?? e.center?.lat, x = e.lon ?? e.center?.lon;
    if (!e.id || !e.type || typeof y !== 'number' || typeof x !== 'number') continue;
    const dist = Math.round(meters(lat, lng, y, x));
    if (dist > 2000) continue;
    const oh = (t.opening_hours ?? '').trim();
    const h24 = oh === '24/7';
    const inside = t.amenity === 'bank' ? 'bank' : t.shop === 'convenience' ? 'store' : t.shop ? 'shop' : undefined;
    all.push({
      id: `o${e.type[0]}${e.id}`, ...naming(t), lat: y, lng: x, dist, walk: Math.max(1, Math.round(dist / 70)), h24,
      ...(!h24 && oh && oh.length <= 40 ? { hours: oh } : {}), ...(inside ? { inside } : {}), cards: cardsOf(t),
      key: (t.operator || t.brand || t.name || '').trim(),
    });
  }
  all.sort((a, b) => a.dist - b.dist);
  const out: AtmItem[] = [];
  for (const a of all) {
    if (out.some((b) => b.id === a.id || (a.key && (b as AtmItem & { key: string }).key === a.key && meters(a.lat, a.lng, b.lat, b.lng) < 25))) continue;
    out.push(a);
  }
  return out.map(({ key: _k, ...a }) => a);
}
