/**
 * 도시별 열람 수 보고 (CI, 매일): Workers Analytics Engine에서 지난 30일 '나라:도시' 열람 수를 읽어
 * 손으로 정리한 가이드(src/data/guides.json)가 없는 곳 중 많이 본 순서로 '다음에 채울 도시'를 적는다.
 * 사람 정보는 없다 (곳 이름과 수만). 토큰에 'Account Analytics: Read' 권한이 없으면 그렇다고만 적는다.
 */
import { readFileSync } from 'node:fs';

const token = process.env.CLOUDFLARE_API_TOKEN, account = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!token || !account) { console.log('열람 수: Cloudflare 비밀값이 없어 건너뜀'); process.exit(0); }
const guides = new Set(Object.keys(JSON.parse(readFileSync('src/data/guides.json', 'utf8'))));
const world = new Set((JSON.parse(readFileSync('src/data/world.json', 'utf8')).cities as { c: string; city: string }[]).map((w) => `${w.c}:${w.city}`));
const sql = "SELECT blob1 AS k, SUM(_sample_interval) AS n FROM borapin_city_views WHERE timestamp > NOW() - INTERVAL '30' DAY GROUP BY k ORDER BY n DESC LIMIT 60 FORMAT JSON";
const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/analytics_engine/sql`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: sql });
const text = await r.text();
if (!r.ok) {
  console.log(`열람 수: 읽지 못함 (HTTP ${r.status})${r.status === 403 || /auth/i.test(text) ? ' — API 토큰에 Account Analytics: Read 권한을 더해 주세요' : ''}`);
  process.exit(0);
}
const rows = ((JSON.parse(text) as { data?: { k: string; n: number | string }[] }).data ?? []).map((x) => ({ k: x.k, n: Number(x.n) }));
console.log(`== 지난 30일 많이 열어 본 곳 (${rows.length}곳) ==`);
for (const x of rows.slice(0, 30)) console.log(`${String(x.n).padStart(5)}  ${x.k}${guides.has(x.k) ? '  · 가이드 있음' : world.has(x.k) ? '  · 기본 자료 있음' : ''}`);
const next = rows.filter((x) => x.k.includes(':') && !x.k.startsWith('kr:') && !guides.has(x.k)).slice(0, 10);
console.log(`\n== 다음에 가이드를 채울 도시 ==\n${next.map((x, i) => `${i + 1}. ${x.k} (${x.n})`).join('\n') || '아직 모인 수가 적어요'}`);
