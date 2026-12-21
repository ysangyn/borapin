import { Link, useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import { patchTrip } from '../lib/data';
import { tripDays } from '../lib/dates';
import { prepFor } from '../lib/prep';
import { guideFor } from '../lib/guides';
import { PREP_WHEN_LABEL, prepProgress, prepTodos, type PrepGo, type PrepTodo, type PrepWhen } from '../lib/prepList';
import { tripPassport } from '../lib/travelDoc';
import { useTravelDoc } from '../lib/travelDocStore';
import { cityFor, useWorld } from '../lib/world';
import { useToast } from './ui';
import type { Trip } from '../lib/types';

const todayKst = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
const ANCHOR: Record<Exclude<PrepGo, 'passport' | 'book'>, string> = { bookings: 'prep-bookings', packing: 'prep-packing', common: 'prep-common-card', country: 'prep-country' };

/** D-day 글자: D-2 · D-DAY · 여행 중 */
function dLabel(first: string | null, last: string | null, today: string): string | null {
  if (!first) return null;
  const n = Math.round((Date.parse(`${first}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  if (n > 0) return `D-${n}`;
  if (n === 0) return 'D-DAY';
  return last && today <= last ? '여행 중' : null;
}

/**
 * 준비 탭 맨 위 '떠나기 전 할 일' (12-21): 지금 / 떠나기 가까이 / 돌아올 때. 규칙은 lib/prepList.ts.
 * 저절로 아는 칸(여권·예약·준비물)은 둥근 표시만, 사람이 하는 칸은 눌러서 체크 (trip.prepDone, 둘이 같이 봄).
 */
export default function PrepTodos({ trip }: { trip: Trip }) {
  const toast = useToast();
  const nav = useNavigate();
  const world = useWorld();
  const doc = useTravelDoc();
  const days = tripDays(trip.when);
  const first = days[0] ?? null, last = days[days.length - 1] ?? null;
  const today = todayKst();
  const countryId = trip.places.find((p) => p.t === 'country')?.id ?? null;
  const city = trip.places.map((p) => (p.t === 'country' ? cityFor(world, p) : null)).find(Boolean) ?? null;
  const prep = countryId ? prepFor(countryId) : null;
  const passport = !countryId || doc === undefined ? null
    : !doc?.passExp ? 'none' as const
    : tripPassport(days, prep?.passport.months, doc.passExp, prep?.passport.afterStay);
  const list = useMemo(() => prepTodos({
    abroad: !!countryId, country: prep, plug: city?.plug ?? null, first, last, today,
    bookings: trip.bookings ?? [], packing: trip.packing ?? [],
    passport: passport && passport !== 'none' ? { ok: passport.ok, line: passport.line } : passport,
    ticked: trip.prepDone ?? [],
    getIn: guideFor(trip.places[0])?.getIn ?? [],
  }), [trip.places, countryId, prep, city?.plug, first, last, today, trip.bookings, trip.packing, passport, trip.prepDone]);
  const prog = prepProgress(list);
  const dd = dLabel(first, last, today);

  const toggle = (t: PrepTodo) => {
    if (t.auto) return;
    const cur = trip.prepDone ?? [];
    const on = !cur.includes(t.id);
    const next = on ? [...cur, t.id] : cur.filter((x) => x !== t.id);
    void patchTrip(trip.id, { prepDone: next }).then(
      () => toast(on ? `'${t.t.split(' · ')[0]}' 끝냈어요` : '다시 할 일로 돌렸어요'),
      () => toast('저장하지 못했어요'),
    );
  };
  const go = (to: PrepGo) => {
    if (to === 'passport') return nav('/space#travel-doc');
    if (to === 'book') return nav(`/trips/${trip.id}/book`);
    const el = document.getElementById(ANCHOR[to]);
    if (el instanceof HTMLDetailsElement) el.open = true;
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const groups = (['now', 'go', 'back'] as PrepWhen[]).map((w) => ({ w, items: list.filter((t) => t.when === w) })).filter((g) => g.items.length);
  return (
    <section className="todo-card" data-testid="prep-todos" aria-label="떠나기 전 할 일">
      <header className="todo-head">
        <h2 className="todo-title">떠나기 전 할 일</h2>
        {dd && <span className="todo-dday" data-testid="prep-dday">{dd}</span>}
      </header>
      <div className="todo-meter" role="img" aria-label={`${prog.total}개 중 ${prog.done}개 끝`}>
        {list.map((t) => <i key={t.id} className={t.state} />)}
      </div>
      <p className="todo-sum" data-testid="prep-progress">{prog.done === prog.total ? '다 했어요. 즐겁게 다녀오세요' : `${prog.total}개 중 ${prog.done}개 끝`}</p>

      {groups.map((g) => (
        <div key={g.w} className="todo-group">
          <h3 className="todo-when">{PREP_WHEN_LABEL[g.w]}</h3>
          <ul>
            {g.items.map((t) => (
              <li key={t.id} className={`todo-row ${t.state}${t.auto ? ' auto' : ''}`} data-testid="prep-todo" data-id={t.id}>
                {t.auto
                  ? <span className="todo-mark" aria-hidden="true" />
                  : <button type="button" className="todo-mark" role="checkbox" aria-checked={t.state === 'done'} aria-label={`${t.t} ${t.state === 'done' ? '끝냄' : '끝냈어요'}`} onClick={() => toggle(t)} />}
                <div className="todo-body">
                  <b>{t.t}</b>
                  {t.state !== 'done' && <span className="todo-line">{t.line}</span>}
                  {t.state !== 'done' && t.act && (t.act.kind === 'url'
                    ? <a className="todo-act" href={t.act.href} target="_blank" rel="noreferrer">{t.act.label} ↗</a>
                    : t.act.to === 'passport'
                      ? <Link className="todo-act" to="/space#travel-doc">{t.act.label}</Link>
                      : <button type="button" className="todo-act" onClick={() => go((t.act as { to: PrepGo }).to)}>{t.act.label}</button>)}
                </div>
                {t.auto && <span className="todo-auto">저절로</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
