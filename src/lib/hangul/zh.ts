/**
 * 중국어 병음(성조 없이, 음절별) → 한글. 국립국어원 외래어 표기법(중국어 주음 부호와 한글 대조표).
 * ü는 'v' 또는 'ü'로 받는다. 음절을 모르면 null.
 */
import { addCoda, syl } from './compose';

const INIT: Record<string, string> = {
  b: 'ㅂ', p: 'ㅍ', m: 'ㅁ', f: 'ㅍ', d: 'ㄷ', t: 'ㅌ', n: 'ㄴ', l: 'ㄹ', g: 'ㄱ', k: 'ㅋ', h: 'ㅎ',
  j: 'ㅈ', q: 'ㅊ', x: 'ㅅ', zh: 'ㅈ', ch: 'ㅊ', sh: 'ㅅ', r: 'ㄹ', z: 'ㅉ', c: 'ㅊ', s: 'ㅆ',
};
// 운모: [모음, 받침, 뒤에 붙는 글자]
type Fin = [string, string, string];
const FIN: Record<string, Fin> = {
  a: ['ㅏ', '', ''], o: ['ㅗ', '', ''], e: ['ㅓ', '', ''], ai: ['ㅏ', '', '이'], ei: ['ㅔ', '', '이'], ao: ['ㅏ', '', '오'], ou: ['ㅓ', '', '우'],
  an: ['ㅏ', 'ㄴ', ''], en: ['ㅓ', 'ㄴ', ''], ang: ['ㅏ', 'ㅇ', ''], eng: ['ㅓ', 'ㅇ', ''], ong: ['ㅜ', 'ㅇ', ''], er: ['ㅓ', 'ㄹ', ''],
  i: ['ㅣ', '', ''], ia: ['ㅑ', '', ''], ie: ['ㅖ', '', ''], iao: ['ㅑ', '', '오'], iu: ['ㅠ', '', ''], ian: ['ㅖ', 'ㄴ', ''],
  in: ['ㅣ', 'ㄴ', ''], iang: ['ㅑ', 'ㅇ', ''], ing: ['ㅣ', 'ㅇ', ''], iong: ['ㅠ', 'ㅇ', ''],
  u: ['ㅜ', '', ''], ua: ['ㅘ', '', ''], uo: ['ㅝ', '', ''], uai: ['ㅘ', '', '이'], ui: ['ㅜ', '', '이'], uan: ['ㅘ', 'ㄴ', ''],
  un: ['ㅜ', 'ㄴ', ''], uang: ['ㅘ', 'ㅇ', ''],
  v: ['ㅟ', '', ''], ve: ['ㅞ', '', ''], van: ['ㅟ', '', '안'], vn: ['ㅟ', 'ㄴ', ''],
};
// 성모 없는 음절 (y·w로 시작)
const ZERO: Record<string, string> = {
  a: '아', o: '오', e: '어', ai: '아이', ei: '에이', ao: '아오', ou: '어우', an: '안', en: '언', ang: '앙', eng: '엉', er: '얼',
  yi: '이', ya: '야', ye: '예', yao: '야오', you: '유', yan: '옌', yin: '인', yang: '양', ying: '잉', yong: '융',
  wu: '우', wa: '와', wo: '워', wai: '와이', wei: '웨이', wan: '완', wen: '원', wang: '왕', weng: '웡',
  yu: '위', yue: '웨', yuan: '위안', yun: '윈',
};
// ㅈ·ㅊ 뒤에서는 ㅑ·ㅖ·ㅠ를 단모음으로 (jia 자, jie 제, jiu 주)
const DEPAL: Record<string, string> = { 'ㅑ': 'ㅏ', 'ㅖ': 'ㅔ', 'ㅠ': 'ㅜ', 'ㅕ': 'ㅓ', 'ㅛ': 'ㅗ' };

export function syllable(raw: string): string | null {
  const s = raw.toLowerCase().normalize('NFKD').replace(/[̀-̄̌]/g, '').replace(/ü|ü/g, 'v').replace(/[^a-z]/g, '');
  if (!s) return null;
  if (ZERO[s]) return ZERO[s];
  const ini = s.startsWith('zh') || s.startsWith('ch') || s.startsWith('sh') ? s.slice(0, 2) : s[0];
  const onset = INIT[ini];
  if (!onset) return null;
  let fin = s.slice(ini.length);
  if ('jqx'.includes(ini) && fin.startsWith('u')) fin = 'v' + fin.slice(1); // ju = jü
  if (fin === 'ue') fin = 've';
  let f = FIN[fin];
  if (!f) return null;
  if (fin === 'i' && ['zh', 'ch', 'sh', 'r', 'z', 'c', 's'].includes(ini)) f = ['ㅡ', '', ''];
  let vowel = f[0];
  if ((ini === 'j' || ini === 'q') && DEPAL[vowel]) vowel = DEPAL[vowel];
  return addCoda(syl(onset, vowel), f[1]) + f[2];
}

export function pinyinToHangul(sylls: string[]): string | null {
  let out = '';
  for (const p of sylls) {
    const h = syllable(p);
    if (h == null) return null;
    out += h;
  }
  return out || null;
}
