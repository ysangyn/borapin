import { entryWindow, type PrepCountry } from './prep';
import { needsAdapter } from './rules';
import type { Booking, PackItem } from './types';

/**
 * 준비 탭 맨 위 '떠나기 전 할 일' (12-21 사용자 의견: 대만 여행을 앞두고 준비 기능 점검).
 * 흩어진 준비 카드를 '언제 무엇을' 한 줄씩으로 모은다. 규칙만 쓰는 순수 함수.
 * - 저절로 아는 칸(auto): 여권·예약·준비물은 적어 둔 자료로 끝났는지 판단한다 (체크를 눌러도 바뀌지 않음).
 * - 사람이 하는 칸: 입국신고서·돈·데이터·어댑터·앱·가방 점검·가이드북·돌아올 때는 체크로 표시 (trip.prepDone).
 */
export type PrepState = 'done' | 'todo' | 'warn' | 'later';
export type PrepWhen = 'now' | 'go' | 'back';
export type PrepGo = 'bookings' | 'packing' | 'passport' | 'book' | 'common' | 'country';
export interface PrepTodo {
  id: string;
  t: string;
  line: string;
  state: PrepState;
  auto: boolean;
  when: PrepWhen;
  act?: { kind: 'url'; href: string; label: string } | { kind: 'go'; to: PrepGo; label: string };
}

export interface PrepListInput {
  abroad: boolean;
  country: PrepCountry | null;
  plug?: string | null;
  first: string | null;
  last: string | null;
  today: string;
  bookings: Booking[];
  packing: PackItem[];
  /** 'none' = 여권 만료일을 아직 안 적음, null = 확인할 수 없음(날짜 없음) */
  passport: { ok: boolean; line: string } | 'none' | null;
  ticked: string[];
}

export const PREP_WHEN_LABEL: Record<PrepWhen, string> = { now: '지금 해 둘 것', go: '떠나기 가까이', back: '돌아올 때' };

/** 한국으로 돌아올 때 (농림축산식품부·검역본부 안내): 축산물·생과일은 대부분 반입 금지, 모르고 가져왔으면 자진 신고 */
export const HOME_QUARANTINE = {
  t: '고기 제품·생과일은 한국에 못 가져와요',
  line: '육포·소시지·햄과 생과일은 사 오지 않아요. 모르고 가져왔다면 입국할 때 검역 신고대에 먼저 신고하면 버리고 끝나요.',
  url: 'https://www.mafra.go.kr/bbs/home/792/571415/artclView.do',
  label: '농림축산식품부 안내',
};

