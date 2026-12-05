/**
 * 현지 이름(OSM name) → 한글 이름. 베트남어·스페인어·이탈리아어·말레이어.
 *  - 앞에 오는 꼬리말(Chợ·Museo·Piazza·Pura…)은 우리말로 바꿔 뒤에 둔다 (Chợ Bến Thành → 벤타인 시장)
 *  - 고유한 부분만 외래어 표기법대로
 *  - 고유한 부분에 보통 낱말(역사·전쟁·국립…)이나 영어가 섞이면, 너무 길면 짓지 않는다
 */
import { esToHangul } from './es';
import { itToHangul } from './it';
import { msToHangul } from './ms';
import { stripTones, viToHangul } from './vi';

export type LocalLang = 'vi' | 'es' | 'it' | 'ms';

const GENERIC: Record<LocalLang, Record<string, string>> = {
  vi: {
    'chợ đêm': '야시장', 'chợ': '시장', 'hồ': '호수', 'chùa': '사원', 'đền': '사당', 'đình': '사당', 'bảo tàng': '박물관',
    'nhà thờ lớn': '대성당', 'nhà thờ': '성당', 'cầu': '다리', 'núi': '산', 'bãi biển': '해변', 'bãi': '해변', 'công viên': '공원',
    'phố cổ': '옛 거리', 'phố đi bộ': '보행자 거리', 'phố': '거리', 'đường': '거리', 'lăng': '능', 'hoàng thành': '황성', 'thành': '성',
    'dinh': '궁', 'cung': '궁', 'thác': '폭포', 'đảo': '섬', 'hòn': '섬', 'vịnh': '만', 'hang': '동굴', 'động': '동굴', 'suối': '개울',
    'nhà hát': '극장', 'nhà cổ': '고택', 'hội quán': '회관', 'tháp': '탑', 'cửa': '문', 'đồi': '언덕', 'làng': '마을',
  },
  es: {
    museo: '박물관', iglesia: '성당', catedral: '대성당', basilica: '대성당', plaza: '광장', parque: '공원', palacio: '궁전', castillo: '성',
    mercado: '시장', playa: '해변', puerta: '문', puente: '다리', monasterio: '수도원', convento: '수도원', jardin: '정원', jardines: '정원',
    torre: '탑', calle: '거리', barrio: '지구', monte: '산', cerro: '산', lago: '호수', laguna: '석호', isla: '섬', teatro: '극장',
    fuente: '분수', mirador: '전망대', templo: '사원', estadio: '경기장', capilla: '예배당', ermita: '예배당',
  },
  it: {
    piazza: '광장', ponte: '다리', fontana: '분수', galleria: '미술관', museo: '박물관', musei: '박물관', chiesa: '성당', basilica: '대성당',
    cattedrale: '대성당', duomo: '두오모', castello: '성', palazzo: '궁전', villa: '빌라', giardino: '정원', giardini: '정원', teatro: '극장',
    torre: '탑', lago: '호수', isola: '섬', monte: '산', via: '거리', mercato: '시장', porta: '문', arco: '개선문', parco: '공원',
    campanile: '종탑', battistero: '세례당', cappella: '예배당', santuario: '성소', abbazia: '수도원', chiostro: '회랑',
  },
  ms: {
    pura: '사원', candi: '사원', masjid: '모스크', pantai: '해변', danau: '호수', gunung: '산', 'pasar malam': '야시장', pasar: '시장',
    'taman tasik': '호수 공원', taman: '공원', galeri: '미술관', galeria: '미술관', museum: '박물관', muzium: '박물관', 'air terjun': '폭포', pulau: '섬', istana: '궁전', monumen: '기념비', jalan: '거리',
    bukit: '언덕', menara: '타워', gereja: '교회', kuil: '사원', tokong: '사원', benteng: '요새', goa: '동굴', gua: '동굴', teluk: '만',
    kampung: '마을', jembatan: '다리', tugu: '기념탑',
  },
};
const CONNECT: Record<LocalLang, Set<string>> = {
  vi: new Set(),
  es: new Set(['de', 'del', 'la', 'el', 'los', 'las']),
  it: new Set(['di', 'del', 'della', 'dello', 'dei', 'degli', 'delle', 'la', 'il', 'lo', 'l', 'd', 'in', 'al', 'all', 'alla', 'sul', 'sulla']),
  ms: new Set(['di']),
};
// 고유한 부분에 이게 있으면 뜻을 옮겨야 하는 이름이라 짓지 않는다
const COMMON: Record<LocalLang, string[]> = {
  vi: ['chiến tranh', 'lịch sử', 'mỹ thuật', 'dân tộc', 'chứng tích', 'chủ tịch', 'quốc gia', 'văn hóa', 'cách mạng', 'thành phố', 'phụ nữ', 'tự nhiên', 'khoa học', 'quân đội', 'nghệ thuật', 'trung tâm'],
  es: ['nacional', 'municipal', 'arte', 'artes', 'historia', 'historico', 'historica', 'arqueologico', 'arqueologica', 'servicio', 'transportes', 'electricos', 'obrero', 'cuevas', 'baile', 'casa museo', 'universidad', 'instituto', 'ciencia', 'ciencias', 'natural', 'naturales', 'antropologia', 'arqueologia', 'moderno', 'moderna', 'contemporaneo', 'bellas', 'centro', 'cultural', 'museo', 'catedral', 'regional', 'militar', 'naval'],
  it: ['nazionale', 'storia', 'naturale', 'archeologica', 'civica', 'universita', 'istituto', 'arte', 'arti', 'moderna', 'contemporanea', 'archeologico', 'civico', 'centro', 'scienza', 'scienze', 'museo', 'reale'],
  ms: ['negara', 'nasional', 'sejarah', 'seni', 'kebangsaan', 'diraja', 'pusat', 'warisan', 'peringatan', 'pelbagai', 'barangan', 'institut', 'institusi', 'penyelidikan', 'perhutanan', 'teknologi', 'sains', 'universiti', 'perbadanan', 'kementerian', 'rusa'],
};
const EN = new Set(['houses', 'cemetery', 'planetarium', 'venice', 'protestant', 'roman', 'caves', 'building', 'institution', 'racecourse', 'little', 'india', 'buddhist', 'oriental', 'foundation', 'complex', 'ring', 'bull', 'institute', 'research', 'forest', 'deer', 'the', 'of', 'and', 'twin', 'towers', 'tower', 'museum', 'cafe', 'bar', 'hotel', 'park', 'beach', 'street', 'square', 'center', 'centre', 'mall', 'shopping', 'market', 'temple', 'church', 'bridge', 'garden', 'gardens', 'house', 'hall', 'world', 'city', 'new', 'old', 'island', 'lake', 'hill', 'view', 'bay', 'point', 'river', 'falls', 'gallery', 'national', 'memorial', 'monument', 'palace', 'castle', 'station', 'rock', 'hard']);
const EN_LOOK = /(th|sh|wh|ck|ee|oo|ow|ea)/;
// 카탈루냐어·바스크어 (스페인에 있어도 스페인어 규칙으로 읽으면 틀린다)
const CAT_EUS = /(tx|ix|ç|l·l|^carrer$|^parc$|^museu$|^sa$|^ses$|^platja$|^placa$|^palau$|^castell$|^esglesia$|^mercat$|^mendi|^kalea$|tz)/;
const TO: Record<LocalLang, (s: string) => string | null> = { vi: viToHangul, es: esToHangul, it: itToHangul, ms: msToHangul };
const MAX_WORDS: Record<LocalLang, number> = { vi: 3, es: 3, it: 3, ms: 3 };
const SCRIPT: Record<LocalLang, RegExp> = {
  vi: /^[a-zA-Zà-ỹÀ-ỸđĐăĂâÂêÊôÔơƠưƯ\s\-'’]+$/,
  es: /^[a-zA-ZáéíóúüñÁÉÍÓÚÜÑçÇ·\s\-'’./–—]+$/,
  it: /^[a-zA-Zàèéìíòóùú\s\-'’./–—]+$/,
  ms: /^[a-zA-Z\s\-'’./–—]+$/,
};

const norm = (lang: LocalLang, s: string) =>
  lang === 'vi' ? stripTones(s) : s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');

export function localPlaceName(lang: LocalLang, name: string): string | null {
  const raw = name.trim();
  if (!raw || !SCRIPT[lang].test(raw)) return null;
  // 두 말로 쓴 이름 (Churburg - Castel Coira, A / B)
  if (/\s[-–—]\s|\//.test(raw)) return null;
  // 이탈리아어·스페인어 'S. Zaccaria' = San Zaccaria
  const exp = lang === 'it' || lang === 'es' ? raw.replace(/(^|\s)S\.\s*/g, '$1San ').replace(/(^|\s)Sta\.\s*/g, '$1Santa ') : raw;
  let ws = exp.replace(/[’']/g, ' ').replace(/-/g, ' ').replace(/\./g, ' ').split(/\s+/).filter(Boolean);
  if (ws.some((w) => w.length === 1)) return null;
  const low = () => ws.map((w) => norm(lang, w));
  // 앞 꼬리말 (긴 것부터)
  let tail = '';
  const keys = Object.keys(GENERIC[lang]).sort((a, b) => b.split(' ').length - a.split(' ').length);
  for (const k of keys) {
    const n = k.split(' ').length;
    if (ws.length > n && low().slice(0, n).join(' ') === norm(lang, k)) { tail = GENERIC[lang][k]; ws = ws.slice(n); break; }
  }
  while (ws.length > 1 && CONNECT[lang].has(norm(lang, ws[0]))) ws = ws.slice(1);
  const l = low();
  if (!ws.length || ws.length > MAX_WORDS[lang] + (tail ? 0 : 1)) return null;
  const joined = l.join(' ');
  if (COMMON[lang].some((c) => ` ${joined} `.includes(` ${norm(lang, c)} `))) return null;
  if (lang !== 'vi' && l.some((w) => EN.has(w) || EN_LOOK.test(w))) return null;
  if (lang === 'es' && low().some((w) => CAT_EUS.test(w))) return null;
  if (l.some((w) => CONNECT[lang].has(w))) return null; // 가운데 de·di가 남으면 뜻 있는 구절
  const head = TO[lang](ws.join(' '));
  if (!head) return null;
  return tail ? `${head} ${tail}` : head;
}
