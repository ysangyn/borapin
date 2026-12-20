import { COUNTRY_BY_ID } from '../lib/geo';
import { CONSULAR_CALL, entryWindow, prepFor } from '../lib/prep';
import { tripDays } from '../lib/dates';
import PassportLine from './PassportLine';
import type { Trip } from '../lib/types';

const today = () => { const k = new Date(Date.now() + 9 * 3600_000); return k.toISOString().slice(0, 10); };
const tel = (n: string) => `tel:${n.replace(/[^+\d]/g, '')}`;

/**
 * 준비 탭 '떠나기 전 준비': 그 나라에 들어갈 때 꼭 해야 하는 것부터 (입국 서류 → 여권 → 가져가면 안 되는 것 → 돈·카드 → 교통 → 앱 → 급할 때).
 * 손으로 정리해 공식 자료와 대조한 자료(src/data/prep.json)만 보여 주고, 아직 안 채운 나라는 아무것도 그리지 않는다.
 */
export default function CountryPrep({ trip, countryId }: { trip: Trip; countryId: string }) {
  const c = prepFor(countryId);
  if (!c) return null;
  const name = COUNTRY_BY_ID.get(countryId)?.name ?? '';
  const first = tripDays(trip.when)[0] ?? null;
  const at = `${+c.at.slice(0, 4)}년 ${+c.at.slice(5)}월`;
  return (
    <section className="card white prep-card country-prep" id="prep-country" data-testid="country-prep">
      <div className="hub-label">{name} 입국과 현지에서</div>

      {c.entry.map((e) => {
        const w = entryWindow(e, first, today());
        return (
          <div key={e.t} className="cprep-must" data-testid="cprep-entry">
            <b>{e.t}</b>
            {w?.line && <span className={'cprep-when' + (w.state === 'open' ? ' on' : '')} data-testid="cprep-window">{w.line}</span>}
            <span className="small">{e.d}</span>
            {e.warn && <span className="tiny muted">{e.warn}</span>}
            <a className="btn sm" href={e.url} target="_blank" rel="noreferrer">작성하러 가기 · {e.label}</a>
          </div>
        );
      })}

      <div className="cprep-sec">
        <b className="cprep-h">여권</b>
        <span className="small">{c.passport.line}</span>
        <PassportLine trip={trip} />
        <a className="tiny" href={c.passport.url} target="_blank" rel="noreferrer">{c.passport.label}</a>
      </div>

      {c.ban.length > 0 && (
        <div className="cprep-sec" data-testid="cprep-ban">
          <b className="cprep-h">가져가면 안 되는 것</b>
          {c.ban.map((b) => <span key={b.t} className="small"><b>{b.t}</b> · {b.d} <a className="tiny" href={b.url} target="_blank" rel="noreferrer">{b.label}</a></span>)}
        </div>
      )}

      <details className="cprep-more">
        <summary>돈·카드</summary>
        {c.money.map((m) => <span key={m.t} className="small"><b>{m.t}</b> · {m.d}</span>)}
      </details>
      <details className="cprep-more">
        <summary>교통카드·다닐 때</summary>
        {c.transit.map((m) => <span key={m.t} className="small"><b>{m.t}</b> · {m.d}</span>)}
      </details>
      <details className="cprep-more">
        <summary>깔아 둘 앱</summary>
        {c.apps.map((m) => <span key={m.n} className="small"><b>{m.n}</b> · {m.d}</span>)}
      </details>
      <details className="cprep-more" data-testid="cprep-sos">
        <summary>급할 때</summary>
        <div className="cprep-nums">
          {c.sos.nums.map((n) => <a key={n.n} className="chip" href={tel(n.n)}>{n.t} <b>{n.n}</b></a>)}
        </div>
        <span className="small"><b>{c.sos.mission.name}</b> · <a href={tel(c.sos.mission.tel)}>{c.sos.mission.tel}</a>{c.sos.mission.after && <> · 밤·휴일 <a href={tel(c.sos.mission.after)}>{c.sos.mission.after}</a></>}</span>
        {(c.sos.mission.more ?? []).map((m) => <span key={m.name} className="small">{m.name} · <a href={tel(m.tel)}>{m.tel}</a>{m.after && <> · 밤·휴일 <a href={tel(m.after)}>{m.after}</a></>}</span>)}
        {c.sos.mission.addr && <span className="tiny muted">{c.sos.mission.addr}{c.sos.mission.how ? ` · ${c.sos.mission.how}` : ''}</span>}
        <span className="small">영사콜센터(서울, 24시간) · <a href={tel(CONSULAR_CALL)}>{CONSULAR_CALL}</a></span>
        <a className="tiny" href={c.sos.mission.url} target="_blank" rel="noreferrer">대표부·대사관 홈페이지</a>
      </details>

      <span className="tiny muted">{at} 기준으로 공식 안내와 맞춰 봤어요. 입국 조건은 바뀌니 떠나기 전에 링크에서 한 번 더 확인해 주세요.</span>
    </section>
  );
}
