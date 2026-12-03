import FindTogether from './FindTogether';
import { alarmFor, fxFor, safetyNews, useAbroad, visaFor } from '../lib/abroad';
import { Link } from 'react-router-dom';
import { josa } from 'es-hangul';
import { Icon } from './ui';
import { LANG_LABEL, phraseLangFor } from '../lib/phrases';
import { monthsLabel } from '../lib/seasons';
import { cityFor, COST_LABEL, flyLabel, tzLabel, useWorld, WALK_LABEL, type WorldCity } from '../lib/world';
import type { Place } from '../lib/types';
import { localTimeText, tzText } from '../lib/tz';
import TourPick from './TourPick';
import { useEffect, useState } from 'react';
import { wearLine, type CityClimate } from '../lib/wear';

/** 도시 달별 기후는 도시 카드를 열 때만 받는다 (첫 묶음에 넣지 않게) */
let WEAR: Record<string, CityClimate> | null = null;
export function useWear(key: string) {
  const [c, setC] = useState<CityClimate | null>(() => WEAR?.[key] ?? null);
  useEffect(() => {
    let on = true;
    import('../data/wear.json').then((m) => { WEAR = (m.default as { cities: Record<string, CityClimate> }).cities; if (on) setC(WEAR[key] ?? null); }, () => {});
    return () => { on = false; };
  }, [key]);
  return c;
}

/**
 * 해외 도시 기본 정보 (world.json): 통화·말·콘센트·시차·비행시간·입국 메모 + 먹거리·볼거리.
 * 현지어 한마디 단추는 여기 하나만 둔다(준비 탭도 이걸 쓴다).
 * 준비에 바로 쓰이게, 먹거리·볼거리는 눌러서 가고 싶은 곳 메모에 넣을 수 있다.
 */
export default function CityInfo({ place, onAdd, compact, tours, month }: { place: Place; onAdd?: (kind: 'foods' | 'spots', text: string) => void; compact?: boolean; tours?: boolean; month?: number | null }) {
  const world = useWorld();
  const w = cityFor(world, place);
  if (!w) return null;
  return <><CityFacts w={w} onAdd={onAdd} compact={compact} updated={world?.updated} tours={tours} month={month} />{!compact && <FindTogether place={{ t: 'country', id: w.c, city: w.city }} cityEn={w.en} />}</>;
}

export function CityFacts({ w, onAdd, compact, updated, tours, month }: { w: WorldCity; onAdd?: (kind: 'foods' | 'spots', text: string) => void; compact?: boolean; updated?: string; tours?: boolean; month?: number | null }) {
  const place: Place = { t: 'country', id: w.c, city: w.city };
  const tz = tzText(place) || tzLabel(w.tz);
  const now = localTimeText(place);
  // 외교부·환율 자료는 따로 받는다: 받는 중(undefined)엔 그렇다고 쓰고, 못 받으면(null) 세계 도시 자료의 손 메모만
  const abroad = useAbroad();
  const pending = abroad === undefined;
  const alarm = alarmFor(w.c, abroad ?? null), visa = visaFor(w.c, abroad ?? null), fx = fxFor(w.cur, abroad ?? null);
  const safety = safetyNews([w.c], abroad ?? null);
  const climate = useWear(`${w.c}:${w.city}`);
  const m = month ?? new Date().getMonth() + 1;
  const wear = wearLine(climate, m);
  return (
    <div className="city-info" data-testid="city-info">
      {!compact && <div className="small" style={{ color: 'var(--ink2)' }}>{w.line}</div>}
      <dl className="city-facts">
        <div><dt>가기 좋은 때</dt><dd>{monthsLabel(w.best)} · {w.why}</dd></div>
        {wear && <div data-testid="city-wear"><dt>{m}월 옷차림</dt><dd>{wear}<span className="tiny muted"> · 평년 기후 · 떠나기 전 날씨 확인</span></dd></div>}
        <div><dt>비행</dt><dd>인천에서 {flyLabel(w.fly)}</dd></div>
        <div><dt>시차</dt><dd data-testid="city-tz">{tz}{now ? ` · 지금 그곳은 ${now}` : ''}</dd></div>
        <div><dt>돈</dt><dd>{w.cur} · {COST_LABEL[w.cost]}{fx ? <span className="tiny muted"> · {fx.text} ({fx.at})</span> : null}</dd></div>
        <div><dt>말·콘센트</dt><dd>{w.lang} · {w.plug}</dd></div>
        <div><dt>걷기</dt><dd>{WALK_LABEL[w.walk]}{w.with.length ? ` · ${josa(w.with.join('·'), '와/과')} 좋아요` : ''}</dd></div>
        {alarm && <div data-testid="city-alarm"><dt>여행경보</dt><dd className={alarm.lvl >= 3 ? 'alarm-high' : alarm.lvl === 2 ? 'alarm-mid' : ''}>{alarm.text}<span className="tiny muted"> · 외교부 {alarm.at} 기준</span></dd></div>}
        {safety && <div data-testid="city-safety"><dt>안전 소식</dt><dd>{safety.t}<span className="tiny muted"> · 외교부 {safety.when}</span></dd></div>}
        <div><dt>입국</dt><dd data-testid="city-visa">{visa ? <>{visa.text}<span className="tiny muted"> · 외교부 {visa.at} 기준{w.entry && !w.entry.startsWith(visa.text.slice(0, 3)) ? ` · 참고: ${w.entry}` : ''} · 떠나기 전 확인</span></> : <>{w.entry}<span className="tiny muted">{updated ? ` · ${updated.slice(0, 7).replace('-', '.')} 기준` : ''}{pending ? ' · 외교부 자료 받는 중' : ''} · 떠나기 전 확인</span></>}</dd></div>
      </dl>
      {phraseLink(w)}
      {tours && <TourPick city={w.city} />}
      <div className="city-picks">
        <span className="tiny muted" style={{ fontWeight: 600 }}>먹거리</span>
        <div className="chips">{w.eat.map((t) => <Pick key={t} text={t} onAdd={onAdd ? () => onAdd('foods', t) : undefined} />)}</div>
        <span className="tiny muted" style={{ fontWeight: 600 }}>볼거리</span>
        <div className="chips">{w.see.map((t) => <Pick key={t} text={t} onAdd={onAdd ? () => onAdd('spots', t) : undefined} />)}</div>
      </div>
    </div>
  );
}

/** 현지어 한마디로 가는 길 (영어권은 오늘의 영어로) */
function phraseLink(w: WorldCity) {
  const code = phraseLangFor(w.lang);
  if (!code) return null;
  const to = code === 'en' ? '/study' : `/phrases/${code}?city=${encodeURIComponent(w.city)}`;
  return <Link to={to} className="btn sm soft" style={{ alignSelf: 'flex-start' }} data-testid="city-phrases"><Icon name="play" size={14} />{code === 'en' ? '영어 표현 익히기' : `${LANG_LABEL[code]} 한마디 30문장`}</Link>;
}

function Pick({ text, onAdd }: { text: string; onAdd?: () => void }) {
  if (!onAdd) return <span className="chip" style={{ cursor: 'default' }}>{text}</span>;
  return <button type="button" className="chip" onClick={onAdd} aria-label={`${text} 메모에 넣기`}>{text}<Icon name="plus" size={13} stroke={2.4} /></button>;
}
