import { josa } from 'es-hangul';
import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { useToast } from './ui';
import { cityFor, useWorld } from '../lib/world';
import { REGION_BY_CODE } from '../lib/geo';
import { cityPos } from '../lib/cityPos';
import { useTripWeather } from '../lib/tripWeather';
import { wxSummary, wxWord } from '../lib/wx';
import { wearLine } from '../lib/wear';
import { useWear } from './CityInfo';
import { safetyNews, useAbroad } from '../lib/abroad';
import { addPlan, deletePlan, restorePlan, usePlan } from '../lib/tripExtras';
import FxCalc from './FxCalc';
import NewsStrip from './NewsStrip';
import CityGuideView from './CityGuideView';
import CitySights from './CitySights';
import PassportLine from './PassportLine';
import GuidePick from './GuidePick';
import { useClimate, useHolidays, usePlacePos } from '../lib/climate';
import { holidaysIn, packHints, sunTimes } from '../lib/rules';
import { COUNTRY_BY_ID } from '../lib/geo';
import { patchTrip } from '../lib/data';
import type { Trip } from '../lib/types';

const DOW = ['일', '월', '화', '수', '목', '금', '토'];

/**
 * 예정 여행 개요의 '떠나기 전 한눈에' (사용자 의견 12-03): 여행 날짜 날씨, 환율 계산, 대표 볼거리·먹거리(눌러서 일정에), 현지 소식.
 * 책 한 권에서 먼저 찾아보는 것들을 한 화면에. 자료가 없는 칸은 통째로 뺀다.
 */
