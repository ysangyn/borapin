import LeftoverCard from '../components/LeftoverCard';
import { TripHopesLookback, TripPlanSummary } from '../components/TripPlanSummary';
import TripBrief from '../components/TripBrief';
import { PLAN_STEPS, PLAN_STEP_LABEL, nextPlanStep } from '../lib/planPick';
import { toneOf } from '../lib/members';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import PlanTab from '../components/PlanTab';
import { ScenicPhoto } from '../components/Scene';
import { photoForPlace } from '../lib/media';
import NotesTab from '../components/NotesTab';
import PrepTab from '../components/PrepTab';
import ShareLinkCard, { useShareSync } from '../components/ShareLinkCard';
import { dayLabel, tripDays, useNotes, usePlan } from '../lib/tripExtras';
import { coverNoteOf } from '../lib/capsule';
import { Icon, Spinner, TopBar, useToast } from '../components/ui';
import MapView from '../components/LazyMap';
import { computeStats, deleteTripAll, patchTrip, usePlaces, useTrips } from '../lib/data';
import PhotoGrid from '../components/PhotoGrid';
import { openSlideshow } from '../components/slideshow';
import PhotoImg from '../components/PhotoImg';
import { deletePhoto, photoUsage, suggestPlaces, suggestWhen, useTripPhotos } from '../lib/photos';
import { photosLeft } from '../lib/usage';
import { useStore } from '../lib/store';
import PlaceRecRow from '../components/PlaceRecRow';
import { isWayLine, visitUrl } from '../lib/visitFromPlan';
import { dday, formatWhen, isUpcoming, nightsDays } from '../lib/dates';
import { josa } from 'es-hangul';
import { isOffline } from '../lib/writes';
import { placeLabel, placeLong, placeParam, tripMapMode } from '../lib/geo';
import { tripTabs, type TripTab } from '../lib/stage';
import type { PlaceRec, Trip } from '../lib/types';
import { soloText } from '../lib/solo';

