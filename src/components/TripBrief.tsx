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
import { addPlan, usePlan } from '../lib/tripExtras';
import FxCalc from './FxCalc';
import NewsStrip from './NewsStrip';
import CityGuideView from './CityGuideView';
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
  const pos = cp ? { lat: cp[0], lng: cp[1] } : kr ? { lat: kr.lat, lng: kr.lng } : null;
  const days = useTripWeather(auth.status === 'ready' ? auth.user : null, pos, trip.when);
  const month = trip.when.m ?? null;
  const wear = !days && w && month ? wearLine(climate, month) : null;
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
      toast(`'${name}'${kind === 'eat' ? ' 먹어 보기' : ''}를 일정에 넣었어요`, { label: '일정 보기', onClick: onOpenPlan });
    } catch { toast('넣지 못했어요'); }
    setBusy(null);
  };
  const chips = (list: string[], kind: 'see' | 'eat') => (
    <div className="chips">
      {list.map((t) => (
        <button key={t} type="button" className={'chip brief-pick' + (inPlan(t) ? ' on' : '')} disabled={inPlan(t) || busy === t} onClick={() => void add(t, kind)} aria-label={inPlan(t) ? `${t}, 일정에 있음` : `${t} 일정에 넣기`} data-testid="brief-pick">
          <span aria-hidden="true">{inPlan(t) ? '✓' : '＋'}</span>{t}
        </button>
      ))}
    </div>
  );
  const hasWx = !!days?.length || !!wear;
  if (!hasWx && !w) return <NewsStrip place={place} title="요즘 그곳 소식" />;

  return (
    <>
    <section className="card white trip-brief" data-testid="trip-brief">
      <h2 className="h2" style={{ fontSize: 17 }}>떠나기 전 한눈에</h2>

      {hasWx && (
        <div className="brief-block" data-testid="brief-weather">
          <b className="brief-h">{days?.length ? '여행 날짜 날씨' : `${month}월 날씨와 옷차림`}</b>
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
          ) : (
            <>
              <span className="small">{wear}</span>
              <span className="tiny muted">평년 기후예요. 떠나기 보름 전부터는 그날그날 예보로 바뀌어요.</span>
            </>
          )}
        </div>
      )}

      {w && <div className="brief-block"><FxCalc cur={w.cur} /></div>}

      {w && (
        <div className="brief-block" data-testid="brief-picks">
          <b className="brief-h">대표 볼거리 <span className="tiny muted" style={{ fontWeight: 400 }}>누르면 일정에 들어가요</span></b>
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
    <CityGuideView place={place} onAdd={(n, k) => void add(n, k)} inPlan={inPlan} />
    </>
  );
}
