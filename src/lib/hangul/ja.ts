/**
 * 일본어 로마자(헵번식, 장음 부호 가능) → 한글. 국립국어원 외래어 표기법(일본어)을 따른다.
 *  - 어두의 か·た·ち행은 예사소리(가·다·자), 어중·어말은 거센소리(카·타·차)
 *  - つ는 '쓰', 촉음 っ는 받침 ㅅ, 발음 ん은 받침 ㄴ, 장음은 적지 않는다
 * 로마자로 읽히지 않는 낱말(영어 등)이 섞이면 null.
 */
import { addCoda, syl } from './compose';

type Cons = { a: string; m?: string; pal?: boolean; vow?: Partial<Record<string, string>> };
// a: 어두 초성, m: 어중 초성(없으면 a), pal: 뒤 모음이 ㅑㅠㅛ 계열
const CONS: Record<string, Cons> = {
  '': { a: 'ㅇ' }, k: { a: 'ㄱ', m: 'ㅋ' }, g: { a: 'ㄱ' }, s: { a: 'ㅅ', vow: { u: 'ㅡ' } }, z: { a: 'ㅈ', vow: { u: 'ㅡ' } },
  t: { a: 'ㄷ', m: 'ㅌ' }, d: { a: 'ㄷ', vow: { u: 'ㅡ', i: 'ㅣ' } }, n: { a: 'ㄴ' }, h: { a: 'ㅎ' }, f: { a: 'ㅎ' }, b: { a: 'ㅂ' }, p: { a: 'ㅍ' },
  m: { a: 'ㅁ' }, y: { a: 'ㅇ', pal: true }, r: { a: 'ㄹ' }, w: { a: 'ㅇ', vow: { a: 'ㅘ', o: 'ㅗ' } }, v: { a: 'ㅂ' },
  ky: { a: 'ㄱ', m: 'ㅋ', pal: true }, gy: { a: 'ㄱ', pal: true }, sh: { a: 'ㅅ', pal: true }, sy: { a: 'ㅅ', pal: true },
  j: { a: 'ㅈ' }, zy: { a: 'ㅈ' }, jy: { a: 'ㅈ' }, ch: { a: 'ㅈ', m: 'ㅊ' }, ty: { a: 'ㅈ', m: 'ㅊ' }, ts: { a: 'ㅆ', vow: { u: 'ㅡ' } },
  ny: { a: 'ㄴ', pal: true }, hy: { a: 'ㅎ', pal: true }, by: { a: 'ㅂ', pal: true }, py: { a: 'ㅍ', pal: true },
  my: { a: 'ㅁ', pal: true }, ry: { a: 'ㄹ', pal: true },
};
const PLAIN: Record<string, string> = { a: 'ㅏ', i: 'ㅣ', u: 'ㅜ', e: 'ㅔ', o: 'ㅗ' };
const PAL: Record<string, string> = { a: 'ㅑ', i: 'ㅣ', u: 'ㅠ', e: 'ㅖ', o: 'ㅛ' };
// 훈령식 철자 si·zi만 받는다. ti·tu·hu까지 받으면 영어 낱말(maritime 등)이 로마자로 읽혀 버린다
const ALIAS: Record<string, string> = { si: 'shi', zi: 'ji' };
const CONS_KEYS = Object.keys(CONS).filter(Boolean).sort((a, b) => b.length - a.length);

function strip(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** 낱말 하나 → 한글 (읽을 수 없으면 null) */
function word(w: string, wordInitial: boolean): string | null {
  let out = '', i = 0, initial = wordInitial;
  const at = (k: number) => w[k] ?? '';
  while (i < w.length) {
    const c = at(i);
    if (c === '-') { i++; initial = true; continue; }
    if (c === "'") { i++; continue; }
    // ん: n(또는 b·p·m 앞의 m) 뒤에 모음·y가 오지 않을 때
    if ((c === 'n' && !/[aiueoy]/.test(at(i + 1))) || (c === 'm' && /[bpm]/.test(at(i + 1)))) {
      if (!out) return null;
      out = addCoda(out, 'ㄴ'); i++; initial = false; continue;
    }
    // っ: 같은 자음이 겹치거나 tch
    if ((c === at(i + 1) && /[kstpgbdzfjhcmr]/.test(c) && c !== 'n') || (c === 't' && at(i + 1) === 'c' && at(i + 2) === 'h')) {
      if (!out) return null;
      out = addCoda(out, 'ㅅ'); i++; initial = false; continue;
    }
    let key = '';
    for (const k of CONS_KEYS) if (w.startsWith(k, i)) { key = k; break; }
    const v = at(i + key.length);
    if (!PLAIN[v]) return null;
    let k = key;
    const alias = ALIAS[key + v];
    if (alias) k = alias.slice(0, -1);
    const con = CONS[k];
    if (!con) return null;
    // 헵번식에 없는 소리(ti·tu·di·du·hu·wi·wu·we·yi·ye)가 나오면 일본어가 아닌 낱말로 본다
    if (((k === 't' || k === 'd') && (v === 'i' || v === 'u')) || (k === 'h' && v === 'u') || (k === 'w' && 'iue'.includes(v)) || (k === 'y' && 'ie'.includes(v))) return null;
    let vowel = con.vow?.[v] ?? (con.pal ? PAL[v] : PLAIN[v]);
    if (k === 'sh' && v === 'i') vowel = 'ㅣ';
    const onset = initial ? con.a : (con.m ?? con.a);
    out += syl(onset, vowel);
    i += key.length + 1; initial = false;
  }
  return out || null;
}

/** 'Kasuga Taisha' → '가스가 다이샤'. 낱말마다 어두 규칙을 새로 적용 */
export function jaToHangul(romaji: string): string | null {
  const words = strip(romaji).replace(/[^a-z'\- ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const out: string[] = [];
  for (const w of words) {
    const h = word(w, true);
    if (!h) return null;
    out.push(h);
  }
  return out.join(' ');
}

/** 가나를 기계로 옮긴 로마자(장음을 ou·oo·uu로 씀) → 한글 */
export function kanaRomajiToHangul(romaji: string): string | null {
  return jaToHangul(strip(romaji).replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u'));
}
