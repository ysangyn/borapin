import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { fetchAbout } from '../lib/nearby';
import SpotDetail, { type SpotTarget } from './SpotDetail';
import type { Place } from '../lib/types';

/**
 * 가이드의 곳 하나 (사용자 의견 12-04: 이름만 보고는 뭔지 몰라 담기가 망설여진다).
 * 이름을 누르면 알아보기 창(위키백과 요약·사진·영상·블로그 후기), 옆의 ＋는 일정에 넣기, ✓를 다시 누르면 빼기.
 */
export default function GuidePick({ name, place, kind, added, onAdd, onRemove, pos, alt, label, into }: { name: string; place: Place; kind: 'see' | 'eat'; added?: boolean; onAdd?: () => void; /** ✓를 다시 누르면 일정에서 빼기 (사용자 의견 12-04) */ onRemove?: () => void; /** 자리 (볼 곳 자료) */ pos?: { lat: number; lng: number }; /** 알아보기에서 함께 찾을 다른 이름 (영어 이름) */ alt?: string; /** 이름 옆 작은 글씨 (갈래) */ label?: string; /** 담는 곳이 일정이 아닐 때 (가고 싶은 곳) */ into?: 'wish' }) {
  const auth = useAuth();
  const [spot, setSpot] = useState<SpotTarget | null>(null);
  const [busy, setBusy] = useState(false);
  const city = place.t === 'country' ? place.city ?? '' : '';
  const open = async () => {
    if (busy) return;
    setBusy(true);
    const names = alt && alt !== name ? [name, alt] : [name];
    const got = auth.status === 'ready' ? await fetchAbout(auth.user, names, city).catch((): Record<string, never> => ({})) : {};
    const about = names.map((n) => got[n]).find(Boolean);
    setBusy(false);
    setSpot({ name, area: city, place, kind: kind === 'eat' ? 'food' : 'spot', about: about ?? undefined, ...(pos ? { lat: pos.lat, lng: pos.lng } : {}) });
  };
  return (
    <span className={'guide-pick' + (added ? ' on' : '')} data-testid="guide-pick">
      <button type="button" className="guide-pick-name" onClick={() => void open()} aria-label={`${name} 알아보기`}>{busy ? '…' : name}{label && !busy && <span className="guide-pick-label">{label}</span>}</button>
      {onAdd && (
        <button type="button" className="guide-pick-add" aria-pressed={!!added} disabled={added && !onRemove} onClick={added ? onRemove : onAdd} aria-label={into === 'wish' ? (added ? `${name} 가고 싶은 곳에 담았어요` : `${name} 가고 싶은 곳에 담기`) : added ? `${name} 일정에서 빼기` : `${name} 일정에 넣기`}>{added ? '✓' : '＋'}</button>
      )}
      {spot && <SpotDetail spot={spot} onClose={() => setSpot(null)} />}
    </span>
  );
}
