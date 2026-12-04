import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jaToHangul, kanaRomajiToHangul } from '../../src/lib/hangul/ja';
import { pinyinToHangul } from '../../src/lib/hangul/zh';
import { jaPlaceName, zhPlaceName } from '../../src/lib/hangul/names';

// 국립국어원 외래어 표기법(일본어) 예
const JA: [string, string][] = [
  ['Tōkyō', '도쿄'], ['Kyōto', '교토'], ['Ōsaka', '오사카'], ['Nagoya', '나고야'], ['Hokkaidō', '홋카이도'],
  ['Sapporo', '삿포로'], ['Kōbe', '고베'], ['Beppu', '벳푸'], ['Nikkō', '닛코'], ['Chūbu', '주부'],
  ['Kyūshū', '규슈'], ['Atsuta', '아쓰타'], ['Tsukiji', '쓰키지'], ['Shinjuku', '신주쿠'], ['Namba', '난바'],
  ['Ōsu', '오스'], ['Tōshōdai-ji', '도쇼다이지'], ['Kōfuku-ji', '고후쿠지'], ['Dōtonbori', '도톤보리'],
  ['Sannomiya', '산노미야'], ['Shin-Ōsaka', '신오사카'], ['Kinkaku-ji', '긴카쿠지'], ['Tenjin', '덴진'],
  ['Gion', '기온'], ['Kasuga Taisha', '가스가 다이샤'], ['Kiyomizu-dera', '기요미즈데라'], ['Arashiyama', '아라시야마'],
  ['Hakodate', '하코다테'], ['Fukuoka', '후쿠오카'], ['Chatan', '자탄'], ['Matcha', '맛차'],
];
for (const [ro, ko] of JA) test(`일본어 ${ro} → ${ko}`, () => assert.equal(jaToHangul(ro), ko));

test('일본어: 로마자가 아니면(영어 낱말) null', () => {
  assert.equal(jaToHangul('Port'), null);
  assert.equal(jaToHangul('Dream'), null);
});

test('가나에서 온 로마자(장음을 ou·oo로 씀)도 같은 결과', () => {
  assert.equal(kanaRomajiToHangul('toudaiji'), '도다이지');
  assert.equal(kanaRomajiToHangul("shin'oosaka"), '신오사카');
  assert.equal(kanaRomajiToHangul('hokkaidou'), '홋카이도');
});

// 국립국어원 외래어 표기법(중국어) 예
const ZH: [string, string][] = [
  ['bei jing', '베이징'], ['shang hai', '상하이'], ['qing dao', '칭다오'], ['guang zhou', '광저우'], ['chong qing', '충칭'],
  ['hang zhou', '항저우'], ['su zhou', '쑤저우'], ['shen zhen', '선전'], ['xia men', '샤먼'], ['cheng du', '청두'],
  ['tian jin', '톈진'], ['gui lin', '구이린'], ['ha er bin', '하얼빈'], ['li jiang', '리장'], ['gao xiong', '가오슝'],
  ['tai zhong', '타이중'], ['hua lian', '화롄'], ['jiu fen', '주펀'], ['dan shui', '단수이'], ['shi lin', '스린'],
  ['xi men ding', '시먼딩'], ['long shan', '룽산'], ['yu yuan', '위위안'], ['wai tan', '와이탄'], ['zhan qiao', '잔차오'],
  ['ba da guan', '바다관'], ['lu xun', '루쉰'], ['mao ze dong', '마오쩌둥'], ['zhang jia jie', '장자제'], ['lv dao', '뤼다오'],
  ['xue', '쉐'], ['yue', '웨'], ['wei', '웨이'], ['wen', '원'], ['you', '유'], ['er', '얼'], ['zi', '쯔'], ['ci', '츠'], ['si', '쓰'],
  ['ri', '르'], ['chun', '춘'], ['shuo', '숴'], ['nian', '녠'], ['die', '뎨'], ['xiong', '슝'], ['jiong', '중'],
];
for (const [py, ko] of ZH) test(`중국어 ${py} → ${ko}`, () => assert.equal(pinyinToHangul(py.split(' ')), ko));

test('중국어 이름: 고유한 부분은 소리대로, 흔한 꼬리말은 우리말로', () => {
  assert.equal(zhPlaceName(['liu', 'he', 'ye', 'shi'], '六合夜市'), '류허 야시장');
  assert.equal(zhPlaceName(['zhong', 'shan', 'gong', 'yuan'], '中山公園'), '중산 공원');
  assert.equal(zhPlaceName(['jiu', 'fen', 'lao', 'jie'], '九份老街'), '주펀 옛거리');
  assert.equal(zhPlaceName(['long', 'shan', 'si'], '龍山寺'), '룽산쓰');
});

test('일본 장소 이름: 영어 꼬리말은 우리말로, 나머지는 로마자 표기', () => {
  assert.equal(jaPlaceName('Nagoya Castle'), '나고야성');
  assert.equal(jaPlaceName('Atsuta Shrine'), '아쓰타 신사');
  assert.equal(jaPlaceName('Shirotori Garden'), '시로토리 정원');
  assert.equal(jaPlaceName('Ōsu Shopping Arcade'), '오스 상점가');
  assert.equal(jaPlaceName('Hakodate Morning Market'), '하코다테 아침시장');
  assert.equal(jaPlaceName('Mount Hakodate'), '하코다테산');
  assert.equal(jaPlaceName('Tōdai-ji'), '도다이지');
  assert.equal(jaPlaceName('Nagoya Castle (名古屋城 Nagoya-jō)'), '나고야성');
});

test('일본 장소 이름: 영어 낱말이 남으면 만들지 않는다', () => {
  assert.equal(jaPlaceName('Museum of Northern Peoples'), null);
  assert.equal(jaPlaceName('Dream Mall'), null);
});

test('영어 낱말을 로마자로 잘못 읽지 않는다 (훈령식 ti·tu·hu는 받지 않음)', () => {
  assert.equal(jaPlaceName('Kobe Maritime Museum'), null);
  assert.equal(jaPlaceName('Dome'), null);
});

test('이름에 이미 절·신사·정원 뜻이 있으면 꼬리말을 겹쳐 쓰지 않는다', () => {
  assert.equal(jaPlaceName('Banshō-ji Temple'), '반쇼지');
  assert.equal(jaPlaceName('Yoshikien Garden'), '요시키엔');
  assert.equal(jaPlaceName('Heian Jingu Shrine'), '헤이안 진구');
});

test('중국어: 위키보이저 이름이 그 한자의 소리와 닮을 때만 짓는다', () => {
  assert.equal(zhPlaceName(['liu', 'he', 'ye', 'shi'], '六合夜市', 'Liouhe Night Market'), '류허 야시장');
  assert.equal(zhPlaceName(['yun', 'xiao', 'lu'], '云霄路', 'Yunxiao Road'), '윈샤오루');
  assert.equal(zhPlaceName(['mao', 'yan', 'de', 'qiao'], '冒煙的喬', 'Smokey Joes'), null);
  assert.equal(zhPlaceName(['meng', 'shi', 'dai', 'gou', 'wu', 'zhong', 'xin'], '夢時代購物中心', 'Dream Mall'), null);
});

test('중국어: 고유한 부분이 다섯 글자를 넘으면(기관 이름) 짓지 않는다', () => {
  const h = '上海城市规划展示馆';
  assert.equal(zhPlaceName(['shang', 'hai', 'cheng', 'shi', 'gui', 'hua', 'zhan', 'shi', 'guan'], h, 'Shanghai Chengshi Guihua Zhanshiguan'), null);
});
