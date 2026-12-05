import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viToHangul } from '../../src/lib/hangul/vi';
import { esToHangul } from '../../src/lib/hangul/es';
import { itToHangul } from '../../src/lib/hangul/it';
import { msToHangul } from '../../src/lib/hangul/ms';
import { localPlaceName } from '../../src/lib/hangul/local';

// 국립국어원 외래어 표기법(베트남어) — 음절은 붙여 쓰고, 어중 l은 ㄹㄹ, nh·ch는 a 뒤에서 '아인·아익'
const VI: [string, string][] = [
  ['Hà Nội', '하노이'], ['Hồ Chí Minh', '호찌민'], ['Đà Nẵng', '다낭'], ['Huế', '후에'], ['Nha Trang', '냐짱'],
  ['Hội An', '호이안'], ['Phú Quốc', '푸꾸옥'], ['Đà Lạt', '달랏'], ['Quảng Ninh', '꽝닌'], ['Thanh Hóa', '타인호아'],
  ['Bến Thành', '벤타인'], ['Hoàn Kiếm', '호안끼엠'], ['Mỹ Tho', '미토'], ['Cần Thơ', '껀터'], ['Vũng Tàu', '붕따우'],
  ['Hải Phòng', '하이퐁'], ['Ninh Bình', '닌빈'], ['Trưng', '쯩'], ['Quy Nhơn', '꾸이년'],
];
for (const [src, ko] of VI) test(`베트남어 ${src} → ${ko}`, () => assert.equal(viToHangul(src), ko));

// 스페인어
const ES: [string, string][] = [
  ['Madrid', '마드리드'], ['Barcelona', '바르셀로나'], ['Sevilla', '세비야'], ['Granada', '그라나다'], ['Toledo', '톨레도'],
  ['Córdoba', '코르도바'], ['Málaga', '말라가'], ['Valencia', '발렌시아'], ['Segovia', '세고비아'], ['Salamanca', '살라망카'],
  ['Bilbao', '빌바오'], ['Zaragoza', '사라고사'], ['Ibiza', '이비사'], ['Mallorca', '마요르카'], ['Alhambra', '알람브라'],
  ['Guadalajara', '과달라하라'], ['Oaxaca', '오악사카'], ['México', '멕시코'], ['Buenos Aires', '부에노스 아이레스'],
  ['Mendoza', '멘도사'], ['Santiago', '산티아고'], ['Valparaíso', '발파라이소'], ['Cusco', '쿠스코'], ['Machu Picchu', '마추 픽추'],
  ['Sagrada Familia', '사그라다 파밀리아'], ['Güell', '구엘'], ['Prado', '프라도'], ['Retiro', '레티로'], ['Mayor', '마요르'],
  ['Cádiz', '카디스'], ['Alcázar', '알카사르'], ['Gaudí', '가우디'], ['España', '에스파냐'], ['Puebla', '푸에블라'],
];
for (const [src, ko] of ES) test(`스페인어 ${src} → ${ko}`, () => assert.equal(esToHangul(src), ko));

// 이탈리아어
const IT: [string, string][] = [
  ['Firenze', '피렌체'], ['Venezia', '베네치아'], ['Milano', '밀라노'], ['Roma', '로마'], ['Napoli', '나폴리'],
  ['Colosseo', '콜로세오'], ['Pisa', '피사'], ['Siena', '시에나'], ['Verona', '베로나'], ['Bologna', '볼로냐'],
  ['Cinque Terre', '친퀘 테레'], ['Amalfi', '아말피'], ['Sorrento', '소렌토'], ['Pompei', '폼페이'], ['Capri', '카프리'],
  ['Torino', '토리노'], ['Genova', '제노바'], ['Vecchio', '베키오'], ['Uffizi', '우피치'], ['Trevi', '트레비'],
  ['Duomo', '두오모'], ['Navona', '나보나'], ['Borghese', '보르게세'], ['Vaticano', '바티카노'], ['Sforzesco', '스포르체스코'],
  ['Puglia', '풀리아'], ['Giorgio', '조르조'],
];
for (const [src, ko] of IT) test(`이탈리아어 ${src} → ${ko}`, () => assert.equal(itToHangul(src), ko));

// 말레이·인도네시아어
const MS: [string, string][] = [
  ['Bali', '발리'], ['Kuta', '쿠타'], ['Ubud', '우붓'], ['Jakarta', '자카르타'], ['Bandung', '반둥'], ['Denpasar', '덴파사르'],
  ['Uluwatu', '울루와투'], ['Tanah Lot', '타나 롯'], ['Kuala Lumpur', '쿠알라 룸푸르'], ['Penang', '페낭'], ['Langkawi', '랑카위'],
  ['Putrajaya', '푸트라자야'], ['Seminyak', '세미냑'], ['Borobudur', '보로부두르'], ['Lombok', '롬복'], ['Komodo', '코모도'],
];
for (const [src, ko] of MS) test(`말레이·인도네시아어 ${src} → ${ko}`, () => assert.equal(msToHangul(src), ko));