export default function TripDetail() {
  const { id } = useParams();
  const { trips } = useTrips();
  const { places: recs } = usePlaces();
  const tripPhotos = useTripPhotos(id);
  const nav = useNavigate();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [sp, setSp] = useSearchParams();
  const setTab = (t: string) => setSp(t === 'info' ? {} : { tab: t }, { replace: true });
  const notes = useNotes(id);
  const coverNote = coverNoteOf(notes);
  const trip = trips?.find((t) => t.id === id);
  const placesKey = trip ? JSON.stringify(trip.places) : '';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stats = useMemo(() => (trip ? computeStats([{ ...trip, status: 'done' }]) : null), [placesKey]);
  const tripRecs = useMemo(() => (recs ? recs.filter((r) => r.tripId === id) : null), [recs, id]);
  useShareSync(trip, tripPhotos, tripRecs);

  if (!trips) return <Spinner />;
  if (!trip) {
    return (
      <>
        <TopBar back backTo="/trips" title="여행" />
        <div className="page"><div className="empty"><b>이 여행을 찾을 수 없어요</b><span className="small">지워졌거나 주소가 바뀌었어요.</span><Link to="/trips" className="btn sm">여행 목록으로</Link></div></div>
      </>
    );
  }
  // 주소의 tab이 이 여행에 없는 탭이면(예정 여행의 '글', 다녀온 여행의 '준비') 개요로
  const tabs = tripTabs(trip.status);
  const tab: TripTab = tabs.find((t) => t === sp.get('tab')) ?? 'info';
  const photos = tripPhotos ?? [];
  const tripPlace = () => (trip ? trip.places.map(placeLong).join(', ') : null);
  const dd = trip.status === 'planned' ? dday(trip.when) : null;
  const past = trip.status === 'planned' && trip.when.p !== 'unknown' && !isUpcoming(trip.when);
  const removeAll = async () => {
    if (deleting) return;
    if (isOffline()) return toast('인터넷에 연결된 뒤에 지울 수 있어요');
    setDeleting('지우는 중…');
    try {
      await deleteTripAll(trip, (d, t) => t > 30 && setDeleting(`지우는 중… ${Math.round((d / t) * 100)}%`));
      toast('지웠어요');
      nav('/trips', { replace: true });
    } catch (e) {
      console.warn(e);
      toast('다 지우지 못했어요. 다시 해 주세요');
      setDeleting(null);
    }
  };
  const sugWhen = suggestWhen(trip, photos);
  const sugPlaces = suggestPlaces(trip, photos);
  const nd = nightsDays(trip.when);
  const coverScene = trip.places.map(photoForPlace).find(Boolean) ?? null;
  const label: Record<TripTab, string> = {
    info: '개요',
    plan: trip.status === 'done' ? '맛집·명소' : '일정',
    prep: '준비',
    photos: `사진${photos.length ? ` ${photos.length}` : ''}`,
    notes: `글${notes?.length ? ` ${notes.length}` : ''}`,
  };

  return (
    <>
      <TopBar
        back
        backTo="/trips"
        title={<span style={{ fontWeight: 600, fontSize: 17 }}>{trip.status === 'planned' ? '예정된 여행' : trip.kind === 'outing' ? '나들이' : '여행'}</span>}
        right={<Link to={`/trips/${trip.id}/edit`} className="btn sm line"><Icon name="edit" size={16} />고치기</Link>}
      />
      <div className="page" style={{ paddingTop: 4 }}>
        <div>
          <div className="trip-title" data-testid="trip-title">{trip.title}</div>
          <div className="muted" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span>{formatWhen(trip.when)}{nd ? ` · ${nd}` : ''}</span>
            {dd && <span className="tag violet" data-testid="dday">{dd}</span>}
          </div>
        </div>

        {past && (
          <div className="card coral-soft" style={{ display: 'flex', gap: 10, alignItems: 'center' }} data-testid="past-planned">
            <span className="small" style={{ flex: 1 }}><b>다녀오셨나요?</b> 날짜가 지났어요. 다녀왔으면 핀으로, 못 갔으면 날짜를 바꿔요.</span>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <button className="btn sm" onClick={() => patchTrip(trip.id, { status: 'done' }).then(() => toast('다녀온 여행으로 바꿨어요'), () => toast('저장하지 못했어요'))}>다녀왔어요</button>
              <Link to={`/trips/${trip.id}/edit`} className="tiny" style={{ fontWeight: 600, padding: '4px 6px' }} data-testid="past-not">못 갔어요</Link>
            </span>
          </div>
        )}

        {tab === 'info' && photos.length > 0 && (
          <button className={'trip-cover pola' + (coverNote ? ' with-line' : '')} onClick={() => openSlideshow(photos, 0, { placeOf: tripPlace, onDelete: (x) => deletePhoto(x).then(() => toast('사진을 지웠어요'), () => toast('지우지 못했어요')) })} aria-label="표지 사진 크게 보기">
            <span className="tape" aria-hidden="true" />
            <PhotoImg id={photos[0].id} size="l" />
            {coverNote && <span className={'pola-line hand ' + (toneOf(coverNote.by.name) === 1 ? 'blue' : 'pink')}>“{coverNote.text.split('\n')[0].slice(0, 36)}” — {coverNote.by.name}</span>}
            {photos.length > 1 && <span className="pola-count">1 / {photos.length}</span>}
          </button>
        )}

        {/* 계획 이어가기: 예정 여행이고 다섯 걸음을 다 끝내지 않았으면 맨 위에 */}
        {trip.status === 'planned' && tab === 'info' && (trip.planDone?.length ?? 0) < 5 && (() => {
          const order = PLAN_STEPS;
          const next = nextPlanStep(trip.planDone) ?? 'when';
          const label = PLAN_STEP_LABEL;
          return (
            <Link to={`/trips/${trip.id}/plan-next?step=${next}`} className="card plan-continue" data-testid="plan-continue">
              <b className="jua" style={{ fontSize: 18 }}>이어서 계획하기</b>
              <span className="small">{trip.planDone?.length ?? 0}/5 · 다음은 '{label[next]}'</span>
              <span className="flow-steps">{order.map((s) => <i key={s} className={(trip.planDone ?? []).includes(s) ? 'done' : s === next ? 'on' : ''} />)}</span>
            </Link>
          );
        })()}

        {/* 우리 사진이 아직 없으면 그 곳의 대표 사진이라도 (누르면 사진 탭으로 — 우리 사진을 올리면 바뀜) */}
        {tab === 'info' && photos.length === 0 && coverScene && (
          <div className="trip-scene" data-testid="trip-scene">
            <ScenicPhoto photo={coverScene} className="sheet-photo" label="bottom" onTap={() => setTab('photos')} />
            <span className="tiny muted">{placeLabel(trip.places[0])} 대표 사진 · 우리 사진을 올리면 표지가 바뀌어요</span>
          </div>
        )}

        <div className="seg tabs" role="tablist" aria-label="여행 보기" data-testid="trip-tabs">
          {tabs.map((k) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label[k]}</button>
          ))}
        </div>

        {tab === 'plan' && (trip.status === 'done' ? <VisitedTab trip={trip} recs={tripRecs} /> : <PlanTab trip={trip} recs={recs ?? []} />)}
        {tab === 'prep' && trip.status === 'planned' && <PrepTab trip={trip} trips={trips} />}
        {tab === 'notes' && <NotesTab trip={trip} />}

        {tab === 'info' && <>
        <MapView mode={tripMapMode(trip.places)} stats={stats} focus={trip.places} height={photos.length ? 170 : 220} controls={false} interactive={false} />

        {trip.status === 'planned' ? <PackingSummary trip={trip} onOpen={() => setTab('prep')} /> : <PlacesSummary trip={trip} recs={tripRecs} onOpen={() => setTab('plan')} />}
        {trip.status === 'planned' && <TripPlanSummary trip={trip} />}
        {trip.status === 'planned' && <TripBrief trip={trip} onOpenPlan={() => setTab('plan')} />}
        {trip.status === 'done' && (
          <Link to={`/trips/${trip.id}/book`} className="book-cta" data-testid="trip-storybook">
            <span className="book-cta-spine" aria-hidden="true" />
            <span className="book-cta-copy">
              <b>여행책으로 보기 · 저장</b>
              <span>간 곳·이야기·사진을 하루씩 한 권으로. 파일이나 PDF로 간직해요.</span>
            </span>
            <Icon name="chev" size={18} />
          </Link>
        )}
        {trip.status === 'done' && <TripHopesLookback trip={trip} />}
        {trip.status === 'done' && <LeftoverCard trip={trip} />}

        <div className="card white" style={{ padding: '4px 16px' }}>
          <div className="kv"><span className="k">어디</span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              {trip.places.map((p, i) => {
                return (
                  <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <b style={{ flex: 1 }}>{placeLong(p)}</b>
                  </span>
                );
              })}
            </span>
          </div>
          <div className="kv"><span className="k">누구와</span><span>{trip.companions.length ? trip.companions.join(', ') : <span className="muted">적지 않음</span>}</span></div>
          {trip.memo && <div className="kv"><span className="k">메모</span><span style={{ whiteSpace: 'pre-wrap' }}>{trip.memo}</span></div>}
          {trip.tags.length > 0 && <div className="kv"><span className="k">태그</span><span className="chips">{trip.tags.map((t) => <span key={t} className="tag">{t}</span>)}</span></div>}
          <div className="kv"><span className="k">남긴 사람</span><span className="muted small">{trip.createdBy?.name ?? '-'}</span></div>
        </div>

        {/* 예정 여행은 '글' 탭이 없는 대신 개요 아래에서 바로 쓴다 */}
        {trip.status === 'planned' && (
          <section data-testid="trip-notes">
            <h2 className="h2" style={{ fontSize: 17, marginBottom: 6 }}>메모·글{notes?.length ? ` · ${notes.length}` : ''}</h2>
            <NotesTab trip={trip} />
          </section>
        )}
        </>}

        {tab === 'photos' && <section data-testid="trip-photos">
          <div className="row-between" style={{ marginBottom: 6 }}>
            <h2 className="h2" style={{ fontSize: 17 }}>사진{photos.length ? ` · ${photos.length}` : ''}</h2>
            {photos.length > 1 && (
              <button className="link-btn" onClick={() => openSlideshow(photos, 0, { autoplay: true, placeOf: tripPlace })} data-testid="slideshow">▶ 슬라이드쇼</button>
            )}
          </div>
          {tripPhotos && tripPhotos.length === 0 && (
            <div className="art-row" style={{ padding: '2px 4px 14px' }} data-testid="photos-empty">
              <img src="/art/bora-camera.webp" alt="" aria-hidden="true" width={360} height={623} loading="lazy" decoding="async" />
              <span className="small">
                <b style={{ display: 'block', fontSize: 15, marginBottom: 2 }}>그날의 사진을 올려 주세요</b>
                <span className="muted">슬라이드쇼와 추억 화면에 나오고, 사진에 담긴 날짜·위치로 여행 정보도 채워 드려요.</span>
              </span>
            </div>
          )}
          <PhotoGrid photos={photos} tripId={trip.id} placeOf={tripPlace} />
          <PhotoSpaceNote count={photos.length} />
          {(sugWhen || sugPlaces.length > 0) && (
            <div className="card coral-soft" style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="photo-suggest">
              {sugWhen && (
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span className="small" style={{ flex: 1 }}>사진으로 보면 <b>{formatWhen({ ...sugWhen, est: false })}</b>{josa.pick(formatWhen({ ...sugWhen, est: false }), '이에요/예요')}. 날짜를 채울까요?</span>
                  <button className="btn sm" onClick={() => patchTrip(trip.id, { when: sugWhen }).then(() => toast('날짜를 채웠어요 (추정)'), () => toast('저장하지 못했어요'))}>채우기</button>
                </div>
              )}
              {sugPlaces.map((p) => (
                <div key={placeLong(p)} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span className="small" style={{ flex: 1 }}>사진 위치에 <b>{placeLong(p)}</b>도 있어요.</span>
                  <button className="btn sm soft" onClick={() => patchTrip(trip.id, { places: [...trip.places, p] }).then(() => toast('장소에 넣었어요'), () => toast('저장하지 못했어요'))}>넣기</button>
                </div>
              ))}
            </div>
          )}
        </section>}

        {tab === 'info' && <>
        <ShareLinkCard trip={trip} photos={photos} recs={tripRecs ?? []} />

        {!confirm ? (
          <button className="link-btn" style={{ alignSelf: 'center', color: 'var(--ink4)', textDecoration: 'underline', textUnderlineOffset: 3, fontWeight: 500, fontSize: 12 }} onClick={() => setConfirm(true)}>이 여행 지우기</button>
        ) : (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <b>정말 지울까요? {photos.length ? `사진 ${photos.length}장과 일정·글도 함께 지워져요. ` : '일정·글도 함께 지워져요. '}되돌릴 수 없어요.</b>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn ghost" style={{ flex: 1 }} onClick={() => setConfirm(false)}>그대로 두기</button>
              <button className="btn" style={{ flex: 1, background: 'var(--danger)' }} disabled={!!deleting} onClick={removeAll} data-testid="trip-delete">{deleting ?? '지우기'}</button>
            </div>
          </div>
        )}
        </>}
      </div>
    </>
  );
}

