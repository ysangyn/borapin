import { useEffect, useState } from 'react';
import { useAbroad } from '../lib/abroad';
import { curOf, curText, evalAmount, fromKrw, krwText, toKrw } from '../lib/fxCalc';

const FEE = 1.5; // 해외 카드 수수료 어림 (카드마다 달라서 '약')
const KEY = 'borapin:fx:';

/**
 * 환율 계산기 (사용자 의견 12-03): 가격표 숫자를 넣으면 바로 원화로, 거꾸로도.
 * 환율은 CI가 날마다 받는 수출입은행 값(abroad.json). 마지막 값을 폰에 두어 인터넷이 안 될 때도 계산한다.
 * cur: 'TWD 대만달러' (world.json)
 */
export default function FxCalc({ cur, compact }: { cur: string; compact?: boolean }) {
  const abroad = useAbroad();
  const c = curOf(cur);
  const [saved, setSaved] = useState<{ rate: number; at: string } | null>(null);
  const live = c && abroad?.fx?.[c.code] ? { rate: abroad.fx[c.code], at: abroad.fxAt ?? '' } : null;
  useEffect(() => {
    if (!c) return;
    try {
      if (live) localStorage.setItem(KEY + c.code, JSON.stringify(live));
      else { const raw = localStorage.getItem(KEY + c.code); if (raw) setSaved(JSON.parse(raw) as { rate: number; at: string }); }
    } catch { /* 저장소를 못 쓰면 그때그때 받은 값만 */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.code, live?.rate]);
  const [text, setText] = useState('');
  const [toWon, setToWon] = useState(true);
  const [fee, setFee] = useState(false);
  const fx = live ?? saved;
  if (!c || !fx || !(fx.rate > 0)) return null;
  const n = evalAmount(text);
  const out = n == null ? null : toWon ? krwText(toKrw(n, fx.rate, fee ? FEE : 0)) : `${curText(fromKrw(n, fx.rate, fee ? FEE : 0))} ${c.unit}`;
  const per = fx.rate < 1 ? `100 ${c.unit} ≈ ${(fx.rate * 100).toFixed(1)}원` : `1 ${c.unit} ≈ ${fx.rate >= 100 ? Math.round(fx.rate).toLocaleString('ko-KR') : fx.rate.toFixed(1)}원`;
  const at = /^\d{4}-?(\d{2})-?(\d{2})/.exec(fx.at);
  const put = (s: string) => setText((t) => (t && !/[+\-×÷*/]$/.test(t) ? t + s : t));
  return (
    <div className={'fx-calc' + (compact ? ' compact' : '')} data-testid="fx-calc">
      <div className="fx-head">
        <b>환율 계산</b>
        <span className="tiny muted" data-testid="fx-rate">{per}{at ? ` · ${Number(at[1])}.${Number(at[2])} 기준` : ''}{!live ? ' · 폰에 둔 값' : ''}</span>
      </div>
      <div className="fx-row">
        <label className="fx-in">
          <span className="tiny muted">{toWon ? c.unit : '원'}</span>
          <input value={text} onChange={(e) => setText(e.target.value.slice(0, 24))} inputMode="decimal" placeholder={toWon ? '가격표 숫자' : '원화 금액'} aria-label={toWon ? `${c.unit} 금액` : '원화 금액'} data-testid="fx-input" />
        </label>
        <button type="button" className="fx-swap" onClick={() => { setToWon(!toWon); setText(''); }} aria-label={toWon ? '원화에서 그 나라 돈으로 바꾸기' : '그 나라 돈에서 원화로 바꾸기'} data-testid="fx-swap">⇄</button>
        <output className="fx-out" aria-live="polite" data-testid="fx-out">{out ? <><span className="tiny muted">{toWon ? '우리 돈으로' : `${c.unit}로`} 약</span><b>{out}</b></> : <span className="muted small">{text ? '숫자를 확인해 주세요' : toWon ? '얼마인지 넣어 보세요' : '얼마를 쓸지 넣어 보세요'}</span>}</output>
      </div>
      <div className="fx-tools">
        <button type="button" className="chip" onClick={() => put('×')} aria-label="곱하기">× 개수</button>
        <button type="button" className="chip" onClick={() => put('+')} aria-label="더하기">＋ 더하기</button>
        <button type="button" className="chip" onClick={() => setText('')}>지우기</button>
        <label className="fx-fee"><input type="checkbox" checked={fee} onChange={(e) => setFee(e.target.checked)} data-testid="fx-fee" />카드 수수료 약 {FEE}%</label>
      </div>
      <span className="tiny muted">수출입은행 매매기준율로 어림한 값이에요. 실제 환전·결제 금액은 조금 달라요.</span>
    </div>
  );
}
