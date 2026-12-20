import { useState } from 'react';
import { Icon, useToast } from './ui';
import { patchTrip } from '../lib/data';
import { BOOKING_HINT, BOOKING_LABEL, bookingLine, sortBookings } from '../lib/booking';
import { tripDays } from '../lib/tripExtras';
import HotelPicker from './HotelPicker';
import BookingPdf from './BookingPdf';
import { baggageLink } from '../lib/bookingText';
import type { Booking, BookingKind, Trip } from '../lib/types';

const KINDS: BookingKind[] = ['flight', 'stay', 'train', 'bus', 'car', 'ticket', 'etc'];
const ICON: Record<BookingKind, string> = { flight: '✈️', stay: '🏨', train: '🚄', bus: '🚌', car: '🚗', ticket: '🎟️', etc: '📌' };
const blank = (kind: BookingKind = 'flight', date: string | null = null): Booking => ({ id: '', kind, title: '', date, time: null, code: '', memo: '', end: null, endTime: null, addr: '' });
const MOVING = new Set<BookingKind>(['flight', 'train', 'bus']);

/**
 * 준비 탭 '예약': 비행기 편명·숙소 체크인·기차·표의 날짜·시각·예약번호를 한곳에 (메일함을 뒤지지 않게).
 * 홈 여행 카드에는 다음 예약 한 줄, 가이드북에는 첫 쪽에 실린다. 여행 문서의 bookings 목록(30개까지)에 둔다.
 */