/** 사진 탭 아래 작은 안내: 무료 저장 공간과 권장 장수 (앱이 어떤 앱인지 솔직하게) */
function PhotoSpaceNote({ count }: { count: number }) {
  const [left, setLeft] = useState<number | null>(null);
  const { trips, places, wishes } = useStore();
  const records = (trips?.length ?? 0) + (places?.length ?? 0) + (wishes?.length ?? 0);
  useEffect(() => {
    let on = true;
    // 관리자 화면과 같은 계산(기록 문서 수까지 포함)이라 두 화면 숫자가 같다
    photoUsage().then((u) => on && setLeft(photosLeft(u, records)), () => on && setLeft(null));
    return () => { on = false; };
  }, [count, records]);
  return (
    <div className="tiny muted" style={{ marginTop: 8, lineHeight: 1.5 }} data-testid="photo-space">
      좋았던 사진만 골라 올려요(여행마다 30장쯤이면 넉넉해요).
      {left !== null && <> 앞으로 <b>약 {(Math.round(left / 100) * 100).toLocaleString()}장</b> 더 올릴 수 있어요.</>}
      {count > 60 && <> 이 여행은 사진이 많아요 — 공유 링크에는 앞 60장만 보여요.</>}
    </div>
  );
}

/** 개요 탭의 준비 요약 한 줄 (자세한 건 '준비' 탭) */
function PackingSummary({ trip, onOpen }: { trip: Trip; onOpen: () => void }) {
  const list = trip.packing ?? [];
  const done = list.filter((x) => x.done).length;
  return (
    <button className="card white" style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', font: 'inherit', color: 'inherit' }} onClick={onOpen} data-testid="packing-summary">
      <span className="ico"><Icon name="check" size={17} /></span>
      <span style={{ flex: 1 }}><b>준비</b><div className="tiny muted">{list.length ? `준비물 ${done}/${list.length} 챙김 · 가는 길 · 항공권 · 현지어` : '준비물 목록 만들기 · 가는 길 · 항공권 · 현지어'}</div></span>
      <Icon name="chev" size={16} />
    </button>
  );
}

