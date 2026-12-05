/**
 * 로마자를 쓰는 말(스페인어·이탈리아어·말레이어)의 공통 짜 맞추기.
 * 말마다 글자를 소리 조각(자음·모음)으로 나누고, 여기서 한글 음절로 묶는다.
 *  - 자음 + 모음 → 한 음절 (pal: ㅑ·ㅖ·ㅛ·ㅠ로, glide: ㅘ·ㅞ·ㅟ·ㅝ로)
 *  - 모음이 안 따르는 자음 → 받침(coda)이 되면 받침으로, 아니면 '으'를 붙여 한 음절
 *  - lat: 어중의 l·ll이 모음 앞에 오면 앞 음절에 ㄹ 받침 (ㄹㄹ)
 */
import { addCoda, syl } from './compose';

export type Tok =
  | { t: 'V'; v: string }
  | { t: 'C'; on: string; coda?: string; pal?: boolean; glide?: boolean; lat?: boolean; silentEnd?: boolean; codaOnly?: boolean };

const PAL: Record<string, string> = { 'ㅏ': 'ㅑ', 'ㅓ': 'ㅕ', 'ㅗ': 'ㅛ', 'ㅜ': 'ㅠ', 'ㅔ': 'ㅖ', 'ㅐ': 'ㅒ' };
const GLIDE: Record<string, string> = { 'ㅏ': 'ㅘ', 'ㅔ': 'ㅞ', 'ㅣ': 'ㅟ', 'ㅓ': 'ㅝ', 'ㅗ': 'ㅝ', 'ㅜ': 'ㅜ' };
export const VOWEL: Record<string, string> = { a: 'ㅏ', e: 'ㅔ', i: 'ㅣ', o: 'ㅗ', u: 'ㅜ' };

function lastHasCoda(s: string): boolean {
  const c = s.charCodeAt(s.length - 1) - 0xac00;
  return c < 0 || c > 11171 || c % 28 !== 0;
}

export function assemble(toks: Tok[]): string | null {
  let out = '';
  for (let i = 0; i < toks.length; i++) {
    const k = toks[i];
    if (k.t === 'V') { out += syl('ㅇ', k.v); continue; }
    if (k.codaOnly) { if (out && !lastHasCoda(out) && k.coda) out = addCoda(out, k.coda); continue; }
    const nx = toks[i + 1];
    if (nx?.t === 'V') {
      if (k.lat && out && !lastHasCoda(out)) out = addCoda(out, 'ㄹ');
      let v = nx.v;
      if (k.pal) v = PAL[v] ?? v;
      if (k.glide) v = GLIDE[v] ?? v;
      out += syl(k.on, v);
      i++;
      continue;
    }
    if (k.coda && out && !lastHasCoda(out)) { out = addCoda(out, k.coda); continue; }
    if (k.silentEnd) continue;
    if (k.on === 'ㅇ' && k.pal) { out += syl('ㅇ', 'ㅣ'); continue; }
    out += syl(k.on, 'ㅡ');
  }
  return out || null;
}

/** 낱말마다 tokenize해서 띄어 쓴 한글로. 하나라도 못 읽으면 null */
export function words(name: string, clean: (s: string) => string, tokenize: (w: string) => Tok[] | null): string | null {
  const ws = clean(name).split(/[\s\-‐]+/).filter(Boolean);
  if (!ws.length) return null;
  const out: string[] = [];
  for (const w of ws) {
    const t = tokenize(w);
    const h = t && assemble(t);
    if (!h) return null;
    out.push(h);
  }
  return out.join(' ');
}

export const isVowel = (c: string | undefined) => !!c && 'aeiou'.includes(c);
