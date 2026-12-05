/**
 * 볼 곳 빌드 결과(sights-N.json 여러 개)를 합쳐 src/data/sights.json을 만든다.
 * 도시마다 더 많이 받은 쪽을 쓰고, 이름을 다듬고(괄호 꼬리·뒤에 붙은 원어 떼기), 같은 이름은 하나만 둔다.
 *   npx tsx scripts/sights-merge.ts out.json a.json b.json …
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Sight, SightsData } from '../src/lib/sights';

const HANGUL = /[가-힣]/;

export function cleanName(raw: string): string | null {
  let s = raw.replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').trim();
  // 한글 뒤에 원어(대문자로 시작해 소문자가 섞인 낱말)가 이어지면 그 앞까지
  const m = s.match(/^(.*[가-힣])\s+[A-Z][a-zà-ÿ].*$/u);
  if (m) s = m[1];
  s = s.replace(/\s+/g, ' ').trim();
  // '크 크 탐보마차이'처럼 '으'만 있는 한 글자 조각 = 따옴표·약자를 잘못 읽은 것
  if (s.split(' ').some((w) => /^[그크스트드르프브즈츠]$/.test(w))) return null;
  return HANGUL.test(s) ? s : null;
}

/** replace: 다시 받은 결과. 여기 있는 도시는 개수와 상관없이 이것으로 바꾼다 */
export function mergeSights(parts: SightsData[], replace: SightsData[] = [], deny: Record<string, string[]> = {}): SightsData {
  const cities: SightsData['cities'] = {};
  let at = '';
  for (const p of parts) {
    if (p.at > at) at = p.at;
    for (const [k, v] of Object.entries(p.cities)) {
      const items: Sight[] = [];
      const seen = new Set<string>([k.split(':')[1]]);
      for (const it of v.items) {
        const n = cleanName(it.n);
        if (!n || seen.has(n)) continue;
        seen.add(n);
        items.push({ ...it, n });
      }
      if (items.length > (cities[k]?.items.length ?? 0)) cities[k] = { src: v.src, items };
    }
  }
  for (const p of replace) {
    if (p.at > at) at = p.at;
    for (const [k, v] of Object.entries(mergeSights([p]).cities)) cities[k] = v;
  }
  for (const [k, names] of Object.entries(deny)) {
    if (!cities[k]) continue;
    const no = new Set(names);
    cities[k] = { ...cities[k], items: cities[k].items.filter((i) => !no.has(i.n)) };
    if (!cities[k].items.length) delete cities[k];
  }
  const sorted = Object.fromEntries(Object.entries(cities).sort(([a], [b]) => a.localeCompare(b)));
  return { at, cities: sorted };
}

if (process.argv[1]?.endsWith('sights-merge.ts')) {
  // npx tsx scripts/sights-merge.ts out.json a.json b.json --replace c.json d.json
  const [out, ...rest] = process.argv.slice(2);
  const cut = rest.indexOf('--replace');
  const files = cut < 0 ? rest : rest.slice(0, cut);
  const repl = cut < 0 ? [] : rest.slice(cut + 1);
  const read = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as SightsData;
  // 손으로 빼는 이름 (엉터리로 지어진 것)
  const deny = existsSync('scripts/sights-deny.json') ? (JSON.parse(readFileSync('scripts/sights-deny.json', 'utf8')) as Record<string, string[]>) : {};
  const m = mergeSights(files.map(read), repl.map(read), deny);
  writeFileSync(out, JSON.stringify(m) + '\n');
  const n = Object.values(m.cities).reduce((a, c) => a + c.items.length, 0);
  console.log(`도시 ${Object.keys(m.cities).length}곳, 볼 곳 ${n}개 → ${out}`);
}
