/**
 * 장소 이름 → 한글 이름. 고유한 부분은 외래어 표기법대로 소리 나는 대로, 흔한 꼬리말은 우리말로.
 *  - 일본: 위키보이저 영어 이름('Nagoya Castle') → '나고야성'
 *  - 중국·대만: 한자 이름 + 글자별 병음('六合夜市', liu he ye shi) → '류허 야시장'
 * 확신이 없으면 null을 돌려준다 (틀린 이름을 지어내지 않게).
 */
import { jaToHangul } from './ja';
import { pinyinToHangul } from './zh';

// [영어, 우리말, 붙여 쓰기]
const JA_SUFFIX: [string, string, boolean][] = ([
  ['peace memorial park', '평화기념공원', false], ['memorial park', '기념공원', false], ['memorial hall', '기념관', false],
  ['botanical gardens', '식물원', false], ['botanical garden', '식물원', false], ['art museum', '미술관', false],
  ['shopping street', '상점가', false], ['shopping arcade', '상점가', false], ['morning market', '아침시장', false],
  ['night market', '야시장', false], ['fish market', '어시장', false], ['observation deck', '전망대', false],
  ['hot springs', '온천', false], ['hot spring', '온천', false], ['ferris wheel', '대관람차', false], ['theme park', '테마파크', false],
  ['old town', '옛 시가지', false],
  ['castle', '성', true], ['station', '역', true], ['river', '강', true], ['island', '섬', false],
  ['shrine', '신사', false], ['jinja', '신사', false], ['jingu', '신궁', false], ['temple', '절', false],
  ['gardens', '정원', false], ['garden', '정원', false], ['park', '공원', false], ['museum', '박물관', false],
  ['aquarium', '수족관', false], ['zoo', '동물원', false], ['tower', '타워', false], ['market', '시장', false],
  ['arcade', '상점가', false], ['bridge', '다리', false], ['onsen', '온천', false], ['lake', '호수', false],
  ['falls', '폭포', false], ['waterfall', '폭포', false], ['beach', '해변', false], ['pier', '부두', false],
  ['port', '항', true], ['harbor', '항구', false], ['harbour', '항구', false], ['ropeway', '로프웨이', false],
  ['observatory', '전망대', false], ['ruins', '유적', false], ['palace', '궁', false], ['gate', '문', false],
  ['street', '거리', false], ['district', '지구', false], ['plaza', '광장', false], ['square', '광장', false],
  ['stadium', '경기장', false], ['library', '도서관', false], ['university', '대학', false], ['church', '교회', false],
  ['cathedral', '대성당', false], ['valley', '계곡', false], ['gorge', '협곡', false], ['cave', '동굴', false], ['mall', '몰', false],
] as [string, string, boolean][]).sort((a, b) => b[0].split(' ').length - a[0].split(' ').length);
const JA_PREFIX: Record<string, [string, boolean]> = { mount: ['산', true], mt: ['산', true], lake: ['호', true] };
// 로마자로도 읽히는 영어 낱말
const EN_STOP = new Set(['dome', 'home', 'name', 'game', 'made', 'same', 'mine', 'nine', 'rose', 'note', 'tone', 'one', 'bone', 'kite', 'side', 'wide', 'hide', 'ride', 'nose', 'bake', 'make', 'take', 'wake', 'tape', 'hope', 'rope', 'pose', 'base', 'case', 'gate', 'date', 'kebab', 'pizza', 'bar', 'inn', 'zen']);
// 이름이 이미 그 뜻을 담고 있으면 꼬리말을 붙이지 않는다 (반쇼지 + 절 ✗)
const ALREADY: Record<string, RegExp> = {
  '절': /(ji|dera|in|kannon|do)$/, '신사': /(jinja|jingu|gu|taisha|tenmangu)$/, '정원': /en$/, '온천': /(onsen|yu)$/,
};

function words(s: string): string[] {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z'\- ]/g, ' ').trim().split(/\s+/).filter(Boolean);
}