/** 다녀온 여행 개요의 들른 곳 요약 한 줄 (목록은 '들른 곳' 탭에만) */
function PlacesSummary({ trip, recs, onOpen }: { trip: Trip; recs: PlaceRec[] | null; onOpen: () => void }) {
  const names = (recs ?? []).map((r) => r.name);
  return (
    <div className="card white" style={{ display: 'flex', alignItems: 'center', gap: 10 }} data-testid="trip-places">
      <button style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, border: 'none', background: 'none', padding: 0, textAlign: 'left', font: 'inherit', color: 'inherit' }} onClick={onOpen} data-testid="places-summary">
        <span className="ico"><Icon name="pin" size={17} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>맛집·명소</b>
          <div className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {names.length ? `맛집·명소 ${names.length}곳 · ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` 외 ${names.length - 3}` : ''}` : '맛집·카페·명소를 둘의 한 줄 평과 함께'}
          </div>
        </span>
      </button>
      <Link to={`/places/new?trip=${trip.id}`} className="small" style={{ fontWeight: 500, flex: 'none' }}>+ 맛집·카페 남기기</Link>
    </div>
  );
}

/**
 * 다녀온 여행의 '들른 곳' 탭: 위는 이 여행의 우리 장소(평가·한 줄 평), 아래는 일정에 적어 두었던 곳.
 * '또 갈래요'는 우리 장소의 평가로 남긴다 (일정 줄의 하트는 없앴다).
 */
