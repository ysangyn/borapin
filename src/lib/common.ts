import data from '../data/common.json';
import faqData from '../data/faq.json';

/**
 * 해외여행 공통 준비 (src/data/common.json): 트래블카드 · 현금 환전 · 로밍/eSIM.
 * 나라와 상관없이 같은 내용이라 나라별 준비(prep.json)와 따로 둔다. 각 회사 공식 안내와 대조한 것만 넣고,
 * 요금·한도·횟수 숫자는 넣지 않는다 — 바뀌기 쉬워서 화면엔 기준 달과 공식 링크를 같이 보여 준다.
 * 준비 탭 '자주 묻는 것'에 보여 줄 여행 상식(faq.json) 고르기도 여기서.
 */
export interface CommonLink { n: string; d: string; url: string; tel?: string }
export interface CommonSection { id: string; t: string; lead: string; tips: string[]; links: CommonLink[] }
export interface CommonData { at: string; sections: CommonSection[]; faq: { abroad: string[]; home: string[] } }
export interface Faq { id: string; a: string; lines: string[]; ex: string; link?: { label: string; href: string } }

export const COMMON = data as unknown as CommonData;

const HTTPS = /^https:\/\/[^\s]+$/;
const TEL = /^\+\d[\d-]{8,}$/;
// 가격·한도 숫자: 돈(700달러·US$3·29,000원), 비율(2%), 횟수(5회), 데이터 양(1GB)
const NUMBER = /(\d[\d,.]*\s*(만|천)?\s*(원|엔|달러|불|바트|동|위안|유로|페소|링깃))|((US|NT|HK)?\$|￥|€)\s*\d|\d\s*%|\d\s*(회|번)|\d\s*(GB|MB|기가|메가)/i;

/** 틀 검사: 빠진 칸·https 링크·기준 달·가격 숫자·겹친 이름. 문제를 글로 돌려준다 (없으면 []) */
export function commonProblems(d: CommonData): string[] {
  const p: string[] = [];
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.at ?? '')) p.push('at은 YYYY-MM');
  const seen = new Set<string>();
  for (const s of d.sections ?? []) {
    const need = (ok: unknown, msg: string) => { if (!ok) p.push(`${s.id}: ${msg}`); };
    need(!seen.has(s.id), '묶음 이름(id)이 겹쳐요');
    seen.add(s.id);
    need(s.t && s.lead, '제목·설명');
    need((s.tips?.length ?? 0) >= 2, '알아 둘 것 두 줄 이상');
    need((s.links?.length ?? 0) >= 1, '공식 링크 한 개 이상');
    for (const l of s.links ?? []) {
      need(l.n && l.d && HTTPS.test(l.url ?? ''), `'${l.n}' 공식 링크는 https`);
      need(!l.tel || TEL.test(l.tel), `'${l.n}' 전화는 +국가번호부터`);
    }
    for (const t of [s.t, s.lead, ...(s.tips ?? []), ...(s.links ?? []).flatMap((l) => [l.n, l.d])].filter(Boolean)) {
      if (NUMBER.test(t)) p.push(`${s.id}: 가격 숫자가 있어요 — "${t.slice(0, 30)}"`);
      if (t.length > 160) p.push(`${s.id}: 글이 너무 길어요 — "${t.slice(0, 30)}"`);
    }
  }
  if (!(d.sections?.length)) p.push('묶음이 없어요');
  return p;
}

/** 링크 검사(scripts/prep-check.ts --links)용: 겹치지 않는 주소들 */
export const commonLinks = (d: CommonData): string[] => [...new Set(d.sections.flatMap((s) => s.links.map((l) => l.url)))];

const FAQ_BY_ID = new Map((faqData as unknown as { faq: Faq[] }).faq.map((f) => [f.id, f]));

/** 준비 탭에 보여 줄 여행 상식. 해외는 짐·공항·급할 때, 국내는 신분증·날씨·표 (환전·카드·로밍은 공통 준비 카드가 다룸) */
export function prepFaq(abroad: boolean): Faq[] {
  return (abroad ? COMMON.faq.abroad : COMMON.faq.home).map((id) => FAQ_BY_ID.get(id)).filter((f): f is Faq => !!f);
}