test('현지 이름 → 한글: 꼬리말(앞에 오는 것)은 우리말로 뒤에', () => {
  assert.equal(localPlaceName('vi', 'Chợ Bến Thành'), '벤타인 시장');
  assert.equal(localPlaceName('vi', 'Hồ Hoàn Kiếm'), '호안끼엠 호수');
  assert.equal(localPlaceName('es', 'Plaza Mayor'), '마요르 광장');
  assert.equal(localPlaceName('es', 'Parque del Retiro'), '레티로 공원');
  assert.equal(localPlaceName('es', 'Museo del Prado'), '프라도 박물관');
  assert.equal(localPlaceName('it', 'Fontana di Trevi'), '트레비 분수');
  assert.equal(localPlaceName('it', 'Ponte Vecchio'), '베키오 다리');
  assert.equal(localPlaceName('it', 'Galleria degli Uffizi'), '우피치 미술관');
  assert.equal(localPlaceName('it', 'Castello Sforzesco'), '스포르체스코 성');
  assert.equal(localPlaceName('ms', 'Pura Tanah Lot'), '타나 롯 사원');
  assert.equal(localPlaceName('ms', 'Pantai Kuta'), '쿠타 해변');
  assert.equal(localPlaceName('es', 'Sagrada Família'), '사그라다 파밀리아');
});

test('현지 이름 → 한글: 확신 없으면 짓지 않는다', () => {
  // 고유 부분에 보통 낱말(전쟁·인류학·역사)이 섞이면
  assert.equal(localPlaceName('vi', 'Bảo tàng Chứng tích Chiến tranh'), null);
  assert.equal(localPlaceName('es', 'Museo Nacional de Antropología'), null);
  assert.equal(localPlaceName('it', 'Museo di Storia Naturale'), null);
  // 영어 이름
  assert.equal(localPlaceName('ms', 'Petronas Twin Towers'), null);
  assert.equal(localPlaceName('es', 'Hard Rock Cafe'), null);
  // 그 말 글자가 아닌 것
  assert.equal(localPlaceName('vi', 'วัดพระแก้ว'), null);
});

test('현지 이름 → 한글: 훑어보다 나온 엉터리 막기 (12-05)', () => {
  // 카탈루냐어·바스크어
  assert.equal(localPlaceName('es', 'Carrer Petritxol'), null);
  assert.equal(localPlaceName('es', 'Museu sa Bassa Blanca'), null);
  assert.equal(localPlaceName('es', 'Parc Diagonal Mar'), null);
  // 보통 낱말 (고고학·교통·여러 물건·기념·연구소)
  assert.equal(localPlaceName('es', 'Museo Arqueológico de Sevilla'), null);
  assert.equal(localPlaceName('es', 'Museo de Servicio Transportes Electricos'), null);
  assert.equal(localPlaceName('ms', 'Pasar Pelbagai Barangan Gadong'), null);
  assert.equal(localPlaceName('ms', 'Tugu Peringatan Bom Bali'), null);
  assert.equal(localPlaceName('ms', 'Institut Penyelidikan Perhutanan Malaysia'), null);
  // 붙임표로 이은 이름도 낱말 수를 센다
  assert.equal(localPlaceName('es', 'Casa-Museo Federico García Lorca'), null);
  // 두 말로 쓴 이름, 따옴표로 끊긴 한 글자
  assert.equal(localPlaceName('it', 'Churburg - Castel Coira'), null);
  assert.equal(localPlaceName('it', 'Hofburg / Palazzo Vescovile'), null);
  assert.equal(localPlaceName('es', "Q'enqo"), null);
  // 그래도 되는 것
  assert.equal(localPlaceName('ms', 'Taman Tasik Titiwangsa'), '티티왕사 호수 공원');
  assert.equal(localPlaceName('vi', 'Nhà cổ Đức An'), '득안 고택');
});

test('현지 이름 → 한글: 두 번째 훑기 (12-05)', () => {
  assert.equal(localPlaceName('it', 'S. Giovanni in Bragora'), null); // 가운데 in이 남으면 짓지 않음
  assert.equal(localPlaceName('it', 'S. Zaccaria'), '산 차카리아');
  assert.equal(localPlaceName('it', 'Roman Houses'), null);
  assert.equal(localPlaceName('it', 'San Michele Cemetery'), null);
  assert.equal(localPlaceName('it', 'Venice Lido Planetarium'), null);
  assert.equal(localPlaceName('vi', 'Hội quán Phúc Kiến'), '푹끼엔 회관');
});
