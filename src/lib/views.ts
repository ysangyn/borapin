import type { User } from 'firebase/auth';
import { aiAvailable, ASK_URL } from './ask/url';
import type { Place } from './types';

/** 곳 → 열람 세기 이름 ('TWN:타이베이' · 'TWN' · 'kr:11') */
export const viewKey = (p: Place): string => (p.t === 'kr' ? `kr:${p.code}` : p.city ? `${p.id}:${p.city}` : p.id);

/**
 * 이 곳을 열어 봤다고 한 번 알린다 (같은 곳은 이 폰에서 하루 한 번). 사람은 보내지 않고 곳 이름만.
 * 많이 찾는 도시부터 가이드를 채우는 데 쓴다 (사용자 의견 12-03).
 */
export function noteView(user: User | null, p: Place): void {
  if (!user || !aiAvailable()) return;
  const k = viewKey(p);
  const day = new Date().toISOString().slice(0, 10);
  const mark = `borapin:seen:${k}`;
  try { if (localStorage.getItem(mark) === day) return; localStorage.setItem(mark, day); } catch { /* 저장소가 없으면 그냥 보낸다 */ }
  void user.getIdToken().then((token) => fetch(`${ASK_URL}/seen?k=${encodeURIComponent(k)}`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, keepalive: true })).catch(() => undefined);
}
