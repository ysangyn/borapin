/** 이탈리아어 → 한글 (국립국어원 외래어 표기법, 이탈리아어). */
import { isVowel, VOWEL, words, type Tok } from './latin';

const clean = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/[^a-z\s\-]/g, ' ');

export function tokenizeIt(w: string): Tok[] | null {
  const t: Tok[] = [];
  let i = 0;
  const at = (k: number) => w[k] ?? '';
  const front = (k: number) => at(k) === 'e' || at(k) === 'i';
  while (i < w.length) {
    let c = at(i);
    // 겹자음은 하나로 (mm·nn은 받침+첫소리)
    if (c === at(i + 1) && !isVowel(c)) {
      if (c === 'm' || c === 'n') { t.push({ t: 'C', on: c === 'm' ? 'ㅁ' : 'ㄴ', coda: c === 'm' ? 'ㅁ' : 'ㄴ', codaOnly: true }); }
      i++; c = at(i);
    }
    const n = at(i + 1);
    if (isVowel(c)) { t.push({ t: 'V', v: VOWEL[c] }); i++; continue; }
    if (c === 'c' && n === 'h') { t.push({ t: 'C', on: 'ㅋ' }); i += 2; continue; }
    if (c === 'g' && n === 'h') { t.push({ t: 'C', on: 'ㄱ' }); i += 2; continue; }
    if (c === 'g' && n === 'n') { t.push({ t: 'C', on: 'ㄴ', pal: true }); i += 2; continue; }
    if (c === 'g' && n === 'l' && at(i + 2) === 'i') { t.push({ t: 'C', on: 'ㄹ', lat: true }); i += 2; continue; }
    if (c === 's' && n === 'c' && front(i + 2)) {
      // sci + 모음은 i를 읽지 않는다 (scia 샤), sce 셰, sci 시
      if (at(i + 2) === 'i' && isVowel(at(i + 3))) { t.push({ t: 'C', on: 'ㅅ', pal: true }); i += 3; continue; }
      t.push({ t: 'C', on: 'ㅅ', pal: at(i + 2) === 'e' }); i += 2; continue;
    }
    if ((c === 'c' || c === 'g') && front(i + 1)) {
      const on = c === 'c' ? 'ㅊ' : 'ㅈ';
      if (n === 'i' && isVowel(at(i + 2))) { t.push({ t: 'C', on }); i += 2; continue; } // cia 차, gio 조
      t.push({ t: 'C', on }); i++; continue;
    }
    if (c === 'q' && n === 'u') { t.push({ t: 'C', on: 'ㅋ', glide: true }); i += 2; continue; }
    if (c === 'h') { i++; continue; }
    const M: Record<string, Tok> = {
      b: { t: 'C', on: 'ㅂ' }, c: { t: 'C', on: 'ㅋ' }, d: { t: 'C', on: 'ㄷ' }, f: { t: 'C', on: 'ㅍ' }, g: { t: 'C', on: 'ㄱ' },
      j: { t: 'C', on: 'ㅇ', pal: true }, k: { t: 'C', on: 'ㅋ' }, l: { t: 'C', on: 'ㄹ', coda: 'ㄹ', lat: i > 0 }, m: { t: 'C', on: 'ㅁ', coda: 'ㅁ' },
      n: { t: 'C', on: 'ㄴ', coda: 'ㄴ' }, p: { t: 'C', on: 'ㅍ' }, r: { t: 'C', on: 'ㄹ' }, s: { t: 'C', on: 'ㅅ' }, t: { t: 'C', on: 'ㅌ' },
      v: { t: 'C', on: 'ㅂ' }, w: { t: 'C', on: 'ㅇ', glide: true }, y: { t: 'V', v: 'ㅣ' }, z: { t: 'C', on: 'ㅊ' },
    };
    const m = M[c];
    if (!m) return null;
    t.push(m); i++;
  }
  return t;
}

export function itToHangul(name: string): string | null {
  return words(name, clean, tokenizeIt);
}
