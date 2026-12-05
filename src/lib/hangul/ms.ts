/** 말레이어·인도네시아어 → 한글 (국립국어원 외래어 표기법, 말레이인도네시아어). e는 '에'로 적는다 (흔히 쓰는 표기). */
import { isVowel, VOWEL, words, type Tok } from './latin';

const clean = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z\s\-]/g, ' ');

export function tokenizeMs(w: string): Tok[] | null {
  const t: Tok[] = [];
  let i = 0;
  const at = (k: number) => w[k] ?? '';
  while (i < w.length) {
    const c = at(i), n = at(i + 1);
    if (isVowel(c)) { t.push({ t: 'V', v: VOWEL[c] }); i++; continue; }
    const nn = at(i + 2);
    if (c === 'n' && n === 'g') {
      // ng: 받침 ㅇ (모음 앞이면 받침 ㅇ + 'ㅇ'으로 시작하는 음절)
      t.push({ t: 'C', on: 'ㅇ', coda: 'ㅇ', codaOnly: true });
      i += 2; continue;
    }
    if (c === 'n' && n === 'y' && isVowel(nn)) { t.push({ t: 'C', on: 'ㄴ', pal: true }); i += 2; continue; }
    if (c === 's' && n === 'y' && isVowel(nn)) { t.push({ t: 'C', on: 'ㅅ', pal: true }); i += 2; continue; }
    if (c === 'k' && n === 'h') { t.push({ t: 'C', on: 'ㅋ' }); i += 2; continue; }
    // 터지는 소리: 모음 앞이면 첫소리, 끝이나 다른 자음 앞이면 받침 (l·r 앞에서는 '으')
    const stop: Record<string, [string, string]> = { k: ['ㅋ', 'ㄱ'], g: ['ㄱ', 'ㄱ'], p: ['ㅍ', 'ㅂ'], b: ['ㅂ', 'ㅂ'], t: ['ㅌ', 'ㅅ'], d: ['ㄷ', 'ㅅ'] };
    if (stop[c]) {
      const [on, coda] = stop[c];
      const cluster = n === 'l' || n === 'r';
      t.push(cluster ? { t: 'C', on } : { t: 'C', on, coda });
      i++; continue;
    }
    if (c === 'h') { t.push(isVowel(n) ? { t: 'C', on: 'ㅎ' } : { t: 'C', on: 'ㅎ', silentEnd: true }); i++; continue; }
    const M: Record<string, Tok> = {
      c: { t: 'C', on: 'ㅊ' }, f: { t: 'C', on: 'ㅍ' }, j: { t: 'C', on: 'ㅈ' }, l: { t: 'C', on: 'ㄹ', coda: 'ㄹ', lat: i > 0 },
      m: { t: 'C', on: 'ㅁ', coda: 'ㅁ' }, n: { t: 'C', on: 'ㄴ', coda: 'ㄴ' }, q: { t: 'C', on: 'ㅋ' }, r: { t: 'C', on: 'ㄹ' },
      s: { t: 'C', on: 'ㅅ' }, v: { t: 'C', on: 'ㅂ' }, w: { t: 'C', on: 'ㅇ', glide: true }, y: { t: 'C', on: 'ㅇ', pal: true }, z: { t: 'C', on: 'ㅈ' },
    };
    const m = M[c];
    if (!m) return null;
    if (c === n) { i++; continue; }
    t.push(m); i++;
  }
  return t;
}

export function msToHangul(name: string): string | null {
  return words(name, clean, tokenizeMs);
}
