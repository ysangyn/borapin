/** 스페인어 → 한글 (국립국어원 외래어 표기법, 스페인어). */
import { isVowel, VOWEL, words, type Tok } from './latin';

const clean = (s: string) => s.toLowerCase().replace(/ü/g, 'w').normalize('NFD').replace(/(n)̃/g, 'ñ').replace(/[̀-ͯ]/g, '').replace(/w/g, 'ü').normalize('NFC').replace(/[^a-zñü\s\-]/g, ' ');

export function tokenizeEs(w: string): Tok[] | null {
  const t: Tok[] = [];
  let i = 0;
  const at = (k: number) => w[k] ?? '';
  const front = (k: number) => 'ei'.includes(at(k)) && at(k) !== '';
  while (i < w.length) {
    const c = at(i), n = at(i + 1);
    if (isVowel(c)) { t.push({ t: 'V', v: VOWEL[c] }); i++; continue; }
    if (c === 'ü') { t.push({ t: 'V', v: 'ㅜ' }); i++; continue; }
    if (c === 'y') {
      if (isVowel(n)) t.push({ t: 'C', on: 'ㅇ', pal: true });
      else t.push({ t: 'V', v: 'ㅣ' });
      i++; continue;
    }
    if (c === 'c' && n === 'h') { t.push({ t: 'C', on: 'ㅊ' }); i += 2; continue; }
    if (c === 'l' && n === 'l') { t.push({ t: 'C', on: 'ㅇ', pal: true, coda: 'ㄹ' }); i += 2; continue; }
    if (c === 'r' && n === 'r') { t.push({ t: 'C', on: 'ㄹ' }); i += 2; continue; }
    if (c === 'q' && n === 'u') { t.push({ t: 'C', on: 'ㅋ' }); i += 2; continue; }
    if (c === 'g' && n === 'u' && front(i + 2)) { t.push({ t: 'C', on: 'ㄱ' }); i += 2; continue; }
    if (c === 'g' && n === 'u' && isVowel(at(i + 2))) { t.push({ t: 'C', on: 'ㄱ', glide: true }); i += 2; continue; }
    if (c === 'h') { i++; continue; }
    if (c === 'x') {
      t.push({ t: 'C', on: 'ㄱ', coda: 'ㄱ', codaOnly: true }, { t: 'C', on: 'ㅅ' });
      i++; continue;
    }
    if (c === 'n') {
      const velar = (n === 'c' && !front(i + 2)) || (n === 'g' && !front(i + 2)) || n === 'q' || n === 'k';
      t.push({ t: 'C', on: 'ㄴ', coda: velar ? 'ㅇ' : 'ㄴ' }); i++; continue;
    }
    if (c === 'c') { t.push(front(i + 1) ? { t: 'C', on: 'ㅅ' } : { t: 'C', on: 'ㅋ', coda: isVowel(n) || !n ? undefined : 'ㄱ' }); i++; continue; }
    if (c === 'g') { t.push(front(i + 1) ? { t: 'C', on: 'ㅎ' } : { t: 'C', on: 'ㄱ', coda: isVowel(n) || !n || n === 'r' || n === 'l' ? undefined : 'ㄱ' }); i++; continue; }
    const M: Record<string, Tok> = {
      b: { t: 'C', on: 'ㅂ' }, d: { t: 'C', on: 'ㄷ' }, f: { t: 'C', on: 'ㅍ' }, j: { t: 'C', on: 'ㅎ' }, k: { t: 'C', on: 'ㅋ' },
      l: { t: 'C', on: 'ㄹ', coda: 'ㄹ', lat: i > 0 }, m: { t: 'C', on: 'ㅁ', coda: 'ㅁ' }, 'ñ': { t: 'C', on: 'ㄴ', pal: true },
      p: { t: 'C', on: 'ㅍ' }, r: { t: 'C', on: 'ㄹ' }, s: { t: 'C', on: 'ㅅ' }, t: { t: 'C', on: 'ㅌ' }, v: { t: 'C', on: 'ㅂ' },
      w: { t: 'C', on: 'ㅇ', glide: true }, z: { t: 'C', on: 'ㅅ' },
    };
    const m = M[c];
    if (!m) return null;
    // 겹자음은 하나로 (cc는 c 둘이 다른 소리라 그대로)
    if (c === n && c !== 'c') { i++; continue; }
    t.push(m); i++;
  }
  return t;
}

export function esToHangul(name: string): string | null {
  return words(name, clean, tokenizeEs);
}
