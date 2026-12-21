import { createContext, useContext, type ComponentType, type RefObject } from 'react';
import RouteMap from './BookMap';
import { DAY_COLORS, type Book, type BookLine, type BookPage, type CoverPhoto } from '../lib/book';

/** 가이드북·여행책 쪽 그리기 (pages/TripBook.tsx가 쓰고, 화면 밖에서도 그대로 그릴 수 있게 firebase를 모른다) */
const KIND: Record<string, string> = { see: '볼', eat: '먹', buy: '살', do: '할', fest: '축', stay: '잠', flight: '✈', train: '차', bus: '차', ticket: '표', car: '차', etc: '·' };
const tel = (n: string) => `tel:${n.replace(/[^+\d]/g, '')}`;

/** 사진 그리는 법은 밖에서 넣는다 (앱: Firestore 사진, 기본: 도시 사진만) */
export const BookImgContext = createContext<ComponentType<{ photo: CoverPhoto; size?: 't' | 'l' }>>(({ photo }) =>
  photo.kind === 'place' ? <img src={photo.src} alt="" /> : <span className="gb-img-wait" aria-hidden="true" />);

export function Pages({ book, innerRef }: { book: Book; innerRef: RefObject<HTMLElement | null> }) {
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
  const Img = useContext(BookImgContext);
  return (
    <section className="gb-page gb-cover" data-testid="book-page" data-kind="cover">
      {p.photo && <figure className="gb-cover-photo"><Img photo={p.photo} />{p.photo.kind === 'place' && <figcaption>{p.photo.credit}</figcaption>}</figure>}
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
  const Img = useContext(BookImgContext);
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
          {p.photos.length > 0 && <div className={`gb-photos n${Math.min(p.photos.length, 4)}`}>{p.photos.map((id) => <Img key={id} photo={{ kind: 'trip', id }} size="t" />)}</div>}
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