export function jaPlaceName(name: string): string | null {
  const main = name.split(/[(（]/)[0];
  let ws = words(main);
  if (!ws.length) return null;
  let tail = '', attach = false;
  const pre = JA_PREFIX[ws[0]];
  if (pre && ws.length > 1) { [tail, attach] = pre; ws = ws.slice(1); }
  else {
    for (const [en, ko, att] of JA_SUFFIX) {
      const n = en.split(' ').length;
      if (ws.length > n && ws.slice(-n).join(' ') === en) { tail = ko; attach = att; ws = ws.slice(0, -n); break; }
    }
  }
  if (!ws.length || ws.some(w => EN_STOP.has(w))) return null;
  if (tail && ALREADY[tail]?.test(ws[ws.length - 1])) tail = '';
  const head = jaToHangul(ws.join(' '));
  if (!head) return null;
  return tail ? (attach ? head + tail : `${head} ${tail}`) : head;
}

const ZH_SUFFIX: [string[], string][] = ([
  [['國家公園', '国家公园'], '국립공원'], [['觀光夜市', '观光夜市'], '관광 야시장'], [['夜市'], '야시장'], [['老街'], '옛거리'],
  [['公園', '公园'], '공원'], [['博物館', '博物馆'], '박물관'], [['博物院'], '박물원'], [['美術館', '美术馆'], '미술관'],
  [['紀念館', '纪念馆'], '기념관'], [['紀念堂', '纪念堂'], '기념당'], [['動物園', '动物园'], '동물원'], [['植物園', '植物园'], '식물원'],
  [['水族館', '水族馆'], '수족관'], [['火車站', '火车站'], '기차역'], [['車站', '车站'], '역'], [['機場', '机场'], '공항'],
  [['海水浴場', '海水浴场'], '해수욕장'], [['海灘', '海滩'], '해변'], [['碼頭', '码头'], '부두'], [['廣場', '广场'], '광장'],
  [['大學', '大学'], '대학'], [['百貨公司', '百货公司'], '백화점'], [['市場', '市场'], '시장'], [['步行街'], '보행가'],
  [['風景區', '风景区'], '풍경구'], [['古鎮', '古镇'], '고진'], [['大橋', '大桥'], '대교'], [['教堂'], '교회'],
] as [string[], string][]).sort((a, b) => b[0][0].length - a[0][0].length);

const HAN = /^[㐀-鿿]+$/;
const ZH_HEAD_MAX = 5;
const EN_GENERIC = new Set(['night', 'market', 'road', 'rd', 'street', 'st', 'old', 'park', 'temple', 'museum', 'lake', 'mountain', 'mt', 'island', 'beach', 'bridge', 'station', 'pier', 'tower', 'garden', 'gardens', 'hall', 'the', 'of', 'and', 'lu', 'jie']);

export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}

/** 위키보이저 영어 이름이 병음(웨이드식·대만식 철자 포함)과 닮았나 */
function soundsLike(latin: string, pinyinHead: string): boolean {
  const lat = latin.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ')
    .split(/\s+/).filter(w => w && !EN_GENERIC.has(w)).join('')
    .replace(/hs/g, 'x').replace(/ts/g, 'z').replace(/tz/g, 'z').replace(/chu/g, 'zhu').replace(/iou/g, 'iu');
  if (!lat) return false;
  return editDistance(lat, pinyinHead) / Math.max(lat.length, pinyinHead.length) <= 0.35;
}

/**
 * sylls: 한자 한 글자마다 병음 하나 (pinyin-pro 결과).
 * latin: 위키보이저 영어 이름. 주면 그 이름이 한자 소리와 닮을 때만 짓는다 (상표·번역 이름 거르기).
 */
export function zhPlaceName(sylls: string[], hanzi: string, latin?: string): string | null {
  if (!HAN.test(hanzi) || sylls.length !== hanzi.length) return null;
  let cut = sylls.length, tail = '';
  for (const [forms, ko] of ZH_SUFFIX) {
    const f = forms.find(x => hanzi.endsWith(x));
    if (f && f.length < hanzi.length) { cut = hanzi.length - f.length; tail = ko; break; }
  }
  if (cut > ZH_HEAD_MAX) return null;
  if (latin != null && !soundsLike(latin, sylls.slice(0, cut).join('').replace(/v/g, 'u'))) return null;
  const head = pinyinToHangul(sylls.slice(0, cut));
  if (!head) return null;
  return tail ? `${head} ${tail}` : head;
}
