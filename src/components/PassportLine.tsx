import { Link } from 'react-router-dom';
import { tripDays } from '../lib/dates';
import { prepFor } from '../lib/prep';
import { tripPassport } from '../lib/travelDoc';
import { useTravelDoc } from '../lib/travelDocStore';
import type { Trip } from '../lib/types';

/**
 * 이 여행에 내 여권이 충분한지 한 줄 (규칙만). 만료일은 우리 공간 › 내 여행 서류에 적은 것 — 나만 본다.
 * onlyWarn: 모자랄 때만 보여 준다 (개요 카드). 아니면 넉넉할 때도, 아직 안 적었을 때도 보여 준다 (준비 카드).
 */
export default function PassportLine({ trip, onlyWarn }: { trip: Trip; onlyWarn?: boolean }) {
  const doc = useTravelDoc();
  const countries = [...new Set(trip.places.filter((p) => p.t === 'country').map((p) => p.id))];
  if (!countries.length || doc === undefined) return null;
  const days = tripDays(trip.when);
  if (!doc.passExp) {
    return onlyWarn || !days.length ? null : <Link to="/space#travel-doc" className="tiny" data-testid="passport-add">여권 만료일을 적어 두면 이 여행에 충분한지 알려 드려요 ›</Link>;
  }
  // 여러 나라면 가장 까다로운 결과를 보여 준다
  const results = countries.map((id) => tripPassport(days, prepFor(id)?.passport.months, doc.passExp, prepFor(id)?.passport.afterStay)).filter((r): r is NonNullable<typeof r> => !!r);
  const worst = results.find((r) => !r.ok && r.sure) ?? results.find((r) => !r.ok) ?? results[0];
  if (!worst || (onlyWarn && worst.ok)) return null;
  return <span className={'passport-line' + (worst.ok ? ' ok' : ' bad')} role={worst.ok ? undefined : 'alert'} data-testid="passport-line">{worst.ok ? '✓ ' : '⚠ '}{worst.line}</span>;
}
