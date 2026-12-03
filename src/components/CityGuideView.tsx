import { useState } from 'react';
import { guideFor, type CityGuide } from '../lib/guides';
import type { Place } from '../lib/types';

/**
 * 도시 가이드 (손으로 정리한 2층 자료): 들어가는 길 · 시내 교통 · 동네 · 근교 · 현지 요령 · 사 올 것.
 * 책처럼 장을 나누고 하나씩 펼친다. onAdd를 주면 동네 볼거리·근교를 눌러 일정에 넣는다.
 */
export default function CityGuideView({ place, onAdd, inPlan }: { place: Place; onAdd?: (name: string, kind: 'see' | 'eat') => void; inPlan?: (name: string) => boolean }) {
  const g = guideFor(place);
  const [open, setOpen] = useState<string | null>(null);
  if (!g) return null;
  const city = place.t === 'country' ? place.city ?? '' : '';
  const [y, m] = g.at.split('-').map(Number);
  const sec = (id: string, title: string, sub: string, body: React.ReactNode) => (
    <div className={'guide-sec' + (open === id ? ' open' : '')}>
      <button type="button" className="guide-head" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)} data-testid={`guide-${id}`}>
        <b>{title}</b><span className="tiny muted">{sub}</span><span className="guide-chev" aria-hidden="true">›</span>
      </button>
      {open === id && <div className="guide-body">{body}</div>}
    </div>
  );
  const add = (name: string, kind: 'see' | 'eat') => onAdd && (
    <button type="button" className="chip sm brief-pick" disabled={inPlan?.(name)} onClick={() => onAdd(name, kind)} aria-label={inPlan?.(name) ? `${name}, 일정에 있음` : `${name} 일정에 넣기`}>
      <span aria-hidden="true">{inPlan?.(name) ? '✓' : '＋'}</span>{name}
    </button>
  );
  const tds = (list: CityGuide['getIn']) => <dl className="guide-dl">{list.map((x) => <div key={x.t}><dt>{x.t}</dt><dd>{x.d}</dd></div>)}</dl>;
  return (
    <section className="card white city-guide" data-testid="city-guide">
      <div className="row-between" style={{ alignItems: 'baseline' }}>
        <h2 className="h2" style={{ fontSize: 17 }}>{city} 가이드</h2>
        <span className="tiny muted">{y}년 {m}월 기준</span>
      </div>
      {sec('in', '공항에서 시내로', g.getIn.map((x) => x.t.split(' ')[0]).join(' · '), tds(g.getIn))}
      {sec('around', '시내 다니기', g.around.map((x) => x.t.replace(/\(.*\)/, '')).slice(0, 3).join(' · '), tds(g.around))}
      {sec('areas', '동네별로 보기', g.areas.map((a) => a.name.replace(/ \(.*\)/, '')).slice(0, 4).join(' · ') + (g.areas.length > 4 ? ' …' : ''), (
        <div className="guide-areas">
          {g.areas.map((a) => (
            <div key={a.name} className="guide-area">
              <b>{a.name}</b>
              <span className="small">{a.line}</span>
              <div className="chips">{onAdd ? a.see.map((s) => <span key={s}>{add(s, 'see')}</span>) : <span className="small muted">볼거리 · {a.see.join(', ')}</span>}</div>
              {a.eat.length > 0 && <span className="tiny muted">먹을 것 · {a.eat.join(', ')}</span>}
            </div>
          ))}
        </div>
      ))}
      {sec('trips', '근교 당일치기', g.trips.map((t) => t.name).slice(0, 3).join(' · ') + ' …', (
        <div className="guide-areas">
          {g.trips.map((t) => (
            <div key={t.name} className="guide-area">
              <div className="row-between" style={{ alignItems: 'center' }}><b>{t.name}</b><span className="tiny muted">{t.time}</span></div>
              <span className="small">{t.line}</span>
              <span className="tiny muted">가는 법 · {t.how}</span>
              {onAdd && <div className="chips">{add(t.name, 'see')}</div>}
            </div>
          ))}
        </div>
      ))}
      {sec('tips', '알아 두면 좋은 것', `${g.tips.length}가지`, <ul className="guide-tips">{g.tips.map((t) => <li key={t}>{t}</li>)}</ul>)}
      {sec('buy', '사 올 것', g.buy.map((x) => x.t.replace(/\(.*\)/, '')).slice(0, 3).join(' · '), tds(g.buy))}
      <span className="tiny muted">교통·가는 법은 바뀔 수 있어요. 떠나기 전 한 번 더 확인해 주세요.</span>
    </section>
  );
}
