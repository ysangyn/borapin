/**
 * 나라별 '떠나기 전 준비' 점검 (CI 보고용, 앱은 바꾸지 않는다).
 *  1) 채움: 세계 도시(world.json)의 나라 중 몇 곳을 채웠나, 차례 문서(docs/PREP-QUEUE.md) 순서로 다음 차례
 *  2) 틀 검사: 빠진 칸·링크·가격 숫자 (단위 시험과 같은 검사)
 *  3) 묵은 자료: 기준 달이 6개월 넘은 나라
 *  4) --links: 공식 링크가 살아 있는지 (매주) — 항공사 수하물 안내(airlines.json)·공통 준비(common.json)도 같이
 *  5) 공통 준비(돈·통신) 틀 검사
 */
import fs from 'node:fs';
import { prepCoverage, prepProblems, type PrepData } from '../src/lib/prep';
import { commonLinks, commonProblems, type CommonData } from '../src/lib/common';

const d = JSON.parse(fs.readFileSync('src/data/prep.json', 'utf8')) as PrepData;
const world = JSON.parse(fs.readFileSync('src/data/world.json', 'utf8')) as { cities: { c: string }[] };
const queue = [...fs.readFileSync('docs/PREP-QUEUE.md', 'utf8').matchAll(/`([A-Z]{3})`/g)].map((m) => m[1]);
const out: string[] = [`떠나기 전 준비 점검 · ${new Date().toISOString().slice(0, 10)}`];
const cov = prepCoverage(d, world.cities.map((c) => c.c), queue);
out.push(`채운 나라 ${cov.filled.length} / ${cov.total} (${cov.filled.join(' ')})`, `다음 차례: ${cov.next.slice(0, 10).join(' ')}`);
const common = JSON.parse(fs.readFileSync('src/data/common.json', 'utf8')) as CommonData;
const problems = [...Object.entries(d.countries).flatMap(([id, c]) => prepProblems(id, c)), ...commonProblems(common).map((x) => `공통 준비 ${x}`)];
out.push(problems.length ? `틀 문제 ${problems.length}개\n${problems.map((p) => `  ! ${p}`).join('\n')}` : '틀 문제 없음');
const now = new Date();
const old = Object.entries(d.countries).filter(([, c]) => (now.getUTCFullYear() - +c.at.slice(0, 4)) * 12 + (now.getUTCMonth() + 1 - +c.at.slice(5)) > 6).map(([id, c]) => `${id}(${c.at})`);
out.push(old.length ? `다시 대조할 나라 (기준 달 6개월 넘음): ${old.join(' ')}` : '묵은 자료 없음');

if (process.argv.includes('--links')) {
  let bad = 0;
  for (const [id, c] of Object.entries(d.countries)) {
    const urls = [c.passport.url, ...c.entry.map((e) => e.url), ...c.ban.map((e) => e.url), c.sos.mission.url];
    for (const u of [...new Set(urls)]) {
      try {
        const r = await fetch(u, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (borapin link check)' }, signal: AbortSignal.timeout(20000) });
        if (r.status >= 400) { bad++; out.push(`  ! ${id} ${r.status} ${u}`); }
      } catch (e) { bad++; out.push(`  ! ${id} 못 열음 ${u} (${(e as Error).message.slice(0, 60)})`); }
    }
  }
  const air = JSON.parse(fs.readFileSync('src/data/airlines.json', 'utf8')) as { list: Record<string, { name: string; bag?: string }> };
  for (const [code, a] of Object.entries(air.list)) {
    if (!a.bag) continue;
    try {
      const r = await fetch(a.bag, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (borapin link check)' }, signal: AbortSignal.timeout(20000) });
      if (r.status >= 400) { bad++; out.push(`  ! 수하물 ${code} ${r.status} ${a.bag}`); }
    } catch (e) { bad++; out.push(`  ! 수하물 ${code} 못 열음 ${a.bag} (${(e as Error).message.slice(0, 60)})`); }
  }
  for (const u of commonLinks(common)) {
    try {
      const r = await fetch(u, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 (borapin link check)' }, signal: AbortSignal.timeout(20000) });
      if (r.status >= 400) { bad++; out.push(`  ! 공통 준비 ${r.status} ${u}`); }
    } catch (e) { bad++; out.push(`  ! 공통 준비 못 열음 ${u} (${(e as Error).message.slice(0, 60)})`); }
  }
  out.push(bad ? `열리지 않는 링크 ${bad}개 — 사람이 열어 확인` : '링크 모두 열림');
}
fs.writeFileSync('prep-check.txt', out.join('\n') + '\n');
console.log(out.join('\n'));
if (problems.length) process.exit(1);