export default function TripBrief({ trip, onOpenPlan }: { trip: Trip; onOpenPlan: () => void }) {
  const auth = useAuth();
  const toast = useToast();
  const world = useWorld();
  const abroad = useAbroad();
  const place = trip.places[0];
  const w = place ? cityFor(world, place) : null;
  const climate = useWear(w ? `${w.c}:${w.city}` : '');
  const cp = w ? cityPos(`${w.c}:${w.city}`) : null;
  const kr = place?.t === 'kr' ? REGION_BY_CODE.get(place.code) : null;
  const user = auth.status === 'ready' ? auth.user : null;
  const found = usePlacePos(user, cp || kr ? null : place);
  const pos = cp ? { lat: cp[0], lng: cp[1] } : kr ? { lat: kr.lat, lng: kr.lng } : found;
  const days = useTripWeather(user, pos, trip.when);
  // 정리된 평년 기후(wear.json)가 없는 도시는 지난 세 해 기록으로 (어느 도시든, 규칙만)
  const fetched = useClimate(user, climate ? null : pos);
  const clim = climate ?? fetched;
  const month = trip.when.m ?? null;
  const wear = !days && month ? wearLine(clim, month) : null;
  // 첫날 해 뜨고 지는 시각: 현지 시차는 도시 자료(tz) → 기록 자료(off) → 국내는 한국 시간
  const first = trip.when.y && trip.when.m && trip.when.d ? `${trip.when.y}-${String(trip.when.m).padStart(2, '0')}-${String(trip.when.d).padStart(2, '0')}` : null;
  const last = first && trip.when.d2 ? `${trip.when.y2 ?? trip.when.y}-${String(trip.when.m2 ?? trip.when.m).padStart(2, '0')}-${String(trip.when.d2).padStart(2, '0')}` : first;
  const off = place?.t === 'kr' ? 540 : w ? 540 + w.tz * 60 : fetched?.off ?? null;
  const sun = first && pos && off != null ? sunTimes(pos.lat, pos.lng, first, off) : null;
  const cc = place?.t === 'kr' ? 'KR' : place ? COUNTRY_BY_ID.get(place.id)?.iso2 : undefined;
  const hols = useHolidays(user, cc ?? undefined, trip.when.y ?? null);
  const holsIn = first && last ? holidaysIn(hols, first, last) : [];
  const have = new Set((trip.packing ?? []).map((p) => p.t));
  const hints = packHints(clim, month, w?.plug).filter((t) => !have.has(t));
  const plan = usePlan(trip.id);
  const [busy, setBusy] = useState<string | null>(null);
  const safety = w ? safetyNews([w.c], abroad ?? null) : null;
  if (!place) return null;

  const inPlan = (name: string) => !!plan?.some((p) => p.name === name);
  const add = async (name: string, kind: 'see' | 'eat') => {
    if (busy || inPlan(name)) return;
    setBusy(name);
    try {
      const order = (plan?.reduce((m, p) => Math.max(m, p.order), 0) ?? 0) + 1;
      await addPlan(trip.id, name, order, null, { kind });
      toast(kind === 'eat' ? `'${name}' 먹어 보기를 일정에 넣었어요` : `'${name}'${josa.pick(name, '을/를')} 일정에 넣었어요`, { label: '일정 보기', onClick: onOpenPlan });
    } catch { toast('넣지 못했어요'); }
    setBusy(null);
  };
  // 이름을 누르면 알아보기, ＋는 일정에 넣기 (사용자 의견 12-04: 뭔지 알아야 담는다)
  /** ✓를 다시 누르면 일정에서 뺀다 (이름이 같은 곳, 되돌리기 있음) */
  const remove = (name: string) => {
    const it = plan?.find((p) => p.name === name);
    if (!it) return;
    deletePlan(it.id).catch(() => toast('빼지 못했어요'));
    toast(`'${name}'${josa.pick(name, '을/를')} 일정에서 뺐어요`, { label: '되돌리기', onClick: () => void restorePlan(it) });
  };
  const chips = (list: string[], kind: 'see' | 'eat') => (
    <div className="chips">
      {list.map((t) => <GuidePick key={t} name={t} place={place} kind={kind} added={inPlan(t)} onAdd={() => void add(t, kind)} onRemove={() => remove(t)} />)}
    </div>
  );
  const hasWx = !!days?.length || !!wear || !!sun || holsIn.length > 0 || hints.length > 0;
  if (!hasWx && !w) return <NewsStrip place={place} title="요즘 그곳 소식" />;

  return (
    <>
    <section className="card white trip-brief" data-testid="trip-brief">
      <h2 className="h2" style={{ fontSize: 17 }}>떠나기 전 한눈에</h2>
      <PassportLine trip={trip} onlyWarn />

      {hasWx && (
        <div className="brief-block" data-testid="brief-weather">
          <b className="brief-h">{days?.length ? '여행 날짜 날씨' : wear ? `${month}월 날씨와 옷차림` : '날씨와 챙길 것'}</b>
          {days?.length ? (
            <>
              <div className="wx-days">
                {days.map((d) => {
                  const dt = new Date(`${d.d}T00:00:00`), x = wxWord(d.code);
                  return (
                    <div key={d.d} className="wx-day">
                      <span className="tiny muted">{dt.getMonth() + 1}.{dt.getDate()} {DOW[dt.getDay()]}</span>
                      <span className="wx-e" role="img" aria-label={x.t}>{x.e}</span>
                      <b>{d.hi}°<span className="muted"> / {d.lo}°</span></b>
                      <span className="tiny muted">{d.pop != null ? `비 ${d.pop}%` : x.t}</span>
                    </div>
                  );
                })}
              </div>
              <span className="small">{wxSummary(days)}</span>
              <span className="tiny muted">예보는 바뀌어요 · Open-Meteo</span>
            </>
          ) : wear && (
            <>
              <span className="small">{wear}</span>
              <span className="tiny muted">평년 기후예요. 떠나기 보름 전부터는 그날그날 예보로 바뀌어요.</span>
            </>
          )}
          {sun && <span className="small" data-testid="brief-sun">☀ 해 {sun.rise}에 뜨고 {sun.set}에 져요 <span className="tiny muted">· 첫날 현지 시각</span></span>}
          {holsIn.map((h) => <span key={h.d} className="small" data-testid="brief-holiday">📅 {Number(h.d.slice(5, 7))}월 {Number(h.d.slice(8))}일은 현지 공휴일({h.local || h.name}) · 쉬는 가게가 있거나 붐빌 수 있어요</span>)}
          {hints.length > 0 && (
            <div className="brief-pack" data-testid="brief-pack">
              <span className="small">챙길 것 · {hints.join(', ')}</span>
              <button type="button" className="link-btn small" onClick={() => void patchTrip(trip.id, { packing: [...(trip.packing ?? []), ...hints.map((t) => ({ t, who: null, done: false }))] }).then(() => toast(`준비물에 ${hints.length}가지를 넣었어요`), () => toast('넣지 못했어요'))} data-testid="brief-pack-add">준비물에 넣기</button>
            </div>
          )}
        </div>
      )}

      {w && <div className="brief-block"><FxCalc cur={w.cur} /></div>}

      {w && (
        <div className="brief-block" data-testid="brief-picks">
          <b className="brief-h">대표 볼거리 <span className="tiny muted" style={{ fontWeight: 400 }}>이름을 누르면 알아보기 · ＋ 넣기 · ✓ 빼기</span></b>
          {chips(w.see, 'see')}
          <b className="brief-h" style={{ marginTop: 4 }}>먹어 볼 것</b>
          {chips(w.eat, 'eat')}
        </div>
      )}

      {(safety || place) && (
        <div className="brief-block" data-testid="brief-news">
          {safety && <div className="small" data-testid="brief-safety"><b className="brief-h" style={{ display: 'block' }}>안전 소식</b>{safety.t}<span className="tiny muted"> · 외교부 {safety.when}</span></div>}
          <NewsStrip place={place} title="요즘 그곳 소식" />
        </div>
      )}
    </section>
    <CityGuideView place={place} onAdd={(n, k) => void add(n, k)} onRemove={remove} inPlan={inPlan} />
    <CitySights place={place} trip={trip} onOpenPlan={onOpenPlan} />
    </>
  );
}
