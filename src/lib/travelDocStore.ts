import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './auth';
import { queued } from './writes';
import { cleanMiles, cleanPassportNo, PASSPORT_KEY, validExpiry, type Mile, type TravelDoc } from './travelDoc';

/** 내 여행 서류 문서: 나만 읽고 쓴다 (firestore.rules의 users/{uid}/private/travel) */
const ref = (uid: string) => doc(db, 'users', uid, 'private', 'travel');

/** 받는 중 undefined, 없으면 빈 값 */
export function useTravelDoc(): TravelDoc | undefined {
  const auth = useAuth();
  const uid = auth.status === 'ready' ? auth.user.uid : null;
  const [d, setD] = useState<TravelDoc | undefined>(undefined);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(ref(uid), (s) => {
      const x = s.data() as Partial<TravelDoc> | undefined;
      setD({ passExp: typeof x?.passExp === 'string' && validExpiry(x.passExp) ? x.passExp : null, miles: Array.isArray(x?.miles) ? cleanMiles(x!.miles as Mile[]) : [] });
    }, () => setD({ passExp: null, miles: [] }));
  }, [uid]);
  return d;
}

export const saveTravelDoc = (uid: string, d: TravelDoc) =>
  queued(setDoc(ref(uid), { passExp: d.passExp && validExpiry(d.passExp) ? d.passExp : null, miles: cleanMiles(d.miles), updatedAt: serverTimestamp(), v: 1 }));

/* 여권번호: 이 기기에만. 서버·백업·내보내기·신고·AI 어디에도 보내지 않는다 */
export function readPassportNo(uid: string): string {
  try { return cleanPassportNo(localStorage.getItem(PASSPORT_KEY(uid)) ?? ''); } catch { return ''; }
}
export function writePassportNo(uid: string, no: string): boolean {
  try {
    const v = cleanPassportNo(no);
    if (v) localStorage.setItem(PASSPORT_KEY(uid), v); else localStorage.removeItem(PASSPORT_KEY(uid));
    return true;
  } catch { return false; }
}
