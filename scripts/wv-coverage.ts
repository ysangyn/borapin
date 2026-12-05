/**
 * 자동 가이드(B층)가 얼마나 채워질지 재 본다. 손으로 돌리는 측정용 — 앱 자료는 바꾸지 않는다.
 *  1) 위키보이저 영어판 도시 문서(작으면 하위 문서까지)에서 볼 곳·먹을 곳·할 것·살 것 목록을 뽑고
 *  2) 좌표 둘레 300m의 OSM 요소와 이름(또는 위키데이터 번호)을 맞춰 보고
 *  3) 한글 이름(OSM name:ko → 위키데이터 한국어 이름)과 한국어 위키백과 문서, 영업시간이 있는지 센다.
 * 결과: wv-coverage.md(읽는 용), wv-coverage.json(전체 행). CI의 wv-probe 브랜치에서 돈다.
 */
import { writeFileSync } from 'node:fs';
import { pinyin } from 'pinyin-pro';
import { parseListings, type FindItem } from '../worker/src/findParse';
import { jaPlaceName, zhPlaceName } from '../src/lib/hangul/names';
import { localPlaceName, type LocalLang } from '../src/lib/hangul/local';
import { findMatch, keysOf, pct, summarize, type CitySum, type OsmEl, type Row } from './wv-match';

export type Lang = 'ja' | 'zh' | LocalLang;
const CITIES: [string, string, Lang][] = [
  ['나고야', 'Nagoya', 'ja'], ['고베', 'Kobe', 'ja'], ['나라', 'Nara', 'ja'], ['히로시마', 'Hiroshima', 'ja'], ['벳푸', 'Beppu', 'ja'],
  ['하코다테', 'Hakodate', 'ja'], ['가오슝', 'Kaohsiung', 'zh'], ['타이중', 'Taichung', 'zh'], ['상하이', 'Shanghai', 'zh'], ['칭다오', 'Qingdao', 'zh'],
];

/** 표기 규칙으로 한글 이름 짓기 (못 지으면 undefined). 틀린 이름보다 없는 이름이 낫다 */
export function ruleName(lang: Lang, it: { name: string }, tags?: Record<string, string>): string | undefined {
  if (lang === 'ja') return jaPlaceName(it.name) ?? undefined;
  if (lang !== 'zh') {
    // 현지 이름(OSM name) 먼저, 없으면 위키보이저 이름이 현지어일 때
    for (const n of [tags?.name, it.name.split(/[(（]/)[0].trim()]) {
      if (!n) continue;
      const h = localPlaceName(lang, n);
      if (h) return h;
    }
    return undefined;
  }
  const hanzi = [tags?.name, tags?.['name:zh-Hant'], tags?.['name:zh'], ...keysOf([it.name]).cjk].find(h => h && /^[\u3400-\u9fff]+$/.test(h));
  if (!hanzi) return undefined;
  return zhPlaceName(pinyin(hanzi, { toneType: 'none', type: 'array', v: true }), hanzi, it.name.split(/[(（]/)[0]) ?? undefined;
}

/** 비교용: 띄어쓰기·가운뎃점·괄호 빼기 */
export const flat = (s: string) => s.replace(/\(.*?\)/g, '').replace(/[\s·・\-]/g, '');
export let failedChunks = 0;
const UA = { 'user-agent': 'borapin-coverage/1.0 (https://borapin.web.app; travel guide data check)' };
const WV = 'https://en.wikivoyage.org/w/api.php';
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function json(url: string, init?: RequestInit): Promise<any> {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { ...init, headers: { ...UA, ...(init?.headers ?? {}) } });
      if (r.ok) return await r.json();
      console.log(`  ${r.status} ${url.slice(0, 80)}`);
    } catch (e) { console.log(`  오류 ${String(e).slice(0, 80)}`); }
    await sleep(3000 * (i + 1));
  }
  return null;
}

export async function wikitext(page: string): Promise<{ title: string; text: string } | null> {
  const j = await json(`${WV}?action=parse&format=json&prop=wikitext&redirects=1&page=${encodeURIComponent(page)}`);
  return j?.parse ? { title: j.parse.title, text: j.parse.wikitext['*'] } : null;
}

async function subpages(title: string): Promise<string[]> {
  const j = await json(`${WV}?action=query&format=json&list=allpages&apnamespace=0&aplimit=50&apprefix=${encodeURIComponent(title + '/')}`);
  return (j?.query?.allpages ?? []).map((p: any) => p.title);
}

export async function listings(page: string): Promise<{ items: FindItem[]; pages: string[] }> {
  const main = await wikitext(page);
  if (!main) return { items: [], pages: [] };
  const pages = [main.title];
  let items = parseListings(main.text);
  if (items.length < 40) {
    for (const sp of (await subpages(main.title)).slice(0, 20)) {
      await sleep(500);
      const w = await wikitext(sp);
      if (!w) continue;
      pages.push(sp);
      items = items.concat(parseListings(w.text).map(it => ({ ...it, area: it.area || sp.split('/').pop() })));
    }
  }
  const seen = new Set<string>();
  return { items: items.filter(it => !seen.has(it.name.toLowerCase()) && !!seen.add(it.name.toLowerCase())), pages };
}

