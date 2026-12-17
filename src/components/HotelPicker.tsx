import { useEffect, useState } from 'react';
import { geoNearOf, lookupHotels, type HotelHit } from '../lib/placeLookup';
import type { Place } from '../lib/types';

/**
 * 숙소 이름으로 찾기 (해외): OpenStreetMap에서 후보 다섯 → 고르면 자리와 현지 글자 주소.
 * 예약 칸(주소 채우기)과 계획하기 '어디서 자요?'(동선 출발점)가 같이 쓴다. 이름만 보내고 사람 정보는 보내지 않는다.
 */
export default function HotelPicker({ place, query, onPick, onSkip, skipLabel, auto }: { place: Place; query: string; onPick: (h: HotelHit) => void; onSkip?: () => void; skipLabel?: string; /** 열리자마자 찾기 */ auto?: boolean }) {
  const [hits, setHits] = useState<HotelHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const near = geoNearOf(place);
  const off = !near || near.cc.toLowerCase() === 'kr';
  const find = async () => {
    if (!query.trim() || off) return;
    setBusy(true);
    setHits(await lookupHotels(query, near!));
    setBusy(false);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (auto) void find(); }, []);
  if (off) return null;
  if (!hits) return <button type="button" className="link-btn hotel-find" disabled={busy || !query.trim()} onClick={() => void find()} data-testid="hotel-find">{busy ? '찾는 중…' : '이름으로 자리·주소 찾기'}</button>;
  return (
    <div className="hotel-hits" data-testid="hotel-hits">
      {!hits.length && <span className="tiny muted">못 찾았어요 · 영어 이름으로 다시 적거나, 지도 링크를 붙여 주세요</span>}
      {hits.map((h) => (
        <button key={`${h.local}${h.lat}`} type="button" className="hotel-hit" onClick={() => onPick(h)} data-testid="hotel-hit">
          <b>{h.name}{h.name !== h.local && <span className="tiny muted"> {h.local}</span>}{!h.lodging && <span className="tiny muted"> · 숙소가 아닐 수 있어요</span>}</b>
          <span className="tiny muted">{h.addr}</span>
        </button>
      ))}
      <div style={{ display: 'flex', gap: 12 }}>
        <button type="button" className="link-btn" onClick={() => setHits(null)}>다시 찾기</button>
        {onSkip && <button type="button" className="link-btn" onClick={onSkip}>{skipLabel ?? '고르지 않고 이대로'}</button>}
      </div>
      <span className="tiny muted">OpenStreetMap 자료예요 · 주소는 예약 확인서와 한 번 맞춰 보세요</span>
    </div>
  );
}
