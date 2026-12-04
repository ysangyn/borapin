/**
 * 위키보이저 목록(볼 곳·먹을 곳…)이 OSM에 실제로 있는지 맞춰 보는 순수 함수.
 * scripts/wv-coverage.ts가 쓰고, tests/unit/wvMatch.test.ts가 지킨다. 네트워크 없음.
 */
import type { FindItem } from '../worker/src/findParse';

/** area: 길·영역(way·relation)이라 좌표가 가운데점일 때 */
export interface OsmEl { id: string; lat: number; lng: number; tags: Record<string, string>; area?: boolean }
export interface Keys { latin: string[]; cjk: string[] }

const CJK = /[぀-ヿ㐀-鿿가-힯]/;
const GENERIC = new Set(['the', 'of', 'and', 'a', 'de']);

/** 소문자, 발음 기호 빼기, 문장 부호는 띄어쓰기로 */
export function norm(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

/** 'Nagoya Castle (名古屋城 Nagoya-jō)' → latin: nagoya castle, nagoya jo / cjk: 名古屋城 */
export function keysOf(names: string[]): Keys {
  const latin = new Set<string>(), cjk = new Set<string>();
  for (const raw of names) {
    if (!raw) continue;
    const parts = raw.split(/[()（）;/、,]|\s[-–]\s/);
    for (const part of parts) {
      for (const bit of part.split(/\s+(?=[぀-ヿ㐀-鿿가-힯])|(?<=[぀-ヿ㐀-鿿가-힯])\s+/)) {
        const t = bit.trim();
        if (!t) continue;
        if (CJK.test(t)) { const c = t.replace(/\s+/g, ''); if (c.length >= 2) cjk.add(c); }
        else { const n = norm(t); if (n.length >= 3) latin.add(n); }
      }
    }
  }
  return { latin: [...latin], cjk: [...cjk] };
}

const OSM_NAME_TAGS = ['name', 'name:en', 'name:ja-Latn', 'name:ja_rm', 'name:zh-Latn-pinyin', 'name:zh_pinyin', 'int_name', 'official_name', 'alt_name', 'old_name', 'name:ja', 'name:zh', 'name:zh-Hant', 'name:zh-Hans', 'name:ko'];

export function osmKeys(tags: Record<string, string>): Keys {
  return keysOf(OSM_NAME_TAGS.flatMap(k => (tags[k] ?? '').split(';')));
}

function tokens(s: string): Set<string> {
  return new Set(s.split(' ').filter(w => !GENERIC.has(w)));
}

/** 이름이 같은 곳을 가리키는지 */
export function sameName(a: Keys, b: Keys): boolean {
  for (const x of a.cjk) for (const y of b.cjk) {
    if (x === y) return true;
    const [s, l] = x.length <= y.length ? [x, y] : [y, x];
    if (s.length >= 2 && l.includes(s)) return true;
  }
  for (const x of a.latin) for (const y of b.latin) {
    if (x === y) return true;
    const cx = x.replace(/ /g, ''), cy = y.replace(/ /g, '');
    if (cx === cy) return true;
    const [cs, cl] = cx.length <= cy.length ? [cx, cy] : [cy, cx];
    if (cs.length >= 6 && cl.includes(cs)) return true;
    const [s, l] = x.length <= y.length ? [x, y] : [y, x];
    if (s.length >= 5 && (` ${l} `).includes(` ${s} `)) return true;
    const tx = tokens(x), ty = tokens(y);
    const inter = [...tx].filter(w => ty.has(w)).length;
    const union = new Set([...tx, ...ty]).size;
    if (union && inter / union >= 0.6) return true;
  }
  return false;
}

export function meters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = 6371000, rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad, dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

export const NEAR_M = 300;
export const NEAR_AREA_M = 1000;

/** 좌표 둘레(300m)에서 이름이 맞는 가장 가까운 OSM 요소 */
export function findMatch(item: FindItem, els: OsmEl[]): { el: OsmEl; m: number } | null {
  if (item.lat == null || item.lng == null) return null;
  const k = keysOf([item.name]);
  let best: { el: OsmEl; m: number } | null = null;
  for (const el of els) {
    const m = meters(item.lat, item.lng, el.lat, el.lng);
    if (m > (el.area ? NEAR_AREA_M : NEAR_M)) continue;
    if (item.wikidata && el.tags.wikidata === item.wikidata) return { el, m };
    if (!sameName(k, osmKeys(el.tags))) continue;
    if (!best || m < best.m) best = { el, m };
  }
  return best;
}

export interface Row {
  city: string; kind: FindItem['kind']; name: string;
  coords: boolean; matched: boolean; dist?: number;
  wikidata: boolean; koName?: string; hours: boolean; osmName?: string;
  /** 한글 이름이 어디서 왔나: OSM name:ko, 위키데이터, 표기 규칙 */
  koFrom?: 'osm' | 'wikidata' | 'rule'; ruleName?: string;
}

export interface CitySum {
  city: string; total: number; byKind: Record<string, number>;
  coords: number; matched: number; ko: number; hours: number; wikidata: number;
  /** 바로 쓸 수 있는 곳: 좌표 있고 OSM 확인되고 한글 이름까지 */
  ready: number;
}

export function summarize(city: string, rows: Row[]): CitySum {
  const byKind: Record<string, number> = {};
  for (const r of rows) byKind[r.kind] = (byKind[r.kind] ?? 0) + 1;
  const c = (f: (r: Row) => boolean) => rows.filter(f).length;
  return {
    city, total: rows.length, byKind,
    coords: c(r => r.coords), matched: c(r => r.matched), ko: c(r => !!r.koName),
    hours: c(r => r.hours), wikidata: c(r => r.wikidata),
    ready: c(r => r.matched && !!r.koName),
  };
}

export function pct(n: number, d: number): string {
  return d ? `${Math.round((n / d) * 100)}%` : '-';
}

const RELIGION: Record<string, string> = { buddhist: '절', shinto: '신사', christian: '교회', muslim: '모스크', taoist: '도교 사원', hindu: '힌두 사원', jewish: '회당' };
const TAG_CAT: [string, string, string][] = [
  ['tourism', 'museum', '박물관'], ['tourism', 'gallery', '미술관'], ['tourism', 'zoo', '동물원'], ['tourism', 'aquarium', '수족관'],
  ['tourism', 'theme_park', '놀이공원'], ['tourism', 'viewpoint', '전망'], ['historic', 'castle', '성'], ['historic', 'palace', '궁'],
  ['historic', 'fort', '요새'], ['historic', 'monument', '기념물'], ['historic', 'memorial', '기념물'], ['historic', 'ruins', '유적'],
  ['historic', 'archaeological_site', '유적'], ['leisure', 'park', '공원'], ['leisure', 'garden', '정원'], ['leisure', 'nature_reserve', '자연'],
  ['natural', 'peak', '산'], ['natural', 'beach', '해변'], ['natural', 'cave_entrance', '동굴'], ['waterway', 'waterfall', '폭포'],
  ['natural', 'water', '호수'], ['amenity', 'marketplace', '시장'], ['amenity', 'theatre', '극장'], ['man_made', 'tower', '탑'],
  ['man_made', 'bridge', '다리'], ['building', 'cathedral', '성당'], ['building', 'temple', '절'], ['building', 'shrine', '신사'],
  ['amenity', 'onsen', '온천'], ['tourism', 'attraction', '명소'], ['historic', '*', '옛터'],
];

/** OSM 꼬리표 → 우리말 갈래 (볼 곳 카드에 이름 옆으로). 모르면 undefined */
export function catOf(tags: Record<string, string>): string | undefined {
  if (tags.amenity === 'place_of_worship') return RELIGION[tags.religion ?? ''] ?? '종교 시설';
  for (const [k, v, ko] of TAG_CAT) if (tags[k] && (v === '*' || tags[k] === v)) return ko;
  return undefined;
}

const REGION_SECTIONS = /^(cities|towns|other destinations|districts|regions)$/i;

/** 위키보이저 지역 문서의 도시·가 볼 곳 링크 (문서 제목). 파일·분류 링크는 뺀다 */
export function regionLinks(text: string): string[] {
  const out: string[] = [];
  let on = false;
  for (const line of text.split('\n')) {
    const h = line.match(/^=+\s*(.+?)\s*=+\s*$/);
    if (h) { on = REGION_SECTIONS.test(h[1]); continue; }
    if (!on || !/^\s*\*/.test(line)) continue;
    // 줄마다 첫 링크만 (설명 속 링크는 다른 곳일 때가 많다)
    const m = line.match(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/);
    if (!m) continue;
    const t = m[1].trim();
    if (/^(file|image|category|wikipedia|w|commons):/i.test(t) || out.includes(t)) continue;
    out.push(t);
  }
  return out;
}

/** 볼 곳에 담을지: See는 모두, Do는 지도에서 장소 갈래가 잡힐 때, Buy는 시장일 때만 */
export function keepKind(kind: string, cat: string | undefined): boolean {
  if (kind === 'see') return true;
  if (kind === 'do') return !!cat;
  if (kind === 'buy') return cat === '시장';
  return false;
}
