import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import bookCss from '../book.css?inline';
import { patchTrip, usePlaces, useTrips } from '../lib/data';
import { useNotes, usePlan } from '../lib/tripExtras';
import { useTripPhotos } from '../lib/photos';
import { photoUrl } from '../lib/photoData';
import { photoForPlace } from '../lib/media';
import { buildGuideBook, buildStoryBook, bookFileName, DAY_COLORS, type Book, type BookLine, type BookPage, type CoverPhoto } from '../lib/book';
import { CONSULAR_CALL, prepFor } from '../lib/prep';
import { guideFor } from '../lib/guides';
import { phraseLangFor, usePhrases } from '../lib/phrases';
import { cityFor, useWorld } from '../lib/world';
import { COUNTRY_BY_ID, placeLong } from '../lib/geo';

import { tripDays } from '../lib/dates';
import { Spinner } from '../components/ui';
import RouteMap from '../components/BookMap';

const KIND: Record<string, string> = { see: '볼', eat: '먹', buy: '살', do: '할', fest: '축', stay: '잠', flight: '✈', train: '차', bus: '차', ticket: '표', car: '차', etc: '·' };
const tel = (n: string) => `tel:${n.replace(/[^+\d]/g, '')}`;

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
        <Pages book={book} innerRef={bookRef} />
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

function Pages({ book, innerRef }: { book: Book; innerRef: React.RefObject<HTMLElement | null> }) {
  return (
    <article className="gbook" ref={innerRef} lang="ko">
      {book.pages.map((p, i) => <Page key={i} p={p} n={i + 1} title={book.title} toc={i === 0 ? toc(book.pages) : undefined} />)}
    </article>
  );
}

const HEAD: Partial<Record<BookPage['kind'], string>> = {
  glance: '한눈에', map: '동선', look: '돌아보면', notes: '날짜 없는 이야기', places: '우리 장소', entry: '들어갈 때', arrive: '도착해서', loose: '날짜를 안 정한 곳', areas: '동네와 근교', money: '돈·교통·앱',
  buy: '사 올 것', phrases: '한마디', sos: '급할 때', packing: '준비물', memo: '메모',
};

function Page({ p, n, title, toc: list }: { p: BookPage; n: number; title: string; toc?: { t: string; n: string }[] }) {
  if (p.kind === 'cover') return <Cover p={p} toc={list ?? []} />;
  if (p.kind === 'back') {
    return (
      <section className="gb-page gb-back" data-testid="book-page" data-kind="back">
        <div className="gb-back-mark">보라핀</div>
        <p>이 가이드북은 우리가 적은 일정과 예약에 보라핀이 손으로 정리한 자료를 엮은 거예요.</p>
        <ul>{p.sources.map((s) => <li key={s}>{s}</li>)}</ul>
        <p className="gb-back-at">{p.at} 기준 · 입국 조건과 가게 사정은 바뀌니 떠나기 전에 공식 안내를 한 번 더 확인해요.</p>
      </section>
    );
  }
  const head = p.kind === 'day' || p.kind === 'story' ? p.label : HEAD[p.kind] ?? '';
  return (
    <section className={`gb-page gb-${p.kind}`} data-testid="book-page" data-kind={p.kind}>
      <header className="gb-head"><span>{title}</span><span>{n}</span></header>
      <h2 className="gb-h">{head}</h2>
      <PageBody p={p} />
    </section>
  );
}

/** 차례: 쪽 이름과 쪽수 (하루 쪽은 묶어서 '하루씩 5–8') */
function toc(pages: BookPage[]): { t: string; n: string }[] {
  const out: { t: string; n: string }[] = [];
  const days = pages.map((p, i) => (p.kind === 'day' || p.kind === 'story' ? i + 1 : 0)).filter(Boolean);
  pages.forEach((p, i) => {
    if (p.kind === 'cover' || p.kind === 'back' || p.kind === 'memo') return;
    if (p.kind === 'day' || p.kind === 'story') { if (i + 1 === days[0]) out.push({ t: '하루씩', n: days.length > 1 ? `${days[0]}–${days[days.length - 1]}` : `${days[0]}` }); return; }
    out.push({ t: HEAD[p.kind] ?? '', n: `${i + 1}` });
  });
  return out;
}

