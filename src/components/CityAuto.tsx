import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { fetchAbout, type AboutInfo } from '../lib/nearby';
import { COUNTRY_BY_ID } from '../lib/geo';
import { tzLabel, useWorld } from '../lib/world';
import FxCalc from './FxCalc';
import { useClimate, usePlacePos } from '../lib/climate';
import { bestMonths, monthsText, packHints, sunTimes } from '../lib/rules';
import { wearLine } from '../lib/wear';
import type { Place } from '../lib/types';

/**
 * 1층 기본 카드 (사용자 의견 12-03: 계획에 없는 도시도 다 눌러 보고 싶다): 손으로 정리한 자료가 없는 도시도
 * 위키백과 요약 + 같은 나라의 통화·시차·콘센트·입국을 공개 자료로 보여 준다. AI가 쓰지 않는다.
 */
export default function CityAuto({ place }: { place: Place }) {
  const auth = useAuth();
  const world = useWorld();
  const [about, setAbout] = useState<AboutInfo | null | undefined>(undefined);
  const city = place.t === 'country' ? place.city ?? '' : '';
  const country = place.t === 'country' ? COUNTRY_BY_ID.get(place.id) : undefined;
  useEffect(() => {
    if (!city || auth.status !== 'ready') return;
    let on = true;
    void fetchAbout(auth.user, [city], country?.name ?? '').then((m) => on && setAbout(m[city] ?? null));
    return () => { on = false; };
  }, [city, country?.name, auth.status]);
  const user = auth.status === 'ready' ? auth.user : null;
  const pos = usePlacePos(user, place);
  const clim = useClimate(user, pos);
  if (place.t !== 'country' || !city) return null;
  // 나라 단위 사실은 같은 나라의 정리된 도시에서 빌려 온다 (통화·시차·콘센트·말은 나라가 같으면 같다)
  const kin = world?.cities.find((w) => w.c === place.id);
  if (!about && !kin && !clim) return null;
  // 규칙으로만: 가기 좋은 달, 이달 옷차림, 오늘 해 시각, 챙길 것
  const now = new Date();
  const month = now.getMonth() + 1;
  const best = monthsText(bestMonths(clim));
  const wearNow = wearLine(clim, month);
  const today = `${now.getFullYear()}-${String(month).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const off = kin ? 540 + kin.tz * 60 : clim?.off;
  const sun = pos && off != null ? sunTimes(pos.lat, pos.lng, today, off) : null;
  const hints = packHints(clim, month, kin?.plug);
  return (
    <section className="card white city-auto" data-testid="city-auto">
      {about?.img && <img className="city-auto-img" src={about.img} alt="" loading="lazy" referrerPolicy="no-referrer" />}
      <div className="city-auto-body">
        <b style={{ fontSize: 17 }}>{city}{country ? ` · ${country.name}` : ''}</b>
        {about?.short && <p className="small" style={{ margin: 0, lineHeight: 1.65 }} data-testid="city-auto-about">{about.short}</p>}
        {kin && (
          <dl className="city-facts" style={{ margin: 0 }}>
            <div><dt>돈</dt><dd>{kin.cur}</dd></div>
            <div><dt>시차</dt><dd>{tzLabel(kin.tz)}</dd></div>
            <div><dt>콘센트</dt><dd>{kin.plug}</dd></div>
            <div><dt>말</dt><dd>{kin.lang}</dd></div>
          </dl>
        )}
        {(best || wearNow || sun) && (
          <dl className="city-facts" style={{ margin: 0 }} data-testid="city-auto-climate">
            {best && <div><dt>가기 좋은 때</dt><dd>{best}</dd></div>}
            {wearNow && <div><dt>{month}월</dt><dd>{wearNow}</dd></div>}
            {sun && <div><dt>오늘 해</dt><dd>{sun.rise} 뜨고 {sun.set} 져요</dd></div>}
            {hints.length > 0 && <div><dt>지금 가면 챙길 것</dt><dd>{hints.join(', ')}</dd></div>}
          </dl>
        )}
        {kin && <FxCalc cur={kin.cur} compact />}
        <span className="tiny muted">{about?.url ? <a href={about.url} target="_blank" rel="noreferrer">위키백과</a> : '공개 자료'}로 모은 기본 정보예요. 날씨는 지난 세 해 기록(Open-Meteo)의 평균이에요. 많이 찾는 도시부터 가이드를 채워 가요.</span>
      </div>
    </section>
  );
}
