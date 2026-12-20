import type { BookPage } from '../lib/book';

/** 동선 지도: 바깥 지도 없이 SVG로 (인터넷 없이 열리는 파일·인쇄에도). 이름은 아래 목록에, 지도엔 번호만 */
export default function RouteMap({ p }: { p: Extract<BookPage, { kind: 'map' }> }) {
  const W = p.w * 1000, H = p.h * 1000, S = Math.max(W, H) / 1000;
  const r = 26 * S, fs = 26 * S;
  // 가까운 표시끼리 겹치면 조금씩 밀어 낸다 (어림 그림이라 몇십 m 옮겨도 괜찮음)
  const marks = [...(p.stay ? [{ q: p.stay, rad: r * 1.1 }] : []), ...p.days.flatMap((d) => d.pts.map((q) => ({ q, rad: r }))), ...p.loose.map((q) => ({ q, rad: r * 0.6 }))]
    .map((m) => ({ ...m, x: m.q.x * W, y: m.q.y * H }));
  for (let it = 0; it < 40; it++) {
    for (let i = 0; i < marks.length; i++) for (let j = i + 1; j < marks.length; j++) {
      const a = marks[i], b = marks[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, need = a.rad + b.rad + 4 * S;
      if (d >= need) continue;
      const push = (need - d) / 2, ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
    }
    for (const m of marks) { m.x = Math.min(W - m.rad, Math.max(m.rad, m.x)); m.y = Math.min(H - m.rad, Math.max(m.rad, m.y)); }
  }
  const pos = new Map(marks.map((m) => [m.q, m]));
  const X = (q: { x: number }) => pos.get(q as never)?.x ?? q.x * W, Y = (q: { y: number }) => pos.get(q as never)?.y ?? q.y * H;
  return (
    <>
      <svg className="gb-map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="동선 지도: 날마다 다른 색 번호, 집 표시는 숙소">
        <rect x="0" y="0" width={W} height={H} rx={18 * S} fill="#F7F5FF" />
        {Array.from({ length: 5 }, (_, i) => <line key={`v${i}`} x1={(W * (i + 1)) / 6} y1="0" x2={(W * (i + 1)) / 6} y2={H} stroke="#ECE8F7" strokeWidth={2 * S} />)}
        {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1="0" y1={(H * (i + 1)) / 6} x2={W} y2={(H * (i + 1)) / 6} stroke="#ECE8F7" strokeWidth={2 * S} />)}
        {p.days.map((d) => {
          const pts = [...(p.stay ? [p.stay] : []), ...d.pts];
          return <polyline key={d.label} points={pts.map((q) => `${X(q)},${Y(q)}`).join(' ')} fill="none" stroke={d.color} strokeWidth={5 * S} strokeDasharray={`${14 * S} ${10 * S}`} strokeLinecap="round" strokeLinejoin="round" opacity="0.75" />;
        })}
        {p.stay && (
          <g transform={`translate(${X(p.stay)} ${Y(p.stay)}) scale(${S})`}>
            <path d="M-26 6 L0 -24 L26 6 L18 6 L18 26 L-18 26 L-18 6 Z" fill="#1E1640" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
          </g>
        )}
        {p.loose.map((q) => <circle key={q.name} cx={X(q)} cy={Y(q)} r={12 * S} fill="#fff" stroke="#8A80A8" strokeWidth={4 * S} />)}
        {p.days.map((d) => d.pts.map((q) => (
          <g key={`${d.label}${q.no}`}>
            <circle cx={X(q)} cy={Y(q)} r={r} fill={d.color} stroke="#fff" strokeWidth={4 * S} />
            <text x={X(q)} y={Y(q)} dy="0.35em" textAnchor="middle" fontSize={fs} fontWeight="800" fill="#fff">{q.no}</text>
          </g>
        )))}
        <text x={W - 24 * S} y={44 * S} textAnchor="end" fontSize={24 * S} fontWeight="700" fill="#8A80A8">북 ↑</text>
      </svg>
      <div className="gb-map-legend">
        {p.stay && <p className="gb-map-row"><span className="gb-map-home" aria-hidden="true" /><b>숙소</b> {p.stay.name}</p>}
        {p.days.map((d) => (
          <p key={d.label} className="gb-map-row">
            <span className="gb-map-sw" style={{ background: d.color }} aria-hidden="true" /><b>{d.label}</b>{' '}
            {d.pts.map((q) => `${q.no} ${q.name}`).join(' · ')}
          </p>
        ))}
        {p.loose.length > 0 && <p className="gb-map-row"><span className="gb-map-sw gb-loose" aria-hidden="true" /><b>날짜 안 정함</b> {p.loose.map((q) => q.name).join(' · ')}</p>}
        <p className="gb-muted">거리와 방향을 어림한 그림이에요. 길 찾기는 지도 앱으로 해요.</p>
      </div>
    </>
  );
}
