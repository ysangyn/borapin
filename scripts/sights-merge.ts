/**
 * 볼 곳 빌드 결과(sights-N.json 여러 개)를 합쳐 src/data/sights.json을 만든다.
 * 도시마다 더 많이 받은 쪽을 쓰고, 이름을 다듬고(괄호 꼬리·뒤에 붙은 원어 떼기), 같은 이름은 하나만 둔다.
 *   npx tsx scripts/sights-merge.ts out.json a.json b.json …
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Sight, SightsData } from '../src/lib/sights';

const HANGUL = /[가-힣]/;

export function cleanName(raw: string): string | null {
  let s = raw.replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').trim();
  // 한글 뒤에 원어(대문자로 시작해 소문자가 섞인 낱말)가 이어지면 그 앞까지
  const m = s.match(/^(.*[가-힣])\s+[A-Z][a-zà-ÿ].*$/u);
  if (m) s = m[1];
  s = s.replace(/\s+/g, ' ').trim();
  return HANGUL.test(s) ? s : null;
}

export function mergeSights(parts: SightsData[]): SightsData {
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
  const sorted = Object.fromEntries(Object.entries(cities).sort(([a], [b]) => a.localeCompare(b)));
  return { at, cities: sorted };
}

if (process.argv[1]?.endsWith('sights-merge.ts')) {
  const [out, ...files] = process.argv.slice(2);
  const m = mergeSights(files.map((f) => JSON.parse(readFileSync(f, 'utf8')) as SightsData));
  writeFileSync(out, JSON.stringify(m) + '\n');
  const n = Object.values(m.cities).reduce((a, c) => a + c.items.length, 0);
  console.log(`도시 ${Object.keys(m.cities).length}곳, 볼 곳 ${n}개 → ${out}`);
}
