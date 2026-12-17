import { useRef, useState } from 'react';
import { useToast } from './ui';
import { bookingLine } from '../lib/booking';
import { readBookingText, type ReadKind } from '../lib/bookingText';
import type { Booking } from '../lib/types';

/**
 * 예약 'PDF에서 읽기': 전자항공권·숙소 예약증 PDF를 폰 안에서 읽어 칸을 채운다.
 * 파일은 올리지도 저장하지도 않는다. 읽은 값은 보여 주고, 사람이 고른 것만 넣는다.
 * 비행기는 고른 편을 한 번에 넣고, 숙소는 넣기 칸에 채워 자리 찾기(HotelPicker)까지 거치게 한다.
 */
export default function BookingPdf({ refDay, days, existing, room, onAdd, onEdit }: {
  refDay: string;
  /** 여행 날들 — PDF 날짜가 여행과 다르면 알려 준다 (다른 여행의 표를 고른 경우) */
  days: string[];
  existing: Booking[];
  room: number;
  onAdd: (list: Booking[]) => Promise<void>;
  onEdit: (b: Booking) => void;
}) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<{ kind: ReadKind; items: Booking[] } | null>(null);
  const [pick, setPick] = useState<Set<number>>(new Set());

  const off = (b: Booking) => days.length > 0 && !!b.date && (b.date < days[0] || b.date > days[days.length - 1]);
  const have = (b: Booking) => existing.some((x) => x.kind === b.kind && x.date === b.date && x.title.split(' ')[0] === b.title.split(' ')[0]);

  const read = async (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    setBusy(true);
    setFound(null);
    try {
      const { pdfToText } = await import('../lib/pdfText');
      const r = readBookingText(await pdfToText(file), refDay);
      if (r.kind === 'stay') { onEdit(r.items[0]); toast('예약증에서 읽었어요. 확인하고 넣어 주세요'); }
      else {
        setFound(r);
        setPick(new Set(r.items.map((b, i) => (have(b) ? -1 : i)).filter((i) => i >= 0).slice(0, room)));
      }
    } catch (e) {
      toast((e as Error).message === 'too-big' ? '10MB보다 큰 PDF는 읽지 못해요' : 'PDF를 읽지 못했어요. 직접 넣어 주세요');
    }
    setBusy(false);
  };

  const add = async () => {
    if (!found) return;
    const list = found.items.filter((_, i) => pick.has(i));
    if (!list.length) return;
    setBusy(true);
    await onAdd(list);
    setBusy(false);
    setFound(null);
  };

  return (
    <>
      <button type="button" className="link-btn" style={{ marginLeft: 'auto' }} disabled={busy} onClick={() => input.current?.click()} data-testid="booking-pdf">{busy ? '읽는 중…' : 'PDF에서 읽기'}</button>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => void read(e.target.files?.[0])} data-testid="booking-pdf-input" />
      {found && (
        <div className="booking-pdf" data-testid="booking-pdf-result" style={{ flexBasis: '100%', order: 10 }}>
          {found.kind === 'empty' && <p className="small">글자가 없는 PDF예요 (사진으로 만든 PDF). 직접 넣어 주세요.</p>}
          {found.kind === 'none' && <p className="small">예약 내용을 찾지 못했어요. 직접 넣어 주세요.</p>}
          {found.kind === 'flight' && (
            <>
              <p className="small">이 PDF에서 {found.items.length}편을 찾았어요. 넣을 것만 고르세요.</p>
              {found.items.map((b, i) => (
                <label key={i} className="booking-pdf-row">
                  <input type="checkbox" checked={pick.has(i)} disabled={have(b)} onChange={(e) => { const n = new Set(pick); if (e.target.checked) n.add(i); else n.delete(i); setPick(n); }} />
                  <span>
                    <b>{b.title}</b>
                    <span className="tiny muted">{have(b) ? '이미 있어요' : bookingLine({ ...b, title: '' }).trim()}</span>
                    {off(b) && <span className="tiny" style={{ color: 'var(--danger)' }} data-testid="booking-pdf-off">여행 날짜와 달라요</span>}
                  </span>
                  <button type="button" className="link-btn" onClick={() => { onEdit(b); setFound(null); }}>고쳐서 넣기</button>
                </label>
              ))}
            </>
          )}
          <span className="tiny muted">파일은 저장하지 않아요. 이름·항공권 번호는 읽지 않아요.</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {found.kind === 'flight' && <button type="button" className="btn sm" disabled={busy || !pick.size} onClick={() => void add()} data-testid="booking-pdf-add">{pick.size ? `${pick.size}개 넣기` : '넣기'}</button>}
            {found.kind !== 'flight' && <button type="button" className="btn sm" onClick={() => { onEdit({ id: '', kind: 'flight', title: '', date: refDay, time: null, code: '', memo: '', end: null, endTime: null, addr: '' }); setFound(null); }}>직접 넣기</button>}
            <button type="button" className="link-btn" onClick={() => setFound(null)}>그만두기</button>
          </div>
        </div>
      )}
    </>
  );
}