export default function BookingsCard({ trip }: { trip: Trip }) {
  const toast = useToast();
  const list = sortBookings(trip.bookings ?? []);
  const days = tripDays(trip.when);
  const [edit, setEdit] = useState<Booking | null>(null);
  const [saving, setSaving] = useState(false);
  const [show, setShow] = useState<Booking | null>(null);
  const save = async (next: Booking[], msg: string) => {
    setSaving(true);
    // 숙소를 아직 안 정했으면 첫 숙소 예약을 동선 출발점(trip.stay)으로 — 자리는 계획하기 '어디서 자요?'에서 찾는다
    const firstStay = sortBookings(next).find((b) => b.kind === 'stay');
    const pos = firstStay?.lat != null && firstStay?.lng != null ? { lat: firstStay.lat, lng: firstStay.lng } : {};
    // 숙소를 아직 안 정했거나, 같은 이름인데 자리가 없으면 자리까지
    const need = firstStay && (!trip.stay || (trip.stay.name === firstStay.title && trip.stay.lat == null && 'lat' in pos));
    const stay = need ? { stay: { name: firstStay!.title.slice(0, 80), ...pos } } : {};
    try { await patchTrip(trip.id, { bookings: next, ...stay }); toast(msg); setEdit(null); } catch { toast('저장하지 못했어요. 다시 해 주세요'); }
    setSaving(false);
  };
  const submit = () => {
    if (!edit || !edit.title.trim()) return;
    // 도착 시각만 적고 도착 날짜를 비우면 떠난 날과 같은 날로
    const end = edit.end ?? (MOVING.has(edit.kind) && edit.endTime ? edit.date : null);
    const b: Booking = { ...edit, title: edit.title.trim().slice(0, 80), code: edit.code.trim().slice(0, 40), memo: edit.memo.trim().slice(0, 200), addr: (edit.addr ?? '').trim().slice(0, 200), end: end && edit.date && end >= edit.date ? end : null, endTime: edit.endTime || null };
    if (b.id) void save((trip.bookings ?? []).map((x) => (x.id === b.id ? b : x)), '예약을 고쳤어요');
    else void save([...(trip.bookings ?? []), { ...b, id: Math.random().toString(36).slice(2, 10) }], '예약을 넣었어요');
  };
  const newId = () => Math.random().toString(36).slice(2, 10);
  const addMany = (got: Booking[]) => {
    const room = Math.max(0, 30 - (trip.bookings ?? []).length);
    const add = got.slice(0, room).map((b) => ({ ...b, id: newId() }));
    return save([...(trip.bookings ?? []), ...add], `예약 ${add.length}개를 넣었어요`);
  };
  const remove = (b: Booking) => { if (window.confirm(`'${b.title}' 예약을 지울까요?`)) void save((trip.bookings ?? []).filter((x) => x.id !== b.id), '예약을 지웠어요'); };
  const copy = (code: string) => { void navigator.clipboard?.writeText(code).then(() => toast('예약번호를 복사했어요'), () => undefined); };

  return (
    <section className="card white prep-card" id="prep-bookings" data-testid="bookings">
      <div className="row-between" style={{ alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div className="hub-label" style={{ margin: 0 }}>예약</div>
        {!edit && (
          <span style={{ display: 'contents' }}>
            <BookingPdf refDay={days[0] ?? new Date().toISOString().slice(0, 10)} days={days} existing={trip.bookings ?? []} room={Math.max(0, 30 - (trip.bookings ?? []).length)} onAdd={addMany} onEdit={(b) => setEdit(b)} />
            <button type="button" className="link-btn" onClick={() => setEdit(blank(trip.places.some((p) => p.t === 'country') ? 'flight' : 'stay', days[0] ?? null))} data-testid="booking-add">+ 넣기</button>
          </span>
        )}
      </div>
      {!list.length && !edit && <span className="small muted">비행기 편명, 숙소 체크인, 기차표 예약번호를 적어 두면 여행 날 홈에서 바로 보여요. 전자항공권·숙소 예약증 PDF가 있으면 'PDF에서 읽기'로 채울 수 있어요.</span>}
      {list.map((b) => { const bag = b.kind === 'flight' ? baggageLink(b.title) : null; return (
        <div key={b.id} className="booking-row" data-testid="booking">
          <span className="booking-ico" aria-hidden="true">{ICON[b.kind]}</span>
          <button type="button" className="booking-main" onClick={() => setEdit(b)} aria-label={`${b.title} 고치기`}>
            <b>{b.title}</b>
            <span className="tiny muted">{bookingLine({ ...b, title: '', code: '' }).trim() || BOOKING_LABEL[b.kind]}{b.memo ? ` · ${b.memo}` : ''}</span>
          </button>
          {b.addr && <button type="button" className="chip booking-code" onClick={() => setShow(b)} aria-label={`${b.title} 주소 크게 보기`} data-testid="booking-addr">주소</button>}
          {bag && <a className="chip booking-code" href={bag.url} target="_blank" rel="noreferrer" aria-label={`${bag.name} 수하물 규정${bag.official ? '' : ' 찾기'}`} data-testid="booking-bag">수하물</a>}
          {b.code && <button type="button" className="chip booking-code" onClick={() => copy(b.code)} aria-label={`예약번호 ${b.code} 복사`}>{b.code}</button>}
        </div>
      ); })}
      {edit && (
        <div className="booking-form" data-testid="booking-form">
          <div className="chips">{KINDS.map((k) => <button key={k} type="button" className={'chip' + (edit.kind === k ? ' on' : '')} aria-pressed={edit.kind === k} onClick={() => setEdit({ ...edit, kind: k })}>{BOOKING_LABEL[k]}</button>)}</div>
          <input className="input" aria-label="예약 이름" placeholder={BOOKING_HINT[edit.kind]} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} maxLength={80} />
          {edit.kind === 'stay' && trip.places[0] && (
            <HotelPicker key={edit.title} place={trip.places[0]} query={edit.title}
              onPick={(h) => { setEdit({ ...edit, title: edit.title.trim() || h.name, addr: h.addr, lat: h.lat, lng: h.lng }); toast('자리와 주소를 넣었어요'); }} />
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" type="date" aria-label={edit.kind === 'stay' ? '체크인 날짜' : '날짜'} value={edit.date ?? ''} onChange={(e) => setEdit({ ...edit, date: e.target.value || null })} style={{ flex: 1.3 }} />
            <input className="input" type="time" aria-label={edit.kind === 'stay' ? '체크인 시각' : '시각'} value={edit.time ?? ''} onChange={(e) => setEdit({ ...edit, time: e.target.value || null })} style={{ flex: 1 }} />
          </div>
          {(MOVING.has(edit.kind) || edit.kind === 'stay' || edit.kind === 'car') && (
            <div className="booking-end">
              <span className="small muted">{MOVING.has(edit.kind) ? '도착' : edit.kind === 'stay' ? '나오는 날' : '돌려주는 날'}</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <input className="input" type="date" aria-label={MOVING.has(edit.kind) ? '도착 날짜' : edit.kind === 'stay' ? '체크아웃 날짜' : '돌려주는 날짜'} value={edit.end ?? ''} min={edit.date ?? undefined} onChange={(e) => setEdit({ ...edit, end: e.target.value || null })} style={{ flex: 1.3 }} />
                {edit.kind !== 'car' && <input className="input" type="time" aria-label={MOVING.has(edit.kind) ? '도착 시각' : '체크아웃 시각'} value={edit.endTime ?? ''} onChange={(e) => setEdit({ ...edit, endTime: e.target.value || null })} style={{ flex: 1 }} data-testid="booking-end-time" />}
              </div>
              {MOVING.has(edit.kind) && <span className="tiny muted">도착 시각을 적으면 첫날 일정이 그 뒤부터 잡혀요 (현지 시각)</span>}
            </div>
          )}
          {edit.kind !== 'flight' && <textarea className="input" rows={2} aria-label="주소" placeholder="주소 — 현지 글자 그대로 붙여 넣으면 택시에서 크게 보여 줄 수 있어요 (선택)" value={edit.addr ?? ''} onChange={(e) => setEdit({ ...edit, addr: e.target.value })} maxLength={200} data-testid="booking-addr-input" />}
          <input className="input" aria-label="예약번호" placeholder="예약번호 (선택)" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value })} maxLength={40} />
          <input className="input" aria-label="예약 메모" placeholder="메모 (터미널·좌석·조식 등, 선택)" value={edit.memo} onChange={(e) => setEdit({ ...edit, memo: e.target.value })} maxLength={200} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="button" className="btn sm" disabled={saving || !edit.title.trim()} onClick={submit} data-testid="booking-save">{saving ? '저장하는 중…' : edit.id ? '고치기' : '넣기'}</button>
            <button type="button" className="link-btn" onClick={() => setEdit(null)}>그만두기</button>
            {edit.id && <button type="button" className="link-btn" style={{ marginLeft: 'auto', color: 'var(--danger)' }} onClick={() => remove(edit)}><Icon name="trash" size={14} />지우기</button>}
          </div>
        </div>
      )}
      {show?.addr && (
        <div className="arrive-scrim addr-show" role="dialog" aria-modal="true" aria-label={`${show.title} 주소`} onClick={() => setShow(null)} data-testid="addr-show">
          <div className="addr-card" onClick={(e) => e.stopPropagation()}>
            <span className="small muted">{show.title}</span>
            <p className="addr-big" lang="">{show.addr}</p>
            <span className="tiny muted">기사님께 이 화면을 보여 주세요</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <a className="btn sm ghost" style={{ flex: 1 }} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(show.addr)}`} target="_blank" rel="noreferrer">지도에서 보기</a>
              <button type="button" className="btn sm" style={{ flex: 1 }} onClick={() => setShow(null)}>닫기</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