function VisitedTab({ trip, recs }: { trip: Trip; recs: PlaceRec[] | null }) {
  const plans = usePlan(trip.id);
  const days = tripDays(trip.when);
  const recIds = new Set((recs ?? []).map((r) => r.id));
  // 우리 장소에서 넣었던 줄은 위에 이미 보이니 뺀다
  const rest = (plans ?? []).filter((p) => !(p.recId && recIds.has(p.recId)));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }} data-testid="trip-visited">
      <section>
        <div className="row-between" style={{ marginBottom: 2 }}>
          <h2 className="h2" style={{ fontSize: 17 }}>맛집·명소{recs?.length ? ` · ${recs.length}` : ''}</h2>
          <span style={{ display: 'flex', gap: 12 }}>
            {/* 이 여행에서 남긴 곳은 그 지역 '내 지도'에도 그대로 들어가 있다 (같은 기록) */}
            {!!recs?.length && trip.places[0] && <Link to={`/maps?m=${encodeURIComponent(`${placeParam(trip.places[0])}|all`)}`} className="small" style={{ fontWeight: 500 }} data-testid="trip-mymap">{placeLabel(trip.places[0])} 내 지도</Link>}
            <Link to={`/places/new?trip=${trip.id}`} className="small" style={{ fontWeight: 500 }}>+ 맛집·카페 남기기</Link>
          </span>
        </div>
        {recs && recs.length === 0 ? (
          <div className="small muted">기억에 남은 맛집·카페·명소를 {soloText('둘의 ', '')}한 줄 평과 함께 남겨 보세요. 또 가고 싶은 곳은 평가로 남겨요.</div>
        ) : (
          <div className="list">{(recs ?? []).map((r) => <PlaceRecRow key={r.id} rec={r} />)}</div>
        )}
      </section>
      {rest.length > 0 && (
        <section data-testid="trip-planned-places">
          <h2 className="h2" style={{ fontSize: 17, marginBottom: 2 }}>계획에 있던 곳</h2>
          <span className="tiny muted">다녀온 곳은 '다녀왔어요'를 누르면 한 줄 평과 함께 위로 올라가요</span>
          <div className="list">
            {rest.map((it) => (
              <div key={it.id} className="plan-row" data-testid="planned-place">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {it.time && <span className="tag violet">{it.time}</span>}
                  <span style={{ fontWeight: 600 }}>{it.name}</span>
                  {it.day && days.includes(it.day) && <span className="tiny muted">{dayLabel(it.day, days)}</span>}
                  {it.info && <span className="tiny muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.info}</span>}
                </div>
                {/* 계획에 담았던 곳 → 다녀온 곳(우리 장소)으로: 이름·종류·자리를 채워서 한 줄 평만 쓰면 되게 */}
                {!isWayLine(it.name) && (
                  <Link className="btn sm soft" style={{ flex: 'none' }} to={visitUrl(trip.id, it)} data-testid="planned-visit">다녀왔어요</Link>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
