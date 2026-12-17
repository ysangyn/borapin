import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { fetchAtms, here, walkText } from '../lib/nearby';
import { atmCardsLine, atmMapUrl, atmWalkUrl, atmWhere, type AtmItem } from '../lib/atm';

type At = { lat: number; lng: number };

/**
 * 가까운 ATM (해외). at이 있으면 그 둘레(숙소), 없으면 누를 때 지금 위치로 찾는다.
 * 목록은 오픈스트리트맵(worker /atm). 못 받으면 지도 앱 검색 링크만 — 링크는 언제나 같이 둔다.
 * 누르기 전에는 찾지 않는다(위치를 묻지 않고, 공개 지도 서버에 부담을 주지 않으려고).
 */
export default function AtmNear({ at, label, city, testId = 'atm-near' }: { at?: At | null; label: string; city: string; testId?: string }) {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [from, setFrom] = useState<At | null>(null);
  const [list, setList] = useState<AtmItem[] | null>(null);
  const [shown, setShown] = useState(4);

  const find = async () => {
    setBusy(true);
    setMsg('');
    let p = at ?? null;
    if (!p) {
      const h = await here();
      if ('error' in h) { setMsg(h.error); setBusy(false); return; }
      p = h;
    }
    setFrom(p);
    const r = await fetchAtms(auth.status === 'ready' ? auth.user : null, p.lat, p.lng);
    setList(r?.items ?? []);
    setMsg(!r ? '목록을 받지 못했어요. 지도 앱에서 찾아보세요' : r.home ? '국내에서는 지도 앱에서 찾는 게 더 정확해요' : r.items.length ? '' : '둘레에 지도에 적힌 ATM이 없어요. 지도 앱에서 찾아보세요');
    setShown(4);
    setBusy(false);
  };

  return (
    <div className="atm-near" data-testid={testId}>
      {list === null ? (
        <button type="button" className="btn sm ghost" disabled={busy} onClick={() => void find()} data-testid={`${testId}-find`}>{busy ? '찾는 중…' : `${label} 가까운 ATM 찾기`}</button>
      ) : (
        <>
          {list.slice(0, shown).map((a) => (
            <a key={a.id} className="atm-row" href={atmWalkUrl(a)} target="_blank" rel="noreferrer" data-testid="atm-item">
              <span className="atm-copy">
                <b>{a.name}</b>
                {a.local && <span className="tiny muted">{a.local}</span>}
                <span className="tiny muted">{[walkText(a), atmWhere(a)].filter(Boolean).join(' · ')}</span>
                {a.cards.length > 0 && <span className="tiny">받는 카드(지도 표시): {atmCardsLine(a)}</span>}
              </span>
              <span className="chip">길 찾기</span>
            </a>
          ))}
          {list.length > shown && <button type="button" className="link-btn" onClick={() => setShown(list.length)}>{list.length - shown}곳 더 보기</button>}
          {list.length > 0 && <span className="tiny muted">© OpenStreetMap 기여자 · 빠진 ATM이 있을 수 있고, 수수료는 화면에서 꼭 확인해요</span>}
        </>
      )}
      {msg && <span className="small muted" data-testid={`${testId}-msg`}>{msg}</span>}
      <a className="tiny" href={atmMapUrl(from ?? at ?? null, city)} target="_blank" rel="noreferrer" data-testid={`${testId}-map`}>지도 앱에서 ATM 찾기</a>
    </div>
  );
}