function Cover({ p, toc: list }: { p: Extract<BookPage, { kind: 'cover' }>; toc: { t: string; n: string }[] }) {
  return (
    <section className="gb-page gb-cover" data-testid="book-page" data-kind="cover">
      {p.photo && <figure className="gb-cover-photo"><BookImg photo={p.photo} />{p.photo.kind === 'place' && <figcaption>{p.photo.credit}</figcaption>}</figure>}
      <div className="gb-cover-top">
        <span className="gb-cover-kicker">{[p.kicker, p.place || '우리 여행'].filter(Boolean).join(' · ')}</span>
        <h1 className="gb-cover-title">{p.title}</h1>
      </div>
      <div className="gb-cover-ticket">
        <div><span>언제</span><b>{p.dates || '날짜를 아직 안 정했어요'}</b></div>
        {p.go && <div><span>가는 편</span><b>{p.go}</b></div>}
        {p.stay && <div><span>숙소</span><b>{p.stay}</b></div>}
      </div>
      {p.hopes.length > 0 && (
        <div className="gb-cover-hopes">
          <span>이번 여행에서 제일 기대되는 것</span>
          {p.hopes.map((h) => <p key={h}>“{h}”</p>)}
        </div>
      )}
      {list.length > 0 && (
        <ol className="gb-toc" aria-label="차례">
          {list.map((x) => <li key={x.t}><span>{x.t}</span><i aria-hidden="true" /><b>{x.n}</b></li>)}
        </ol>
      )}
      <span className="gb-cover-foot">{p.kicker ? '여행책' : '가이드북'} · 보라핀</span>
    </section>
  );
}

function Lines({ items, empty, color }: { items: BookLine[]; empty?: boolean; color?: string }) {
  if (!items.length && empty) return <div className="gb-ruled" aria-label="손으로 적는 줄">{Array.from({ length: 7 }, (_, i) => <i key={i} />)}</div>;
  return (
    <ol className="gb-tl">
      {items.map((it, i) => (
        <li key={i} className={`gb-tl-row gb-k-${it.kind ?? 'x'}`}>
          <span className="gb-tl-time">{it.time ?? ''}</span>
          {it.no && color
            ? <span className="gb-tl-dot gb-no" style={{ background: color }} aria-label={`지도 ${it.no}번`}>{it.no}</span>
            : <span className="gb-tl-dot" aria-hidden="true">{KIND[it.kind ?? ''] ?? ''}</span>}
          <span className="gb-tl-text"><b>{it.name}</b>{it.info && <small>{it.info}</small>}</span>
        </li>
      ))}
    </ol>
  );
}

