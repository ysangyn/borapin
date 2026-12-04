/** 한글 자모를 한 글자로 묶기 (유니코드 조합식). */
const L = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const T = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

export function syl(onset: string, vowel: string, coda = ''): string {
  const l = L.indexOf(onset), v = V.indexOf(vowel), t = T.indexOf(coda);
  if (l < 0 || v < 0 || t < 0) throw new Error(`자모 ${onset}${vowel}${coda}`);
  return String.fromCharCode(0xac00 + (l * 21 + v) * 28 + t);
}

/** 마지막 글자에 받침 붙이기 (이미 받침이 있거나 한글이 아니면 그대로) */
export function addCoda(s: string, coda: string): string {
  if (!s) return s;
  const c = s.charCodeAt(s.length - 1) - 0xac00;
  if (c < 0 || c > 11171 || c % 28) return s;
  return s.slice(0, -1) + String.fromCharCode(0xac00 + c + T.indexOf(coda));
}
