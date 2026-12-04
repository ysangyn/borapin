import { josa } from 'es-hangul';
import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { useTrips, useWishes } from '../lib/data';
import { guideFor } from '../lib/guides';
import { catLabel, useSights, withoutKnown, type Sight } from '../lib/sights';
import { cityFor, useWorld } from '../lib/world';
import { addPlan, deletePlan, restorePlan, usePlan } from '../lib/tripExtras';
import { hasWishItem, wishItem } from '../lib/wishActions';
import { plannedTripFor } from '../lib/wishes';
import GuidePick from './GuidePick';
import { useToast } from './ui';
import type { Place, Trip } from '../lib/types';

const FIRST = 12;

/**
 * 자동 가이드(B층) '볼 곳' (12-04): 손으로 쓴 가이드가 없는 도시에서, 위키보이저 목록 중
 * OpenStreetMap에서 자리가 확인되고 한글 이름이 있는 곳만 보여 준다. AI가 쓰지 않는다.
 * 이름을 누르면 알아보기, ＋는 예정 여행이 있으면 그 일정(자리와 함께), 없으면 가고 싶은 곳에 담기.
 */
export default function CitySights({ place, trip: given, onOpenPlan }: { place: Place; trip?: Trip | null; onOpenPlan?: () => void }) {
  const auth = useAuth();
  const user = auth.status === 'ready' ? auth.user : null;
  const { at, city: raw } = useSights(place);
  const world = useWorld();
  // 대표 볼거리(FirstTime)에 이미 나온 이름은 빼고 (12-05)
  const city = raw ? { ...raw, items: withoutKnown(raw.items, cityFor(world, place)?.see ?? []) } : null;
  const { trips } = useTrips();
  const { wishes } = useWishes();
  const trip = given ?? plannedTripFor(trips, place) ?? null;
  const plan = usePlan(trip?.id ?? '');
  const toast = useToast();
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  if (!city || !city.items.length || guideFor(place)) return null;

  const inPlan = (s: Sight) => (trip ? !!plan?.some((p) => p.name === s.n) : hasWishItem(wishes ?? [], place, s.n, 'spot'));
  const add = async (s: Sight) => {
    if (busy || !user || inPlan(s)) return;
    setBusy(s.n);
    try {
      if (trip) {
        const order = (plan?.reduce((m, p) => Math.max(m, p.order), 0) ?? 0) + 1;
        const info = [s.c, s.a].filter(Boolean).join(' · ');
        await addPlan(trip.id, s.n, order, null, { kind: 'see', lat: s.la, lng: s.lo, ...(info ? { info } : {}) });
        toast(`'${s.n}'${josa.pick(s.n, '을/를')} 일정에 넣었어요`, onOpenPlan ? { label: '일정 보기', onClick: onOpenPlan } : undefined);
      } else {
        await wishItem(place, s.n, 'spot', user, wishes ?? []);
        toast(`'${s.n}'${josa.pick(s.n, '을/를')} 가고 싶은 곳에 담았어요`);
      }
    } catch { toast(trip ? '넣지 못했어요' : '담지 못했어요'); }
    setBusy(null);
  };
  const remove = trip ? (s: Sight) => {
    const it = plan?.find((p) => p.name === s.n);
    if (!it) return;
    deletePlan(it.id).catch(() => toast('빼지 못했어요'));
    toast(`'${s.n}'${josa.pick(s.n, '을/를')} 일정에서 뺐어요`, { label: '되돌리기', onClick: () => void restorePlan(it) });
  } : undefined;

  const items = all ? city.items : city.items.slice(0, FIRST);
  const rest = city.items.length - FIRST;
  const ym = /^\d{4}-\d{2}$/.test(at) ? `${Number(at.slice(0, 4))}년 ${Number(at.slice(5))}월` : '';
  return (
    <section className="card white city-sights" data-testid="city-sights">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <b style={{ fontSize: 16 }}>볼 곳 <span className="tiny muted" style={{ fontWeight: 400 }}>{city.items.length}곳</span></b>
      </div>
      <div className="chips">
        {items.map((s) => (
          <GuidePick key={s.n} name={s.n} alt={s.e} label={catLabel(s.n, s.c)} pos={{ lat: s.la, lng: s.lo }} place={place} kind="see" {...(trip ? {} : { into: 'wish' as const })}
            added={inPlan(s)} onAdd={user ? () => void add(s) : undefined} onRemove={remove ? () => remove(s) : undefined} />
        ))}
      </div>
      {!all && rest > 0 && <button type="button" className="btn sm ghost" onClick={() => setAll(true)}>{rest}곳 더 보기</button>}
      <span className="tiny muted">
        <a href={`https://en.wikivoyage.org/wiki/${encodeURIComponent(city.src.replace(/ /g, '_'))}`} target="_blank" rel="noreferrer">위키보이지</a> 목록에서
        OpenStreetMap으로 자리를 확인한 곳이에요. 이름은 외래어 표기법대로 옮겼어요{ym ? ` (${ym} 기준)` : ''}. 문 여는 때는 떠나기 전 확인해 주세요.
      </span>
    </section>
  );
}
