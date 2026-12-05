/**
 * 자동 가이드(B층) '볼 곳' 빌드. 세계 도시(world.json)마다:
 *  위키보이저 'See' 목록 → OSM에서 같은 곳 확인 → 한글 이름(OSM name:ko → 위키데이터 → 표기 규칙) → 갈래(OSM 꼬리표)
 * 확인과 한글 이름이 둘 다 있는 곳만 남긴다. AI를 쓰지 않는다.
 * SHARD=i SHARDS=n 으로 나눠 돌리고, 결과 sights-i.json을 손으로 합쳐 src/data/sights.json에 넣는다.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import * as wv from './wv-coverage';
import { listings, overpass, ruleName, wikidata, wikitext, type Lang } from './wv-coverage';
import { catOf, findMatch, keepKind, regionLinks } from './wv-match';
import type { FindItem } from '../worker/src/findParse';

interface WorldCity { c: string; city: string; en: string }
export interface Sight { n: string; e: string; la: number; lo: number; c?: string; a?: string }

const LANG: Record<string, Lang> = {
  // 말레이·인도네시아어(ms)는 장소 이름에 영어·중국어·보통 낱말이 많이 섞여 빼 둠 (12-05 훑어본 결과)
  JPN: 'ja', CHN: 'zh', TWN: 'zh', VNM: 'vi', ITA: 'it', VAT: 'it',
  ESP: 'es', MEX: 'es', ARG: 'es', CHL: 'es', PER: 'es', COL: 'es', CUB: 'es', URY: 'es', BOL: 'es', ECU: 'es',
};
const HANGUL = /[가-힣]/;
// 나라 말과 다른 말을 쓰는 곳: 표기 규칙을 쓰지 않는다 (카탈루냐어·바스크어·독일어)
const NO_RULE = new Set(['ESP:바르셀로나', 'ESP:마요르카', 'ESP:산세바스티안', 'ITA:돌로미티']);
const MAX = 40;

async function city(w: WorldCity): Promise<{ src: string; items: Sight[]; failed: number } | null> {
  const { items, pages } = await listings(w.en);
  const KIND_ORDER: Record<string, number> = { see: 0, do: 1, buy: 2 };
  let see: FindItem[] = items.filter(it => it.kind in KIND_ORDER);
  // 지역 문서(발리·하와이 등)는 그 안의 도시·가 볼 곳 문서까지 따라간다
  if (see.filter(it => it.kind === 'see').length < 12) {
    const main = await wikitext(w.en);
    for (const link of regionLinks(main?.text ?? '').slice(0, 6)) {
      const sub = await listings(link);
      see = see.concat(sub.items.filter(it => it.kind in KIND_ORDER).map(it => ({ ...it, area: it.area || link })));
      if (sub.pages.length) pages.push(...sub.pages);
      if (see.filter(it => it.kind === 'see').length >= 40) break;
    }
  }
  see = see.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
  if (!see.length) return null;
  const wd = await wikidata(see.flatMap(it => (it.wikidata ? [it.wikidata] : [])));
  for (const it of see) {
    const x = it.wikidata ? wd.get(it.wikidata) : undefined;
    if (it.lat == null && x?.lat != null) { it.lat = x.lat; it.lng = x.lng; }
  }
  const els = await overpass(see.filter(it => it.lat != null).map(it => ({ lat: it.lat!, lng: it.lng! })), 8000);
  const failed = wv.failedHere;
  const hits = see.map(it => findMatch(it, els));
  const wd2 = await wikidata(hits.flatMap(h => (h?.el.tags.wikidata && !wd.has(h.el.tags.wikidata) ? [h.el.tags.wikidata] : [])));
  const out: Sight[] = [];
  const seen = new Set<string>();
  see.forEach((it, i) => {
    const h = hits[i];
    if (!h) return;
    const wid = it.wikidata ?? h.el.tags.wikidata;
    const known = h.el.tags['name:ko'] || (wid ? (wd.get(wid) ?? wd2.get(wid))?.ko : undefined);
    const lang = NO_RULE.has(`${w.c}:${w.city}`) ? undefined : LANG[w.c];
    const ko = known || (lang ? ruleName(lang, it, h.el.tags) : undefined);
    const c = catOf(h.el.tags);
    if (!ko || !HANGUL.test(ko) || seen.has(ko) || !keepKind(it.kind, c)) return;
    seen.add(ko);
    out.push({ n: ko, e: it.name.split(/[(（]/)[0].trim(), la: +h.el.lat.toFixed(5), lo: +h.el.lng.toFixed(5), ...(c ? { c } : {}), ...(it.area ? { a: it.area } : {}) });
  });
  return { src: pages[0], items: out.slice(0, MAX), failed };
}

async function main() {
  const shard = Number(process.env.SHARD ?? 0), shards = Number(process.env.SHARDS ?? 1);
  const world = JSON.parse(readFileSync('src/data/world.json', 'utf8')) as { cities: WorldCity[] };
  // SIGHTS_ONLY=1이면 scripts/sights-only.json에 적은 도시만 (빠졌거나 적게 나온 곳 다시 받기)
  const only = process.env.SIGHTS_ONLY ? new Set(JSON.parse(readFileSync('scripts/sights-only.json', 'utf8')) as string[]) : null;
  const mine = world.cities.filter(c => !only || only.has(`${c.c}:${c.city}`)).filter((_, i) => i % shards === shard);
  const cities: Record<string, { src: string; items: Sight[] }> = {};
  const save = () => writeFileSync(`sights-${shard}.json`, JSON.stringify({ at: new Date().toISOString().slice(0, 7), cities }));
  const retry: WorldCity[] = [];
  const run = async (w: WorldCity, again: boolean) => {
    const t = Date.now();
    try {
      const r = await city(w);
      const k = `${w.c}:${w.city}`;
      if (r && r.items.length && r.items.length >= (cities[k]?.items.length ?? 0)) cities[k] = { src: r.src, items: r.items };
      if (r?.failed && !again) retry.push(w);
      console.log(`${again ? '(다시) ' : ''}${w.city} (${w.en}): ${r?.items.length ?? 0}곳${r?.failed ? ` · 지도 실패 ${r.failed}` : ''} · ${Math.round((Date.now() - t) / 1000)}초`);
    } catch (e) { console.log(`${w.city}: 오류 ${String(e).slice(0, 120)}`); }
    // 중간에 끊겨도 받은 만큼은 남게 매번 쓴다
    save();
  };
  for (const w of mine) await run(w, false);
  if (retry.length) {
    console.log(`\n지도 실패한 ${retry.length}곳을 2분 쉬고 다시`);
    await new Promise(r => setTimeout(r, 120000));
    for (const w of retry) await run(w, true);
  }
  const n = Object.values(cities).reduce((a, c) => a + c.items.length, 0);
  console.log(`\n도시 ${mine.length}곳 중 ${Object.keys(cities).length}곳, 볼 곳 ${n}개`);
}

main().catch(e => { console.error(e); process.exit(1); });