export function prepTodos(x: PrepListInput): PrepTodo[] {
  const out: PrepTodo[] = [];
  const tick = (id: string) => x.ticked.includes(id);
  const manual = (id: string, when: PrepWhen, t: string, line: string, act?: PrepTodo['act']): PrepTodo =>
    ({ id, t, line, when, auto: false, state: tick(id) ? 'done' : 'todo', ...(act ? { act } : {}) });
  const c = x.abroad ? x.country : null;

  if (x.abroad) {
    const p = x.passport;
    out.push({
      id: 'passport', when: 'now', auto: true,
      t: '여권 남은 기간 확인',
      state: p === 'none' ? 'todo' : !p ? 'todo' : p.ok ? 'done' : 'warn',
      line: p === 'none' ? '만료일을 적어 두면 이 여행에 충분한지 알려 드려요' : !p ? '여행 날짜를 정하면 확인할 수 있어요' : p.line,
      ...(p === 'none' || (p && !p.ok) ? { act: { kind: 'go' as const, to: 'passport' as const, label: p === 'none' ? '만료일 적기' : '여권 다시 보기' } } : {}),
    });
    const flight = x.bookings.some((b) => b.kind === 'flight');
    out.push({
      id: 'flight', when: 'now', auto: true, state: flight ? 'done' : 'todo',
      t: flight ? '비행기 예약 넣음' : '비행기 예약 넣기',
      line: flight ? '편명·시각이 첫날·마지막 날 일정에 들어가요' : '예약 PDF를 넣으면 편명·시각을 읽어 와요',
      ...(flight ? {} : { act: { kind: 'go' as const, to: 'bookings' as const, label: '예약 넣기' } }),
    });
  }
  const stay = x.bookings.find((b) => b.kind === 'stay');
  const stayOk = !!stay && (!x.abroad || !!stay.addr?.trim());
  out.push({
    id: 'stay', when: 'now', auto: true, state: stayOk ? 'done' : 'todo',
    t: stay ? `숙소 ${stay.title}` : '숙소 예약 넣기',
    line: stayOk ? '체크인·체크아웃 시각이 일정에 들어가요' : stay ? '현지 글자 주소를 넣어 두면 택시에서 크게 보여 줄 수 있어요' : '숙소를 넣으면 동선이 숙소에서 시작해요',
    ...(stayOk ? {} : { act: { kind: 'go' as const, to: 'bookings' as const, label: stay ? '주소 넣기' : '예약 넣기' } }),
  });

  if (c) {
    c.entry.forEach((e, i) => {
      const id = `entry:${i}`;
      const w = entryWindow(e, x.first, x.today);
      const done = tick(id);
      out.push({
        id, when: 'go', auto: false, t: e.t,
        state: done ? 'done' : w?.state === 'before' ? 'later' : 'todo',
        line: w?.line || e.d.split('.')[0] + '.',
        act: { kind: 'url', href: e.url, label: '작성하러 가기' },
      });
    });
    out.push(manual('money', 'now', '돈 준비 · 트래블카드·현금', c.money[0] ? `${c.money[0].t} — ${c.money[0].d.split('.')[0]}.` : '카드 한 장과 현금을 조금', { kind: 'go', to: 'common', label: '고르는 법' }));
    out.push(manual('data', 'now', '데이터 · 로밍·eSIM·유심 고르기', '도착하자마자 지도와 택시 앱을 써야 해요', { kind: 'go', to: 'common', label: '고르는 법' }));
    if (x.plug && needsAdapter(x.plug)) out.push(manual('plug', 'now', `콘센트 어댑터 챙기기 · ${x.plug}`, '한국 플러그가 맞지 않아요. 휴대폰 충전기는 대부분 그대로 써요.'));
    if (c.apps.length) out.push(manual('apps', 'now', `앱 깔기 · ${c.apps.map((a) => a.n).join(' · ')}`, '가입과 카드 등록은 한국에서 해 두면 편해요', { kind: 'go', to: 'country', label: '앱 설명' }));
  }

  const total = x.packing.length, packed = x.packing.filter((p) => p.done).length;
  out.push({
    id: 'packing', when: x.abroad ? 'now' : 'now', auto: true,
    state: total > 0 && packed === total ? 'done' : 'todo',
    t: total ? `준비물 ${packed}/${total} 챙김` : '준비물 목록 만들기',
    line: total ? (packed === total ? '다 챙겼어요' : '남은 것을 하나씩 체크해요') : '날씨·나라에 맞춰 넣어 드려요',
    act: { kind: 'go', to: 'packing', label: '준비물 보기' },
  });

  if (c && c.ban.length) out.push(manual('bag', 'go', '가방 점검 · 가져가면 안 되는 것 빼기', c.ban.map((b) => b.t).join(' · '), { kind: 'go', to: 'country', label: '자세히' }));
  out.push(manual('book', 'go', '가이드북 저장해 두기', '인터넷이 안 될 때도 일정·주소·급할 때 번호를 볼 수 있어요', { kind: 'go', to: 'book', label: '가이드북 보기' }));
  if (x.abroad) out.push(manual('back', 'back', HOME_QUARANTINE.t, HOME_QUARANTINE.line, { kind: 'url', href: HOME_QUARANTINE.url, label: HOME_QUARANTINE.label }));

  const order: PrepWhen[] = ['now', 'go', 'back'];
  return out.map((t, i) => ({ t, i })).sort((a, b) => order.indexOf(a.t.when) - order.indexOf(b.t.when) || a.i - b.i).map((v) => v.t);
}

export function prepProgress(list: PrepTodo[]): { done: number; total: number } {
  return { done: list.filter((t) => t.state === 'done').length, total: list.length };
}
