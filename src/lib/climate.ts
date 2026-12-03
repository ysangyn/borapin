import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { aiAvailable, ASK_URL } from './ask/url';
import { lookupGeo, geoNearOf } from './placeLookup';
import { cityPos } from './cityPos';
import { REGION_BY_CODE } from './geo';
import type { Place } from './types';

/** 어느 도시든 평년 기후 + 현지 시차(분) — 뒷단 /climate (Open-Meteo 지난 세 해 평균) */
export interface Climate { hi: number[]; lo: number[]; r: number[]; off: number }
export interface Holiday { d: string; name: string; local: string }

const mem = new Map<string, Promise<unknown>>();
async function get<T>(user: User, path: string, pick: (j: unknown) => T | null): Promise<T | null> {
  let p = mem.get(path) as Promise<T | null> | undefined;
  if (!p) {
    p = (async () => {
      try {
        const token = await user.getIdToken();
        const r = await fetch(`${ASK_URL}${path}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
        return r.ok ? pick(await r.json()) : null;
      } catch { return null; }
    })();
    p.then((v) => { if (v == null) mem.delete(path); });
    mem.set(path, p);
  }
  return p;
}

/** 곳의 자리: 정리된 도시 좌표 → 국내 시군 가운데 → 없으면 그 나라 안에서 이름으로 찾기(Nominatim) */
export function usePlacePos(user: User | null, place: Place | null | undefined): { lat: number; lng: number } | null {
  const fixed = !place ? null : place.t === 'kr' ? (() => { const r = REGION_BY_CODE.get(place.code); return r ? { lat: r.lat, lng: r.lng } : null; })()
    : place.city ? (() => { const c = cityPos(`${place.id}:${place.city}`); return c ? { lat: c[0], lng: c[1] } : null; })() : null;
  const [found, setFound] = useState<{ lat: number; lng: number } | null>(null);
  const key = place && place.t === 'country' && place.city && !fixed ? `${place.id}:${place.city}` : '';
  useEffect(() => {
    setFound(null);
    if (!key || !user || !place) return;
    const near = geoNearOf(place);
    if (!near) return;
    let on = true;
    void lookupGeo(place.t === 'country' ? place.city ?? '' : '', { cc: near.cc }).then((g) => on && g && setFound({ lat: g.lat, lng: g.lng }));
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, user?.uid]);
  return fixed ?? found;
}

export function useClimate(user: User | null, pos: { lat: number; lng: number } | null): Climate | null {
  const [c, setC] = useState<Climate | null>(null);
  const k = pos ? `${pos.lat.toFixed(1)},${pos.lng.toFixed(1)}` : '';
  useEffect(() => {
    setC(null);
    if (!k || !user || !aiAvailable() || !pos) return;
    let on = true;
    void get(user, `/climate?lat=${pos.lat.toFixed(1)}&lng=${pos.lng.toFixed(1)}`, (j) => (j as { climate?: Climate | null }).climate ?? null).then((v) => on && setC(v));
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, user?.uid]);
  return c;
}

export function useHolidays(user: User | null, cc: string | undefined, year: number | null): Holiday[] {
  const [h, setH] = useState<Holiday[]>([]);
  useEffect(() => {
    setH([]);
    if (!cc || !year || !user || !aiAvailable()) return;
    let on = true;
    void get(user, `/holidays?cc=${cc}&year=${year}`, (j) => (j as { holidays?: Holiday[] }).holidays ?? []).then((v) => on && setH(v ?? []));
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cc, year, user?.uid]);
  return h;
}
