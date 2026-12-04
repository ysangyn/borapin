/**
 * 자동 가이드(B층) '볼 곳' 빌드. 세계 도시(world.json)마다:
 *  위키보이저 'See' 목록 → OSM에서 같은 곳 확인 → 한글 이름(OSM name:ko → 위키데이터 → 표기 규칙) → 갈래(OSM 꼬리표)
 * 확인과 한글 이름이 둘 다 있는 곳만 남긴다. AI를 쓰지 않는다.
 * SHARD=i SHARDS=n 으로 나눠 돌리고, 결과 sights-i.json을 손으로 합쳐 src/data/sights.json에 넣는다.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { listings, overpass, ruleName, wikidata, type Lang } from './wv-coverage';
import { catOf, findMatch } from './wv-match';

interface WorldCity { c: string; city: string; en: string }
export interface Sight { n: string; e: string; la: number; lo: number; c?: string; a?: string }

const LANG: Record<string, Lang> = { JPN: 'ja', CHN: 'zh', TWN: 'zh' };
const HANGUL = /[가-힣]/;
const MAX = 40;

async function city(w: WorldCity): Promise<{ src: string; items: Sight[] } | null> {
  const { items, pages } = await listings(w.en);
  const see = items.filter(it => it.kind === 'see');
  if (!see.length) return null;
  const wd = await wikidata(see.flatMap(it => (it.wikidata ? [it.wikidata] : [])));
  for (const it of see) {
    const x = it.wikidata ? wd.get(it.wikidata) : undefined;
    if (it.lat == null && x?.lat != null) { it.lat = x.lat; it.lng = x.lng; }
  }
  const els = await overpass(see.filter(it => it.lat != null).map(it => ({ lat: it.lat!, lng: it.lng! })));
  const hits = see.map(it => findMatch(it, els));
  const wd2 = await wikidata(hits.flatMap(h => (h?.el.tags.wikidata && !wd.has(h.el.tags.wikidata) ? [h.el.tags.wikidata] : [])));
  const out: Sight[] = [];
  const seen = new Set<string>();
  see.forEach((it, i) => {
    const h = hits[i];
    if (!h) return;
    const wid = it.wikidata ?? h.el.tags.wikidata;
    const known = h.el.tags['name:ko'] || (wid ? (wd.get(wid) ?? wd2.get(wid))?.ko : undefined);
    const lang = LANG[w.c];
    const ko = known || (lang ? ruleName(lang, it, h.el.tags) : undefined);
    if (!ko || !HANGUL.test(ko) || seen.has(ko)) return;
    seen.add(ko);
    const c = catOf(h.el.tags);
    out.push({ n: ko, e: it.name.split(/[(（]/)[0].trim(), la: +h.el.lat.toFixed(5), lo: +h.el.lng.toFixed(5), ...(c ? { c } : {}), ...(it.area ? { a: it.area } : {}) });
  });
  return out.length ? { src: pages[0], items: out.slice(0, MAX) } : null;
}

async function main() {
  const shard = Number(process.env.SHARD ?? 0), shards = Number(process.env.SHARDS ?? 1);
  const world = JSON.parse(readFileSync('src/data/world.json', 'utf8')) as { cities: WorldCity[] };
  const mine = world.cities.filter((_, i) => i % shards === shard);
  const cities: Record<string, { src: string; items: Sight[] }> = {};
  for (const w of mine) {
    const t = Date.now();
    try {
      const r = await city(w);
      if (r) cities[`${w.c}:${w.city}`] = r;
      console.log(`${w.city} (${w.en}): ${r?.items.length ?? 0}곳 · ${Math.round((Date.now() - t) / 1000)}초`);
    } catch (e) { console.log(`${w.city}: 오류 ${String(e).slice(0, 120)}`); }
    // 중간에 끊겨도 받은 만큼은 남게 매번 쓴다
    writeFileSync(`sights-${shard}.json`, JSON.stringify({ at: new Date().toISOString().slice(0, 7), cities }));
  }
  const n = Object.values(cities).reduce((a, c) => a + c.items.length, 0);
  console.log(`\n도시 ${mine.length}곳 중 ${Object.keys(cities).length}곳, 볼 곳 ${n}개`);
}

main().catch(e => { console.error(e); process.exit(1); });
