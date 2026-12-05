/**
 * 베트남어(성조 부호 포함 가능) → 한글. 국립국어원 외래어 표기법(베트남어).
 *  - 음절은 붙여 쓴다 (Hà Nội → 하노이)
 *  - nh·ch는 a 뒤 끝소리에서 '아인·아익', 그 밖에는 ㄴ·ㄱ
 *  - 어중의 l은 ㄹㄹ (Đà Lạt → 달랏)
 * 베트남어 음절로 읽히지 않으면 null.
 */
import { addCoda, syl } from './compose';

const INITIALS: [string, string][] = ([
  ['ngh', 'ㅇ'], ['ng', 'ㅇ'], ['nh', 'ㄴ'], ['ch', 'ㅉ'], ['gh', 'ㄱ'], ['gi', 'ㅈ'], ['kh', 'ㅋ'], ['ph', 'ㅍ'], ['qu', 'ㄲ'],
  ['th', 'ㅌ'], ['tr', 'ㅉ'], ['b', 'ㅂ'], ['c', 'ㄲ'], ['d', 'ㅈ'], ['đ', 'ㄷ'], ['g', 'ㄱ'], ['h', 'ㅎ'], ['k', 'ㄲ'],
  ['l', 'ㄹ'], ['m', 'ㅁ'], ['n', 'ㄴ'], ['p', 'ㅃ'], ['r', 'ㄹ'], ['s', 'ㅅ'], ['t', 'ㄸ'], ['v', 'ㅂ'], ['x', 'ㅆ'],
] as [string, string][]).sort((a, b) => b[0].length - a[0].length);
const FINALS = ['ch', 'ng', 'nh', 'c', 'm', 'n', 'p', 't'];
const CODA: Record<string, string> = { c: 'ㄱ', ch: 'ㄱ', m: 'ㅁ', n: 'ㄴ', nh: 'ㄴ', ng: 'ㅇ', p: 'ㅂ', t: 'ㅅ' };

// 모음(성조 뺀 뒤) → 모음 자모 차례
const NUC: Record<string, string[]> = {
  a: ['ㅏ'], 'ă': ['ㅏ'], 'â': ['ㅓ'], e: ['ㅐ'], 'ê': ['ㅔ'], i: ['ㅣ'], y: ['ㅣ'], o: ['ㅗ'], 'ô': ['ㅗ'], 'ơ': ['ㅓ'], u: ['ㅜ'], 'ư': ['ㅡ'],
  ia: ['ㅣ', 'ㅓ'], ya: ['ㅣ', 'ㅓ'], 'iê': ['ㅣ', 'ㅔ'], 'yê': ['ㅣ', 'ㅔ'], ua: ['ㅜ', 'ㅓ'], 'uô': ['ㅜ', 'ㅗ'], 'ưa': ['ㅡ', 'ㅓ'], 'ươ': ['ㅡ', 'ㅓ'],
  ai: ['ㅏ', 'ㅣ'], ay: ['ㅏ', 'ㅣ'], 'ăy': ['ㅏ', 'ㅣ'], ao: ['ㅏ', 'ㅗ'], au: ['ㅏ', 'ㅜ'], 'ây': ['ㅓ', 'ㅣ'], 'âu': ['ㅓ', 'ㅜ'], eo: ['ㅐ', 'ㅗ'],
  'êu': ['ㅔ', 'ㅜ'], iu: ['ㅣ', 'ㅜ'], oi: ['ㅗ', 'ㅣ'], 'ôi': ['ㅗ', 'ㅣ'], 'ơi': ['ㅓ', 'ㅣ'], ui: ['ㅜ', 'ㅣ'], 'ưi': ['ㅡ', 'ㅣ'], 'ưu': ['ㅡ', 'ㅜ'],
  oa: ['ㅗ', 'ㅏ'], 'oă': ['ㅗ', 'ㅏ'], oe: ['ㅗ', 'ㅐ'], 'uâ': ['ㅜ', 'ㅓ'], 'uê': ['ㅜ', 'ㅔ'], uy: ['ㅜ', 'ㅣ'], 'uơ': ['ㅜ', 'ㅓ'],
  'iêu': ['ㅣ', 'ㅔ', 'ㅜ'], 'yêu': ['ㅣ', 'ㅔ', 'ㅜ'], 'uôi': ['ㅜ', 'ㅗ', 'ㅣ'], 'ươi': ['ㅡ', 'ㅓ', 'ㅣ'], 'ươu': ['ㅡ', 'ㅓ', 'ㅜ'],
  oai: ['ㅗ', 'ㅏ', 'ㅣ'], oay: ['ㅗ', 'ㅏ', 'ㅣ'], 'uây': ['ㅜ', 'ㅓ', 'ㅣ'], uya: ['ㅜ', 'ㅣ', 'ㅓ'], 'uyê': ['ㅜ', 'ㅣ', 'ㅔ'],
};
const PAL: Record<string, string> = { 'ㅏ': 'ㅑ', 'ㅓ': 'ㅕ', 'ㅗ': 'ㅛ', 'ㅜ': 'ㅠ', 'ㅔ': 'ㅖ', 'ㅐ': 'ㅒ' };

