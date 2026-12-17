import { useEffect, useState } from 'react';
import { Icon, useToast } from './ui';
import { useAuth } from '../lib/auth';
import { localDate } from '../lib/dates';
import { cleanPassportNo, expiryNotice, maskPassportNo, validExpiry, type Mile } from '../lib/travelDoc';
import { readPassportNo, saveTravelDoc, useTravelDoc, writePassportNo } from '../lib/travelDocStore';

/**
 * 우리 공간 › 내 여행 서류: 잘 안 외워지는 것들.
 *  - 여권 만료일·마일리지 번호는 내 계정에만 (나만 봄)
 *  - 여권번호는 이 기기에만 (서버에 올리지 않음). 기본은 가려 두고, 눌러야 보인다
 */
export default function TravelDocSetting() {
  const auth = useAuth();
  const toast = useToast();
  const uid = auth.status === 'ready' ? auth.user.uid : '';
  const saved = useTravelDoc();
  const [edit, setEdit] = useState(false);
  const [exp, setExp] = useState('');
  const [miles, setMiles] = useState<Mile[]>([]);
  const [no, setNo] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localNo, setLocalNo] = useState('');
  useEffect(() => { if (uid) setLocalNo(readPassportNo(uid)); }, [uid]);
  if (!uid) return null;

  const open = () => { setExp(saved?.passExp ?? ''); setMiles(saved?.miles.length ? saved.miles : [{ air: '', no: '' }]); setNo(localNo); setShow(false); setEdit(true); };
  const save = async () => {
    if (exp && !validExpiry(exp)) return toast('만료일을 확인해 주세요');
    setBusy(true);
    const okLocal = writePassportNo(uid, no);
    try {
      await saveTravelDoc(uid, { passExp: exp || null, miles });
      setLocalNo(cleanPassportNo(no));
      toast(okLocal ? '여행 서류를 적었어요' : '만료일·마일리지는 적었어요. 여권번호는 이 기기에 적지 못했어요');
      setEdit(false);
    } catch { toast('저장하지 못했어요. 다시 해 주세요'); }
    setBusy(false);
  };
  const copy = (t: string, what: string) => { void navigator.clipboard?.writeText(t).then(() => toast(`${what} 복사했어요`), () => undefined); };
  const notice = saved?.passExp ? expiryNotice(saved.passExp, localDate()) : null;
  const sum = saved === undefined ? '불러오는 중…'
    : [saved.passExp ? `여권 ${+saved.passExp.slice(0, 4)}년 ${+saved.passExp.slice(5, 7)}월까지` : '', saved.miles.length ? `마일리지 ${saved.miles.length}개` : ''].filter(Boolean).join(' · ') || '여권 만료일·마일리지 번호 적어 두기';

  return (
    <section id="travel-doc" data-testid="travel-doc">
      <div className="label" style={{ padding: '0 4px 6px' }}>내 여행 서류</div>
      <div className="setting-group" style={{ padding: edit ? 14 : 0 }}>
        {!edit ? (
          <>
            <button className="setting-row" onClick={open} data-testid="travel-doc-edit">
              <span className="ico"><Icon name="lock" size={17} /></span>
              <span style={{ flex: 1 }}>
                {sum}
                <div className="tiny muted">{notice ? notice.line : '나만 볼 수 있어요 · 여행을 잡으면 여권 기간을 알아서 확인해요'}</div>
              </span>
              <Icon name="chev" size={16} />
            </button>
            {(saved?.miles.length || localNo) ? (
              <div className="tdoc-quick">
                {saved?.miles.map((m) => <button key={m.air + m.no} type="button" className="chip" onClick={() => copy(m.no, `${m.air} 번호를`)} aria-label={`${m.air} 마일리지 번호 복사`}>{m.air} <b>{m.no}</b></button>)}
                {localNo && <button type="button" className="chip" onClick={() => copy(localNo, '여권번호를')} aria-label="여권번호 복사" data-testid="passno-copy">여권 <b>{maskPassportNo(localNo)}</b></button>}
              </div>
            ) : null}
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} data-testid="travel-doc-form">
            <label className="tdoc-f"><span className="small">여권 만료일</span>
              <input className="input" type="date" aria-label="여권 만료일" value={exp} onChange={(e) => setExp(e.target.value)} />
              <span className="tiny muted">내 계정에만 저장돼요. 함께 쓰는 사람에게도 보이지 않아요.</span>
            </label>
            <div className="tdoc-f"><span className="small">마일리지 번호</span>
              {miles.map((m, i) => (
                <div key={i} style={{ display: 'flex', gap: 8 }}>
                  <input className="input" aria-label={`항공사 ${i + 1}`} placeholder="항공사 (예: 대한항공)" value={m.air} maxLength={20} onChange={(e) => setMiles(miles.map((x, k) => (k === i ? { ...x, air: e.target.value } : x)))} style={{ flex: 1 }} />
                  <input className="input" aria-label={`회원번호 ${i + 1}`} placeholder="회원번호" value={m.no} maxLength={30} onChange={(e) => setMiles(miles.map((x, k) => (k === i ? { ...x, no: e.target.value } : x)))} style={{ flex: 1.2 }} />
                </div>
              ))}
              {miles.length < 10 && <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setMiles([...miles, { air: '', no: '' }])}>+ 항공사 더하기</button>}
            </div>
            <label className="tdoc-f"><span className="small">여권번호 <span className="tiny muted">선택</span></span>
              <div style={{ display: 'flex', gap: 8 }}>
                <input className="input" type={show ? 'text' : 'password'} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-label="여권번호" placeholder="예: M12345678" value={no} maxLength={12} onChange={(e) => setNo(cleanPassportNo(e.target.value))} style={{ flex: 1 }} data-testid="passno-input" />
                <button type="button" className="btn sm ghost" onClick={() => setShow(!show)}>{show ? '가리기' : '보기'}</button>
              </div>
              <span className="tiny muted">여권번호는 서버에 올리지 않고 <b>이 기기에만</b> 적어 둬요. 다른 폰에서는 보이지 않고, 앱 자료를 지우면 같이 지워져요. 함께 쓰는 폰이라면 적지 마세요.</span>
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn ghost" style={{ flex: 1 }} onClick={() => setEdit(false)}>그대로 두기</button>
              <button className="btn" style={{ flex: 1 }} disabled={busy} onClick={() => void save()} data-testid="travel-doc-save">{busy ? '적는 중…' : '적어 두기'}</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
