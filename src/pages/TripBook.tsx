import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import bookCss from '../book.css?inline';
import { patchTrip, usePlaces, useTrips } from '../lib/data';
import { useNotes, usePlan } from '../lib/tripExtras';
import { useTripPhotos } from '../lib/photos';
import { photoUrl } from '../lib/photoData';
import { photoForPlace } from '../lib/media';
import { buildGuideBook, buildStoryBook, bookFileName, type Book, type CoverPhoto } from '../lib/book';
import { CONSULAR_CALL, prepFor } from '../lib/prep';
import { guideFor } from '../lib/guides';
import { phraseLangFor, usePhrases } from '../lib/phrases';
import { cityFor, useWorld } from '../lib/world';
import { COUNTRY_BY_ID, placeLong } from '../lib/geo';

import { tripDays } from '../lib/dates';
import { Spinner } from '../components/ui';
import { BookImgContext, Pages } from '../components/BookPages';


/**
 * 가이드북 (12-21 사용자: '가이드북으로 저장하기'). 쪽 구성은 lib/book.ts (순수 함수, 시험).
 * 화면에서는 종이처럼 넘겨 보고, 저장은 둘: PDF(인쇄 창) · 파일(.html 한 장, 그림·글꼴 없이 인터넷 없이 열림).
 * 앱 화면(#root)과 겹치지 않게 body에 바로 그리고, 인쇄할 때는 책만 나온다.
 */
export default function TripBook() {
  const { id } = useParams();
  const { trips } = useTrips();
  const plan = usePlan(id);
  const world = useWorld();
  const phrases = usePhrases();
  const trip = trips?.find((t) => t.id === id);
  const notes = useNotes(id);
  const photos = useTripPhotos(id);
  const { places: allRecs } = usePlaces();
  const [mode, setMode] = useState<'story' | 'guide' | null>(null);
  const story = (mode ?? (trip?.status === 'done' ? 'story' : 'guide')) === 'story';
  const bookRef = useRef<HTMLElement>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    document.body.classList.add('book-open');
    return () => document.body.classList.remove('book-open');
  }, []);

  const book: Book | null = useMemo(() => {
    if (!trip || !plan || !world) return null;
    if (story && (!notes || !photos || !allRecs)) return null;
    const cp = trip.places.find((p) => p.t === 'country');
    const city = trip.places.map((p) => (p.t === 'country' ? cityFor(world, p) : null)).find(Boolean) ?? null;
    const code = city ? phraseLangFor(city.lang) : null;
    const ph = trip.places[0] ? photoForPlace(trip.places[0]) : null;
    const input = {
      trip, plan,
      country: cp && cp.t === 'country' ? prepFor(cp.id) : null,
      countryName: cp && cp.t === 'country' ? COUNTRY_BY_ID.get(cp.id)?.name ?? '' : trip.places[0] ? placeLong(trip.places[0]) : '',
      guide: guideFor(trip.places[0]),
      city,
      phrases: code && code !== 'en' ? phrases?.langs[code]?.items ?? null : null,
      consular: CONSULAR_CALL,
      coverPlace: ph ? { src: ph.src.l, credit: `사진 ${ph.credit.artist} · ${ph.credit.license}` } : null,
    };
    if (!story) return buildGuideBook(input);
    return buildStoryBook({
      ...input,
      notes: (notes ?? []).map((n) => ({ text: n.text, by: n.by.name, day: n.day ?? null, ...(n.openAt ? { openAt: n.openAt } : {}) })),
      photos: (photos ?? []).map((p) => ({ id: p.id, taken: p.taken, w: p.w, h: p.h, takenGuess: p.takenGuess })),
      recs: (allRecs ?? []).filter((r) => r.tripId === trip.id && r.status !== 'want')
        .map((r) => ({ name: r.name, kind: r.kind, verdict: r.verdict, reviews: r.reviews ?? {}, ...(r.lat != null && r.lng != null ? { lat: r.lat, lng: r.lng } : {}) })),
      today: new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10),
    });
  }, [trip, plan, world, phrases, story, notes, photos, allRecs]);

  const markSaved = () => {
    if (trip && !(trip.prepDone ?? []).includes('book')) void patchTrip(trip.id, { prepDone: [...(trip.prepDone ?? []), 'book'] }).catch(() => undefined);
  };
  const savePdf = () => {
    markSaved();
    // 사진이 다 들어온 뒤에 인쇄 창을 연다
    void Promise.all([...(bookRef.current?.querySelectorAll('img') ?? [])].map((im) => (im.complete ? null : im.decode().catch(() => null)))).then(() => window.print());
  };
  const saveFile = async () => {
    if (!book || !trip || !bookRef.current) return;
    setMsg('사진을 담는 중이에요…');
    const body = await inlineImages(bookRef.current);
    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(book.title)} ${story ? '여행책' : '가이드북'}</title><style>${bookCss}</style></head><body class="book-file">${body}</body></html>`;
    const name = bookFileName(book.title, tripDays(trip.when)[0] ?? null, story ? '여행책' : '가이드북');
    const file = new File([html], name, { type: 'text/html' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${book.title} ${story ? '여행책' : '가이드북'}` });
        setMsg('파일을 보냈어요. 파일 앱이나 카톡 나와의 채팅에 두면 인터넷 없이 열려요');
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement('a');
        a.href = url; a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        setMsg('파일로 저장했어요. 내려받은 파일을 누르면 인터넷 없이 열려요');
      }
      markSaved();
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setMsg('저장하지 못했어요. 다시 해 주세요');
    }
  };

  const body = !trips || (trip && !book) ? <div className="book-wait"><Spinner /></div>
    : !trip || !book ? (
      <div className="book-wait"><b>이 여행을 찾을 수 없어요</b><Link to="/trips">여행 목록으로</Link></div>
    ) : (
      <>
        <div className="book-tools" data-testid="book-tools">
          {trip.status === 'done'
            ? <Link to={`/trips/${trip.id}`} className="book-back" aria-label="여행으로 돌아가기">‹ 여행</Link>
            : <Link to={`/trips/${trip.id}?tab=prep`} className="book-back" aria-label="준비로 돌아가기">‹ 준비</Link>}
          <div className="book-tools-row">
            <button type="button" className="book-btn" onClick={() => void saveFile()} data-testid="book-save-file">파일로 저장</button>
            <button type="button" className="book-btn line" onClick={savePdf} data-testid="book-save-pdf">PDF로 저장</button>
          </div>
          {trip.status === 'done' && (
            <div className="book-mode" role="tablist" aria-label="책 종류">
              <button type="button" role="tab" aria-selected={story} className={story ? 'on' : ''} onClick={() => setMode('story')}>여행책</button>
              <button type="button" role="tab" aria-selected={!story} className={!story ? 'on' : ''} onClick={() => setMode('guide')}>떠나기 전 가이드북</button>
            </div>
          )}
          <p className="book-tools-note">{msg || '파일은 인터넷 없이 열려요. PDF는 인쇄 창에서 ‘PDF로 저장’을 골라요.'}</p>
        </div>
        <BookImgContext.Provider value={BookImg}><Pages book={book} innerRef={bookRef} /></BookImgContext.Provider>
      </>
    );
  return createPortal(
    <div className="book-root" data-testid="trip-book">
      <style>{bookCss}</style>
      {body}
    </div>,
    document.body,
  );
}