/** 성조 부호만 빼고 모음 모양(â·ơ·ư…)은 둔다 */
export function stripTones(s: string): string {
  return s.normalize('NFD').replace(/[̣̀́̃̉]/g, '').normalize('NFC').toLowerCase();
}

/** 음절 하나 → [한글, 첫소리가 l인가] */
function syllable(raw: string): string | null {
  let s = raw;
  let ini = '';
  for (const [k] of INITIALS) if (s.startsWith(k) && s.length > k.length - (k === 'gi' ? 1 : 0)) { ini = k; break; }
  s = s.slice(ini.length);
  if (ini === 'gi' && (!s || !/^[aăâeêioôơuưy]/.test(s))) s = 'i' + s; // gìn → 진
  let fin = '';
  for (const f of FINALS) if (s.endsWith(f) && s.length > f.length) { fin = f; break; }
  let nuc = s.slice(0, s.length - fin.length);
  if (ini === 'qu') {
    // qu + a → 꽈, 그 밖에는 '꾸' + 나머지
    if (/^[aă]/.test(nuc)) {
      const rest = NUC[nuc];
      if (!rest) return null;
      return finish(['ㅘ', ...rest.slice(1)], 'ㄲ', fin);
    }
    const rest = NUC[nuc];
    if (!rest) return null;
    return syl('ㄲ', 'ㅜ') + finish(rest, 'ㅇ', fin);
  }
  const v = NUC[nuc];
  if (!v) return null;
  let vs = [...v];
  const onset = ini ? INITIALS.find(([k]) => k === ini)![1] : 'ㅇ';
  if (ini === 'nh' && PAL[vs[0]]) vs[0] = PAL[vs[0]];
  if (ini === 'nh' && vs[0] === 'ㅣ') vs = ['ㅣ', ...vs.slice(1)];
  return finish(vs, onset, fin);
}

function finish(vs: string[], onset: string, fin: string): string {
  // nh·ch 끝소리가 a 뒤면 '아인·아익'
  let units = [...vs];
  if ((fin === 'nh' || fin === 'ch') && units.length === 1 && units[0] === 'ㅏ') units = ['ㅏ', 'ㅣ'];
  let out = syl(onset, units[0]);
  for (const u of units.slice(1)) out += syl('ㅇ', u);
  return fin ? addCoda(out, CODA[fin]) : out;
}

/** 이름 하나(음절을 띄어 쓴 베트남어) → 붙여 쓴 한글 */
export function viToHangul(name: string): string | null {
  const sylls = stripTones(name).replace(/[-‐]/g, ' ').split(/\s+/).filter(Boolean);
  if (!sylls.length || sylls.some((x) => !/^[a-zăâđêôơư]+$/.test(x))) return null;
  let out = '';
  for (let i = 0; i < sylls.length; i++) {
    const h = syllable(sylls[i]);
    if (!h) return null;
    // 어중의 l: 앞 음절에 ㄹ 받침
    if (i > 0 && sylls[i].startsWith('l')) out = addCoda(out, 'ㄹ');
    out += h;
  }
  return out;
}