function PageBody({ p }: { p: BookPage }) {
  switch (p.kind) {
    case 'glance':
      return (
        <>
          {p.stay && (
            <div className="gb-stay-box">
              <span className="gb-lbl">숙소</span>
              <b className="gb-stay-name">{p.stay.name}</b>
              {p.stay.inOut && <span className="gb-muted">{p.stay.inOut}</span>}
              {p.stay.addr && <><span className="gb-lbl gb-taxi">택시 기사님께 보여 주세요</span><p className="gb-addr">{p.stay.addr}</p></>}
            </div>
          )}
          {p.flights.length > 0 && (
            <div className="gb-blk">
              <h3>비행기</h3>
              {p.flights.map((f) => <p key={f.title} className="gb-row2"><b>{f.title}</b><span>{f.when}{f.code ? ` · 예약번호 ${f.code}` : ''}</span></p>)}
            </div>
          )}
          {p.rows.length > 0 && <dl className="gb-facts">{p.rows.map((r) => <div key={r.k}><dt>{r.k}</dt><dd>{r.v}</dd></div>)}</dl>}
        </>
      );
    case 'entry':
      return (
        <>
          {p.items.map((e) => (
            <div key={e.t} className="gb-must">
              <b>{e.t}</b>
              {e.when && <span className="gb-pill">{e.when}</span>}
              <p>{e.d}</p>
              {e.warn && <p className="gb-muted">{e.warn}</p>}
              <a href={e.url}>{e.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a>
            </div>
          ))}
          <div className="gb-blk"><h3>여권</h3><p>{p.passport}</p></div>
          {p.bans.length > 0 && <div className="gb-blk"><h3>가져가면 안 되는 것</h3>{p.bans.map((b) => <p key={b.t}><b>{b.t}</b> · {b.d}</p>)}</div>}
        </>
      );
    case 'arrive':
      return (
        <>
          <div className="gb-blk"><h3>공항에서 시내로</h3>{p.getIn.map((x) => <p key={x.t}><b>{x.t}</b> · {x.d}</p>)}</div>
          <div className="gb-blk"><h3>시내 다니기</h3>{p.around.map((x) => <p key={x.t}><b>{x.t}</b> · {x.d}</p>)}</div>
        </>
      );
    case 'day':
      return <Lines items={p.items} empty color={DAY_COLORS[(p.n - 1) % DAY_COLORS.length]} />;
    case 'map':
      return <RouteMap p={p} />;
    case 'look':
      return (
        <>
          <p className="gb-look-line">{p.line}</p>
          {p.hopes.length > 0 && <div className="gb-blk"><h3>떠나기 전에 기대한 것</h3>{p.hopes.map((h) => <p key={h} className="gb-hand">“{h}”</p>)}</div>}
          {p.again.length > 0 && <div className="gb-blk"><h3>또 가고 싶은 곳</h3><p>{p.again.join(' · ')}</p></div>}
          {p.sealed && <div className="gb-blk"><h3>아직 못 연 편지</h3><p>{p.sealed}</p></div>}
        </>
      );
    case 'story':
      return (
        <>
          {p.photos.length > 0 && <div className={`gb-photos n${Math.min(p.photos.length, 4)}`}>{p.photos.map((id) => <BookImg key={id} photo={{ kind: 'trip', id }} size="t" />)}</div>}
          {p.items.length > 0 ? <Lines items={p.items} color={DAY_COLORS[(p.n - 1) % DAY_COLORS.length]} /> : !p.photos.length && !p.notes.length ? <Lines items={[]} empty /> : null}
          {p.notes.map((n, i) => <blockquote key={i} className="gb-note"><p>{n.text}</p><cite>{n.by}</cite></blockquote>)}
        </>
      );
    case 'places':
      return (
        <>
          {p.items.map((r) => (
            <div key={r.name} className="gb-area">
              <b>{r.name}{r.verdict && <span className={`gb-verdict${r.verdict === '또 갈래요' ? ' gb-again' : ''}`}>{r.verdict}</span>}</b>
              {r.reviews.map((v) => <p key={v.by} className="gb-review"><span>{v.by}</span> {v.text}</p>)}
            </div>
          ))}
        </>
      );
    case 'notes':
      return <>{p.notes.map((n, i) => <blockquote key={i} className="gb-note"><p>{n.text}</p><cite>{n.by}</cite></blockquote>)}</>;
    case 'loose':
      return <Lines items={p.items} />;
    case 'areas':
      return (
        <>
          {p.areas.map((a) => (
            <div key={a.name} className="gb-area">
              <b>{a.name}</b><p>{a.line}</p>
              <p className="gb-muted">{[...a.see, ...a.eat].join(' · ')}</p>
            </div>
          ))}
          {p.trips.length > 0 && <div className="gb-blk"><h3>근교 하루</h3>{p.trips.map((t) => <p key={t.name}><b>{t.name}</b> · {t.line} <span className="gb-muted">{t.how} ({t.time})</span></p>)}</div>}
        </>
      );
    case 'money':
      return (
        <>
          <div className="gb-blk"><h3>돈·카드</h3>{p.money.map((x) => <p key={x.t}><b>{x.t}</b> · {x.d}</p>)}</div>
          <div className="gb-blk"><h3>다닐 때</h3>{p.transit.map((x) => <p key={x.t}><b>{x.t}</b> · {x.d}</p>)}</div>
          {p.apps.length > 0 && <div className="gb-blk"><h3>앱</h3>{p.apps.map((x) => <p key={x.n}><b>{x.n}</b> · {x.d}</p>)}</div>}
          {p.tips.length > 0 && <div className="gb-blk"><h3>알아 둘 것</h3><ul>{p.tips.map((t) => <li key={t}>{t}</li>)}</ul></div>}
        </>
      );
    case 'buy':
      return (
        <>
          {p.buy.map((x) => <p key={x.t} className="gb-row2"><b>{x.t}</b><span>{x.d}</span></p>)}
          <div className="gb-must gb-warn"><b>{p.home.t}</b><p>{p.home.line}</p></div>
        </>
      );
    case 'phrases':
      return (
        <table className="gb-phr">
          <tbody>{p.items.map((x) => <tr key={x.ko}><td>{x.ko}</td><td><b>{x.nat}</b><small>{x.snd}</small></td></tr>)}</tbody>
        </table>
      );
    case 'sos':
      return (
        <>
          <div className="gb-nums">{p.nums.map((x) => <a key={x.n} href={tel(x.n)}><span>{x.t}</span><b>{x.n}</b></a>)}</div>
          {p.mission && (
            <div className="gb-blk">
              <h3>{p.mission.name}</h3>
              <p><a href={tel(p.mission.tel)}>{p.mission.tel}</a>{p.mission.after && <> · 밤·휴일 <a href={tel(p.mission.after)}>{p.mission.after}</a></>}</p>
              {(p.mission.more ?? []).map((m) => <p key={m.name}>{m.name} · <a href={tel(m.tel)}>{m.tel}</a></p>)}
              {p.mission.addr && <p className="gb-muted">{p.mission.addr}{p.mission.how ? ` · ${p.mission.how}` : ''}</p>}
            </div>
          )}
          <div className="gb-blk"><h3>영사콜센터 (서울, 24시간)</h3><p><a href={tel(p.consular)}>{p.consular}</a></p></div>
        </>
      );
    case 'packing':
      return <ul className="gb-checks">{p.items.map((x) => <li key={x.t} className={x.done ? 'gb-on' : ''}>{x.t}{x.who ? <small> · {x.who}</small> : null}</li>)}</ul>;
    case 'memo':
      return <div className="gb-ruled gb-tall" aria-label="손으로 적는 줄">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>;
    default:
      return null;
  }
}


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