/** 이번 호출에서 못 받은 덩이 수 (overpass 부를 때마다 0으로) */
export let failedHere = 0;
export async function overpass(points: { lat: number; lng: number }[], pause = 4000): Promise<OsmEl[]> {
  failedHere = 0;
  const out = new Map<string, OsmEl>();
  for (let i = 0; i < points.length; i += 25) {
    const chunk = points.slice(i, i + 25);
    const q = `[out:json][timeout:120];(${chunk.map(p => `nwr(around:300,${p.lat},${p.lng})[name];`).join('')});out tags center;`;
    let got: any = null;
    for (const ep of OVERPASS) {
      got = await json(ep, { method: 'POST', body: new URLSearchParams({ data: q }), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
      if (got) break;
    }
    if (!got) { failedChunks++; failedHere++; }
    for (const e of got?.elements ?? []) {
      const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
      if (lat == null || !e.tags) continue;
      out.set(`${e.type[0]}${e.id}`, { id: `${e.type[0]}${e.id}`, lat, lng, tags: e.tags, area: e.type !== 'node' });
    }
    await sleep(pause);
  }
  return [...out.values()];
}

interface WdInfo { ko?: string; kowiki?: boolean; lat?: number; lng?: number }
export async function wikidata(ids: string[]): Promise<Map<string, WdInfo>> {
  const out = new Map<string, WdInfo>();
  const uniq = [...new Set(ids)];
  for (let i = 0; i < uniq.length; i += 50) {
    const j = await json(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|sitelinks|claims&languages=ko&sitefilter=kowiki&ids=${uniq.slice(i, i + 50).join('|')}`);
    for (const [id, e] of Object.entries<any>(j?.entities ?? {})) {
      const c = e.claims?.P625?.[0]?.mainsnak?.datavalue?.value;
      out.set(id, { ko: e.labels?.ko?.value, kowiki: !!e.sitelinks?.kowiki, ...(c ? { lat: c.latitude, lng: c.longitude } : {}) });
    }
    await sleep(500);
  }
  return out;
}

async function main() {
  const sums: (CitySum & { pages: number; rescued: number; kowiki: number })[] = [];
  const all: Row[] = [];
  const md: string[] = [];
  const agree = { both: 0, same: 0, near: 0, diff: [] as string[] };
  const ruleSamples: string[] = [];
  for (const [ko, page, lang] of CITIES) {
    console.log(`\n# ${ko} (${page})`);
    const { items, pages } = await listings(page);
    console.log(`  문서 ${pages.length}개, 목록 ${items.length}개`);
    // 좌표가 없지만 위키데이터 번호가 있으면 거기서 좌표를 받아 되살린다
    const wd = await wikidata(items.flatMap(it => (it.wikidata ? [it.wikidata] : [])));
    let rescued = 0;
    for (const it of items) {
      const w = it.wikidata ? wd.get(it.wikidata) : undefined;
      if (it.lat == null && w?.lat != null) { it.lat = w.lat; it.lng = w.lng; rescued++; }
    }
    const pts = items.filter(it => it.lat != null).map(it => ({ lat: it.lat!, lng: it.lng! }));
    const els = await overpass(pts);
    console.log(`  OSM 요소 ${els.length}개`);
    const rows: Row[] = [];
    const osmWd: string[] = [];
    const hits = items.map(it => findMatch(it, els));
    for (const h of hits) if (h?.el.tags.wikidata) osmWd.push(h.el.tags.wikidata);
    const wd2 = await wikidata(osmWd.filter(id => !wd.has(id)));
    let kowiki = 0;
    items.forEach((it, i) => {
      const h = hits[i];
      const wid = it.wikidata ?? h?.el.tags.wikidata;
      const w = wid ? wd.get(wid) ?? wd2.get(wid) : undefined;
      const known = h?.el.tags['name:ko'] || w?.ko;
      const rule = ruleName(lang, it, h?.el.tags);
      const koFrom = h?.el.tags['name:ko'] ? 'osm' : w?.ko ? 'wikidata' : rule ? 'rule' : undefined;
      const koName = known || rule;
      if (known && rule) {
        agree.both++;
        const a = flat(known), b = flat(rule);
        if (a === b) agree.same++;
        else if (a.includes(b) || b.includes(a)) { agree.near++; agree.diff.push(`(포함) ${ko}: ${it.name} → 규칙 '${rule}' / 기존 '${known}'`); }
        else agree.diff.push(`${ko}: ${it.name} → 규칙 '${rule}' / 기존 '${known}'`);
      }
      if (!known && rule && ruleSamples.length < 400) ruleSamples.push(`${ko}: ${it.name}${h ? ` [${h.el.tags.name}]` : ''} → ${rule}`);
      if (w?.kowiki) kowiki++;
      rows.push({ ...(koFrom ? { koFrom } : {}), ...(rule ? { ruleName: rule } : {}),
        city: ko, kind: it.kind, name: it.name, coords: it.lat != null, matched: !!h, ...(h ? { dist: Math.round(h.m), osmName: h.el.tags.name } : {}),
        wikidata: !!wid, ...(koName ? { koName } : {}), hours: !!h?.el.tags.opening_hours,
      });
    });
    const s = summarize(ko, rows);
    sums.push({ ...s, pages: pages.length, rescued, kowiki });
    all.push(...rows);
    md.push(`\n### ${ko} — 문서 ${pages.length}개, 목록 ${s.total}개`,
      `- 바로 쓸 수 있는 곳(OSM 확인+한글 이름): ${s.ready}곳`,
      `- 확인된 예: ${rows.filter(r => r.matched && r.koName).slice(0, 6).map(r => `${r.koName}(${r.name})`).join(', ') || '없음'}`,
      `- 확인 못 한 예: ${rows.filter(r => r.coords && !r.matched).slice(0, 6).map(r => r.name).join(', ') || '없음'}`,
      `- 좌표 없는 예: ${rows.filter(r => !r.coords).slice(0, 6).map(r => r.name).join(', ') || '없음'}`);
    console.log(`  ${JSON.stringify(s)}`);
  }
  const T = sums.reduce((a, s) => ({ total: a.total + s.total, coords: a.coords + s.coords, matched: a.matched + s.matched, ko: a.ko + s.ko, hours: a.hours + s.hours, ready: a.ready + s.ready, kowiki: a.kowiki + s.kowiki }), { total: 0, coords: 0, matched: 0, ko: 0, hours: 0, ready: 0, kowiki: 0 });
  const fromN = (f: string) => all.filter(r => r.koFrom === f).length;
  const head = [
    `# 자동 가이드 채움 측정 (위키보이저 → OSM 확인 → 한글 이름)`,
    `측정: ${new Date().toISOString().slice(0, 10)} · 도시 ${sums.length}곳 · 목록 ${T.total}개 · 지도 조회 실패 덩이 ${failedChunks}개`,
    '',
    `한글 이름 출처: OSM ${fromN('osm')} · 위키데이터 ${fromN('wikidata')} · 표기 규칙 ${fromN('rule')}`,
    `표기 규칙 검증: 기존 한글 이름이 있는 ${agree.both}곳 중 글자까지 같음 ${agree.same}곳(${pct(agree.same, agree.both)}), 한쪽이 다른 쪽을 포함 ${agree.near}곳 → 합쳐 ${pct(agree.same + agree.near, agree.both)}`,
    '',
    '| 도시 | 목록 (볼·먹·할·살) | 좌표 | OSM 확인 | 한글 이름 | 한국어 위키 | 영업시간 | 바로 쓸 곳 |',
    '|---|---|---|---|---|---|---|---|',
    ...sums.map(s => `| ${s.city} | ${s.total} (${s.byKind.see ?? 0}·${s.byKind.eat ?? 0}·${s.byKind.do ?? 0}·${s.byKind.buy ?? 0}) | ${pct(s.coords, s.total)}${s.rescued ? ` (+${s.rescued} 되살림)` : ''} | ${pct(s.matched, s.total)} | ${pct(s.ko, s.total)} | ${pct(s.kowiki, s.total)} | ${pct(s.hours, s.total)} | ${s.ready} |`),
    `| **합계** | ${T.total} | ${pct(T.coords, T.total)} | ${pct(T.matched, T.total)} | ${pct(T.ko, T.total)} | ${pct(T.kowiki, T.total)} | ${pct(T.hours, T.total)} | ${T.ready} |`,
  ];
  const kinds = ['see', 'eat', 'do', 'buy'].map(k => { const r = all.filter(x => x.kind === k); return `| ${k} | ${r.length} | ${pct(r.filter(x => x.matched).length, r.length)} | ${pct(r.filter(x => x.koName).length, r.length)} | ${r.filter(x => x.matched && x.koName).length} |`; });
  const tail = ['', '## 갈래별', '| 갈래 | 목록 | OSM 확인 | 한글 이름 | 바로 쓸 곳 |', '|---|---|---|---|---|', ...kinds,
    '', '## 표기 규칙과 기존 이름이 다른 곳', ...agree.diff.map(d => `- ${d}`),
    '', '## 표기 규칙으로만 지은 이름 (기존 한글 이름 없음)', ...ruleSamples.map(d => `- ${d}`)];
  writeFileSync('wv-coverage.md', [...head, ...md, ...tail].join('\n') + '\n');
  writeFileSync('wv-coverage.json', JSON.stringify({ sums, rows: all }, null, 1));
  console.log('\n' + head.join('\n'));
}

if (process.argv[1]?.endsWith('wv-coverage.ts')) main().catch(e => { console.error(e); process.exit(1); });
