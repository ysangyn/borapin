import { Link } from 'react-router-dom';
import { COMMON, prepFaq } from '../lib/common';
import AtmNear from './AtmNear';

const tel = (n: string) => `tel:${n.replace(/[^+\d]/g, '')}`;

/**
 * 준비 탭 '돈·통신 준비' (해외여행 공통): 트래블카드 · 현금 환전 · 로밍/eSIM.
 * 나라와 상관없는 내용이라 나라별 준비 아래에 한 번만 보여 준다. 요금·한도 숫자는 없고 공식 안내로 이어 준다.
 */
export function CommonPrep({ stay, city }: { stay?: { lat: number; lng: number } | null; city: string }) {
  const at = `${+COMMON.at.slice(0, 4)}년 ${+COMMON.at.slice(5)}월`;
  return (
    <section className="card white prep-card country-prep" data-testid="prep-common">
      <div className="hub-label">돈·통신 준비</div>
      {COMMON.sections.map((s) => (
        <details key={s.id} id={`prep-common-${s.id}`} className="cprep-more common-sec" data-testid={`prep-common-${s.id}`}>
          <summary>{s.t}</summary>
          <span className="small">{s.lead}</span>
          <ul className="common-tips">
            {s.tips.map((t) => <li key={t} className="small">{t}</li>)}
          </ul>
          <div className="common-links">
            {s.links.map((l) => (
              <div key={l.n} className="common-link">
                <a href={l.url} target="_blank" rel="noreferrer"><b>{l.n}</b><span className="tiny muted">{l.d}</span></a>
                {l.tel && <a className="chip" href={tel(l.tel)} aria-label={`${l.n} 전화 ${l.tel}`}>전화</a>}
              </div>
            ))}
          </div>
        </details>
      ))}
      <div className="common-atm">
        <span className="small"><b>가까운 ATM</b> {stay ? '숙소 둘레에서 미리 봐 두면 도착해서 덜 헤매요.' : '현지에 도착해서 지금 위치로 찾아요.'}</span>
        <AtmNear at={stay} label={stay ? '숙소' : '지금 위치'} city={city} testId="prep-atm" />
      </div>
      <span className="tiny muted">{at} 기준 · 요금·혜택·한도는 자주 바뀌어요. 떠나기 전 공식 안내에서 확인해요.</span>
    </section>
  );
}

/** 준비 탭 '자주 묻는 것': 여행 상식(faq.json)에서 해외·국내에 맞는 것만. 더 궁금하면 물어보기로 */
export function PrepFaq({ abroad }: { abroad: boolean }) {
  const list = prepFaq(abroad);
  if (!list.length) return null;
  return (
    <section className="card white prep-card country-prep" data-testid="prep-faq">
      <div className="hub-label">자주 묻는 것</div>
      {list.map((f) => (
        <details key={f.id} className="cprep-more">
          <summary>{f.ex}</summary>
          <span className="small"><b>{f.a}</b></span>
          {f.lines.map((l) => <span key={l} className="small">{l}</span>)}
          {f.link && <a className="tiny" href={f.link.href} target="_blank" rel="noreferrer">{f.link.label}</a>}
        </details>
      ))}
      <Link className="tiny" to="/ask">다른 것 물어보기</Link>
    </section>
  );
}
