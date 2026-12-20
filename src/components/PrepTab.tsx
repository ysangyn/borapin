import DirectWays from './DirectWays';
import WayPicker from './WayPicker';
import StopoverFind from './StopoverFind';
import { daysOf } from '../lib/planCal';
import { Link } from 'react-router-dom';
import PackingCard from './PackingCard';
import BookingsCard from './BookingsCard';
import CountryPrep from './CountryPrep';
import PrepTodos from './PrepTodos';
import { CommonPrep, PrepFaq } from './CommonPrep';
import CityInfo from './CityInfo';
import { Icon } from './ui';
import { monthsLabel, seasonFor, useSeasons } from '../lib/seasons';
import { flightLinks } from '../lib/flights';
import { accessLine } from '../lib/transport';
import { cityFor, useWorld } from '../lib/world';
import { LANG_LABEL, phraseLangFor } from '../lib/phrases';
import { placeLabel, placeLong, placeParam } from '../lib/geo';
import { festivalPeriod, isOngoing, upcomingFestivals, useFestivals } from '../lib/festivals';
import type { Trip } from '../lib/types';

/**
 * 갈 예정 여행의 '준비' 탭: 흩어져 있던 준비를 한곳에.
 * 떠나기 전 할 일(언제 무엇을, 12-21) → 가이드북 → 예약 → 나라 입국·현지 → 돈·통신 → 준비물 → 가는 길 → 도시 정보 → 자주 묻는 것
 */
export default function PrepTab({ trip, trips }: { trip: Trip; trips: Trip[] }) {
  const seasons = useSeasons();
  const world = useWorld();
  const fest = useFestivals();
  const places = trip.places;
  const abroad = places.map((p) => (p.t === 'country' ? cityFor(world, p) : null)).find(Boolean) ?? null;
  const code = abroad ? phraseLangFor(abroad.lang) : null;
  const speak = !abroad ? null
    : code && code !== 'en' ? { to: `/phrases/${code}?city=${encodeURIComponent(abroad.city)}`, title: `${LANG_LABEL[code]} 한마디`, line: '인사·주문·길 묻기 30문장 · 한글 발음과 소리로' }
    : { to: '/study', title: '오늘의 영어', line: '떠나기 전 하루 3문장씩 · 공항·호텔·식당 표현부터' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="prep-tab">
      {/* 12-21: 맨 위에 '언제 무엇을' — 아래 카드들은 자세히 보는 곳 */}
      <PrepTodos trip={trip} />
      <Link to={`/trips/${trip.id}/book`} className="book-cta" data-testid="prep-book">
        <span className="book-cta-spine" aria-hidden="true" />
        <span className="book-cta-copy">
          <b>가이드북으로 보기 · 저장</b>
          <span>일정·예약·입국·급할 때 번호를 한 권으로. 저장해 두면 인터넷이 없어도 열려요.</span>
        </span>
        <Icon name="chev" size={18} />
      </Link>
      <BookingsCard trip={trip} />
      {[...new Set(places.filter((p) => p.t === 'country').map((p) => p.id))].map((id) => <CountryPrep key={id} trip={trip} countryId={id} />)}
      {/* 해외 공통(돈·통신)은 나라별 준비 바로 아래 한 번만 */}
      {places.some((p) => p.t === 'country') && <CommonPrep stay={trip.stay?.lat != null && trip.stay?.lng != null ? { lat: trip.stay.lat, lng: trip.stay.lng } : null} city={abroad?.city ?? ''} />}
      <PackingCard trip={trip} trips={trips} />

      <section className="card white prep-card" data-testid="prep-way">
        <div className="hub-label">가는 길</div>
        <div className="hub-way-rows">
          {places.map((p) => {
            const s = seasonFor(seasons, p);
            const m = trip.when.m ?? s?.m[0] ?? null;
            const f = flightLinks(p, m);
            const line = accessLine(p);
            const fs = p.t === 'kr' ? upcomingFestivals(fest, p.code, new Date(), 120)[0] : undefined;
            return (
              <div key={placeParam(p)} className="prep-place">
                <div className="prep-place-name">{placeLong(p)}</div>
                {/* 여행지(첫 곳)는 고른 가는 길·돌아오는 길, 나머지 곳은 한 번에 가는 길 한 줄 */}
                {p.t === 'kr' && placeParam(p) === placeParam(places[0]) ? (
                  <><WayPicker trip={trip} dir="go" /><StopoverFind destCode={p.code} trip={{ id: trip.id, firstDay: daysOf(trip.when)[0] ?? null }} noHomeHint={false} /><WayPicker trip={trip} dir="back" /></>
                ) : p.t === 'kr' ? <DirectWays code={p.code} /> : null}
                {line && <div className="hub-way-row static"><Icon name="pin" size={16} /><span>{p.t === 'kr' ? '가까운 역·공항' : '공항'} <b>{line}</b></span></div>}
                {f && !(trip.bookings ?? []).some((b) => b.kind === 'flight') && <a className="hub-way-row" href={f.skyscanner} target="_blank" rel="noreferrer"><Icon name="external" size={16} /><span>항공권 보기 · {f.label}{m ? ` · ${m}월` : ''}</span></a>}
                {s && <div className="hub-way-row static"><Icon name="sun" size={16} /><span>가기 좋은 때 <b>{monthsLabel(s.m)}</b> · {s.why}</span></div>}
                {fs && <Link className="hub-way-row" to={`/map?sel=${placeParam(p)}`}><Icon name="flag" size={16} /><span>{isOngoing(fs) ? '지금 열리는 축제' : '축제'} <b>{fs.t}</b> · {festivalPeriod(fs)}</span></Link>}
                <Link className="hub-way-row" to={`/map?sel=${placeParam(p)}`}><Icon name="map" size={16} /><span>{placeLabel(p)} 지도·볼거리·우리 기록 보기</span></Link>
              </div>
            );
          })}
        </div>
      </section>

      {places.filter((p) => p.t === 'country').map((p) => {
        const c = cityFor(world, p);
        return (
          <section key={placeParam(p)} className="card white prep-card" data-testid="prep-city">
            <div className="hub-label">{placeLong(p)} 기본 정보</div>
            {c ? <CityInfo place={p} compact tours month={trip.when.m ?? null} /> : <div className="small muted">이 곳의 도시 정보는 아직 없어요. 나라만 고른 여행이면 도시를 넣어 보세요.</div>}
          </section>
        );
      })}

      <PrepFaq abroad={places.some((p) => p.t === 'country')} />

      {/* 말 익히기: 해외 여행일 때만, 그 나라 말로 (영어권은 오늘의 영어) */}
      {speak && (
        <Link to={speak.to} className="card white prep-card" style={{ color: 'inherit' }} data-testid="prep-speak">
          <div className="hub-label">{speak.title}</div>
          <div className="small">{speak.line}</div>
        </Link>
      )}
    </div>
  );
}