/** 저장할 파일에 사진을 그대로 담는다 (blob·주소 → data URL) — 파일 하나로 인터넷 없이 열리게 */
async function inlineImages(root: HTMLElement): Promise<string> {
  const clone = root.cloneNode(true) as HTMLElement;
  const imgs = [...clone.querySelectorAll('img')];
  await Promise.all(imgs.map(async (im) => {
    const src = im.getAttribute('src') ?? '';
    if (!src || src.startsWith('data:')) return;
    try {
      const blob = await (await fetch(src)).blob();
      im.setAttribute('src', await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(blob); }));
      im.removeAttribute('loading');
    } catch { im.remove(); }
  }));
  return clone.outerHTML;
}

function esc(s: string) { return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!)); }

/** 책 속 사진: 여행 사진(Firestore)은 바로 받아 온다 (인쇄·저장 때 다 들어와 있게, 화면 가까이 올 때를 기다리지 않음) */
function BookImg({ photo, size = 'l' }: { photo: CoverPhoto; size?: 't' | 'l' }) {
  const [src, setSrc] = useState<string | null>(photo.kind === 'place' ? photo.src : null);
  const tripId = photo.kind === 'trip' ? photo.id : null;
  useEffect(() => {
    if (!tripId) return;
    let alive = true;
    photoUrl(tripId, size).then((u) => alive && setSrc(u), () => undefined);
    return () => { alive = false; };
  }, [tripId, size]);
  return src ? <img src={src} alt="" /> : <span className="gb-img-wait" aria-hidden="true" />;
}
