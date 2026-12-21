import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBookingText, parseFlightText, parseStayText, findDates, joinPdfLines, baggageLink, airlineOf } from '../../src/lib/bookingText';

const REF = '2026-12-23';

// 대한항공식 한글 전자항공권 (이름·항공권 번호·여권번호가 섞여 있음)
const KO_TICKET = `전자항공권 발행확인서
승객 성명 YUN/YOUNGSANG MR
항공권 번호 1802345678901
예약번호 ABC2DE
여권번호 M12345678
여정
편명 KE0691 출발 인천 (ICN) 2026년 12월 23일(수) 08:10 도착 타이베이 타오위안 (TPE) 2026년 12월 23일(수) 10:00
편명 KE0692 출발 타이베이 타오위안 (TPE) 2026년 12월 26일(토) 11:30 도착 인천 (ICN) 2026년 12월 26일(토) 15:05
수하물 1PC 무료`;

// 영문 표 모양 (날짜가 편명 앞에, 해가 없음)
const EN_TICKET = `ELECTRONIC TICKET ITINERARY/RECEIPT
NAME: LEE/BORA MS
TICKET NUMBER: 297 2345678901
BOOKING REFERENCE: X7Y8Z9
DATE FLIGHT FROM TO DEPART ARRIVE
23DEC CI 161 SEOUL INCHEON ICN TAIPEI TAOYUAN TPE 09:00 10:40
26DEC CI 160 TAIPEI TAOYUAN TPE SEOUL INCHEON ICN 11:50 15:20`;

const AGODA = `Booking confirmation
Booking ID 1234567890
Hotel Name: Hotel Resonance Taipei, Tapestry Collection by Hilton
Address: No. 7, Section 2, Zhongshan North Road, Zhongshan District, Taipei, Taiwan, 10449
Check-in: Wednesday, December 23, 2026 (from 3:00 PM)
Check-out: Saturday, December 26, 2026 (until 11:00 AM)
Lead guest: YUN YOUNGSANG
Payment: Visa ending 1234`;

const KO_STAY = `예약 확인서
숙소명 시티즌M 타이베이 노스 게이트
주소 臺北市中正區忠孝西路一段3號
체크인 2026년 12월 23일 (수) 15:00 이후
체크아웃 2026년 12월 26일 (토) 11:00 이전
예약번호 2026122312345
투숙객 윤영상
연락처 010-1234-5678`;

const BOOKING_COM = `citizenM Taipei North Gate
Confirmation number: 4123.456.789
PIN code: 4321
Check-in Wednesday 23 December 2026 from 15:00 until 23:00
Check-out Saturday 26 December 2026 until 11:00
Address: No. 3, Sec. 1, Zhongxiao W. Rd., Zhongzheng Dist., Taipei, 100, Taiwan`;

test('날짜: 여러 모양을 같은 YYYY-MM-DD로 (해가 없으면 여행 날 근처로)', () => {
  const ymd = (s: string) => findDates(s, REF).map((d) => d.ymd);
  assert.deepEqual(ymd('2026년 12월 23일'), ['2026-12-23']);
  assert.deepEqual(ymd('2026.12.23 / 2026-12-24 / 2026/12/25'), ['2026-12-23', '2026-12-24', '2026-12-25']);
  assert.deepEqual(ymd('23DEC26 23DEC 23 Dec 2026'), ['2026-12-23', '2026-12-23', '2026-12-23']);
  assert.deepEqual(ymd('December 23, 2026 · Wednesday 23 December 2026'), ['2026-12-23', '2026-12-23']);
  assert.deepEqual(ymd('12월 26일'), ['2026-12-26']);
  // 여행이 12월이면 '1월 2일'은 다음 해
  assert.deepEqual(ymd('02JAN'), ['2027-01-02']);
  // 23DEC 다음 시각 09:00을 해(09)로 먹지 않는다
  assert.deepEqual(ymd('23DEC 09:00'), ['2026-12-23']);
  // 없는 날은 버린다
  assert.deepEqual(ymd('2026년 2월 30일'), []);
});

test('한글 전자항공권: 편명·구간·출발·도착·예약번호', () => {
  const r = parseFlightText(KO_TICKET, REF);
  assert.equal(r.length, 2);
  assert.deepEqual(r.map((b) => [b.title, b.date, b.time, b.end, b.endTime, b.code]), [
    ['KE691 인천→타오위안', '2026-12-23', '08:10', '2026-12-23', '10:00', 'ABC2DE'],
    ['KE692 타오위안→인천', '2026-12-26', '11:30', '2026-12-26', '15:05', 'ABC2DE'],
  ]);
});

test('영문 표: 날짜가 편명 앞에 있어도, 다음 줄 날짜를 도착일로 잘못 잡지 않음', () => {
  const r = parseFlightText(EN_TICKET, REF);
  assert.deepEqual(r.map((b) => [b.title, b.date, b.time, b.end, b.endTime, b.code]), [
    ['CI161 인천→타오위안', '2026-12-23', '09:00', '2026-12-23', '10:40', 'X7Y8Z9'],
    ['CI160 타오위안→인천', '2026-12-26', '11:50', '2026-12-26', '15:20', 'X7Y8Z9'],
  ]);
});

test('밤 비행: 도착 날짜가 없고 도착 시각이 더 이르면 다음 날 도착', () => {
  const r = parseFlightText('Booking ref: QWE123\nVJ 963 ICN SGN 23DEC26 22:30 01:55', REF);
  assert.equal(r[0].title, 'VJ963 인천→호찌민');
  assert.equal(r[0].end, '2026-12-24');
});

test('같은 편이 두 번 적혀도 하나로', () => {
  const r = parseFlightText(`${KO_TICKET}\n요약: KE0691 2026년 12월 23일 08:10`, REF);
  assert.equal(r.filter((b) => b.title.startsWith('KE691')).length, 1);
});

test('개인정보는 뽑지 않는다: 이름·항공권 번호·여권번호·전화·카드', () => {
  const all = JSON.stringify([readBookingText(KO_TICKET, REF), readBookingText(EN_TICKET, REF), readBookingText(AGODA, REF), readBookingText(KO_STAY, REF), readBookingText(BOOKING_COM, REF)]);
  for (const bad of ['YUN', 'YOUNGSANG', 'LEE/BORA', '윤영상', '1802345678901', '2345678901', 'M12345678', '010-1234', '4321', 'Visa']) {
    assert.ok(!all.includes(bad), `${bad} 가 결과에 들어갔어요`);
  }
});

test('예약번호 자리에 항공권 번호(13자리)가 오면 버린다', () => {
  const r = parseFlightText('예약번호 1802345678901\nKE0691 ICN TPE 2026-12-23 08:10 10:00', REF);
  assert.equal(r[0].code, '');
});

test('아고다식 영문 숙소: 이름·주소·체크인·체크아웃(오후 3시)·예약번호', () => {
  const s = parseStayText(AGODA, REF)!;
  assert.equal(s.title, 'Hotel Resonance Taipei, Tapestry Collection by Hilton');
  assert.equal(s.addr, 'No. 7, Section 2, Zhongshan North Road, Zhongshan District, Taipei, Taiwan, 10449');
  assert.deepEqual([s.date, s.time, s.end, s.endTime, s.code], ['2026-12-23', '15:00', '2026-12-26', '11:00', '1234567890']);
});

test('한글 숙소 예약증', () => {
  const s = parseStayText(KO_STAY, REF)!;
  assert.deepEqual([s.title, s.addr, s.date, s.time, s.end, s.endTime, s.code], ['시티즌M 타이베이 노스 게이트', '臺北市中正區忠孝西路一段3號', '2026-12-23', '15:00', '2026-12-26', '11:00', '2026122312345']);
});

test('부킹닷컴식: 이름표가 없으면 첫 줄이 숙소 이름, PIN은 예약번호가 아님', () => {
  const s = parseStayText(BOOKING_COM, REF)!;
  assert.deepEqual([s.title, s.date, s.time, s.end, s.endTime, s.code], ['citizenM Taipei North Gate', '2026-12-23', '15:00', '2026-12-26', '11:00', '4123.456.789']);
});

test('무엇인지 가린다: 항공권이면 비행기, 아니면 숙소, 글자가 없으면 empty', () => {
  assert.equal(readBookingText(KO_TICKET, REF).kind, 'flight');
  assert.equal(readBookingText(AGODA, REF).kind, 'stay');
  assert.equal(readBookingText('   \n  ', REF).kind, 'empty');
  assert.equal(readBookingText('안녕하세요 반갑습니다. 오늘은 날씨가 참 좋네요. 다음 달에 또 만나요.', REF).kind, 'none');
});

test('pdf.js 글 조각을 줄로 잇기', () => {
  const items = [{ str: 'KE', hasEOL: false }, { str: '0691', hasEOL: false }, { str: 'ICN', hasEOL: true }, { str: '', hasEOL: true }, { str: '체크인', hasEOL: false }, { str: ' 15:00', hasEOL: true }];
  assert.equal(joinPdfLines(items), 'KE 0691 ICN\n체크인 15:00');
});

test('수하물 규정: 편명에서 항공사를 찾고, 공식 주소가 없으면 검색으로', () => {
  assert.equal(airlineOf('KE691 인천→타오위안')?.code, 'KE');
  assert.equal(airlineOf('7C 2601 인천→타이베이')?.code, '7C');
  assert.equal(airlineOf('중산 호텔'), null);
  assert.match(baggageLink('KE691 인천→타오위안')!.url, /^https:\/\/www\.koreanair\.com\//);
  const tw = baggageLink('TW671 인천→타오위안')!;
  assert.equal(tw.official, false);
  assert.match(tw.url, /google\.com\/search\?q=/);
  assert.equal(baggageLink('XX123'), null);
});

test('airlines.json: 코드는 두 글자, 수하물 주소는 https, 공항 이름이 비지 않음', async () => {
  const d = (await import('../../src/data/airlines.json')).default as { at: string; list: Record<string, { name: string; bag?: string }>; airports: Record<string, string> };
  assert.match(d.at, /^\d{4}-\d{2}$/);
  for (const [k, a] of Object.entries(d.list)) {
    assert.match(k, /^[A-Z0-9]{2}$/, k);
    assert.ok(a.name.trim(), k);
    if (a.bag) assert.match(a.bag, /^https:\/\//, k);
  }
  for (const [k, n] of Object.entries(d.airports)) { assert.match(k, /^[A-Z]{3}$/); assert.ok(n.trim()); }
});

test('예약번호 칸 바로 뒤에 승객 이름(성/이름)이 오면 이름을 예약번호로 읽지 않는다 (12-21 사용자: HWANG)', () => {
  const t = '예약번호 승객명\nHWANG/BORA MS   QK7P2M\nTW667 TPE ICN 2026-12-26 19:25 22:55';
  const r = parseFlightText(t, REF);
  assert.equal(r[0].code, 'QK7P2M');
  const t2 = 'Booking Reference : HWANG/YOUNGSANG MR\nTW667 TPE ICN 26DEC 19:25 22:55';
  assert.equal(parseFlightText(t2, REF)[0].code, '');
  // 6자리 글자만인 예약번호는 그대로
  assert.equal(parseFlightText('예약번호: LKQZTH\nTW667 TPE ICN 2026-12-26 19:25 22:55', REF)[0].code, 'LKQZTH');
});

// 트립닷컴 영문 체크인 바우처 (12-21 사용자 PDF와 같은 줄 차례 — 이름·번호는 가짜)
const TRIPCOM = `Check-in voucher
Confirmation no. ORD0012345678
PIN：1234 (Do not disclose)
Booking No.: 1400000000000001
Taipei Hamp Court Palace
Address: No. 7, Section 2, Jianguo North Road, Zhongshan District, Taipei, Taiwan,
10491, China
Phone: +886-2-25069696
Check-in
Dec 25, 2026
Fri
After 3:00 PM
Hotel's local time
Check-out
Dec 26, 2026
Sat
Before 11:00 AM
Hotel's local time
Rooms Nights
1 / 1
Club Room-Double
Guest names
GILDONG HONG
Meals
Dec 26 Breakfast for 2 guests per room
Cancellation policy
Before 11:59 PM, Dec 21,
2026
Free cancellation`;

test('트립닷컴 바우처: 제목 줄 Check-in voucher에 속지 않고 숙소 이름, 다음 줄 After 3:00 PM 시각, 두 줄 주소', () => {
  const r = readBookingText(TRIPCOM, REF);
  assert.equal(r.kind, 'stay');
  const s = r.items[0];
  assert.deepEqual([s.title, s.date, s.time, s.end, s.endTime, s.code], ['Taipei Hamp Court Palace', '2026-12-25', '15:00', '2026-12-26', '11:00', 'ORD0012345678']);
  assert.equal(s.addr, 'No. 7, Section 2, Jianguo North Road, Zhongshan District, Taipei, Taiwan, 10491, China');
  // 투숙객 이름·PIN은 어디에도 들어가지 않는다
  assert.ok(!JSON.stringify(s).includes('GILDONG') && !JSON.stringify(s).includes('1234 '));
});

// 트립닷컴 전자항공권 (12-21 사용자 PDF와 같은 줄 차례 — 이름·번호는 가짜). 편명이 출발·도착 줄 '뒤'에 오고,
// 영문 쪽 시각은 ':' 대신 비슷한 글자 '∶'(U+2236), 구간마다 항공사 예약번호가 다르다
const TRIP_TICKET = `전자항공권
예약 정보
트립닷컴 예약번호 1400000000000002
서울 - 타이베이
탑승객 이름 좌석 등급 e티켓 번호 항공사 예약번호
(PNR)
HONG (성) GILDONG (이름) 일반석 -- AB1CDE
타이베이 - 서울
탑승객 이름 좌석 등급 e티켓 번호 항공사 예약번호
(PNR)
HONG (성) GILDONG (이름) 일반석 U 180-0000000001 FG2HIJ
항공편 정보
서울 - 타이베이
출발 2026년 12월 23일 11:10, 김포국제공항 I
도착 2026년 12월 23일 13:05, 타이베이 쑹산공항 T1
항공사 트리니티항공 TW667
타이베이 - 서울
출발 2026년 12월 26일 19:25, 타이완 타오위안국제공항 T1
도착 2026년 12월 26일 22:55, 인천국제공항 T2
1
항공사 대한항공 KE2030
수하물 허용량
서울 - 타이베이
HONG GILDONG (성인)
위탁 수하물 1인당 15kg
Itinerary
Booking No. 1400000000000002
Seoul - Taipei
Name Class E-ticket No. Airline Booking
Reference
GILDONG (First
name) HONG (Last name)
Economy -- AB1CDE
Taipei - Seoul
Name Class E-ticket No. Airline Booking
Reference
GILDONG (First
name) HONG (Last name)
Economy U 180-0000000001 FG2HIJ
Flight Information
Seoul - Taipei
Departure 11∶10 AM, December 23, 2026, Gimpo International Airport I
Arrival 1∶05 PM, December 23, 2026, Taipei Songshan Airport T1
Airline Trinity Airways TW667
Taipei - Seoul
4
Departure 7∶25 PM, December 26, 2026, Taiwan Taoyuan International Airport T1
Arrival 10∶55 PM, December 26, 2026, Incheon International Airport T2
Airline Korean Air KE2030
Baggage Allowance`;

test('트립닷컴 전자항공권: 편명이 시각 뒤에 와도 가는 편·오는 편 둘 다, 구간마다 예약번호, 공항 이름으로 구간 (12-21 사용자: 오는 편만 읽힘)', () => {
  const r = readBookingText(TRIP_TICKET, REF);
  assert.equal(r.kind, 'flight');
  assert.deepEqual(r.items.map((b) => [b.title, b.date, b.time, b.end, b.endTime, b.code]), [
    ['TW667 김포→쑹산', '2026-12-23', '11:10', '2026-12-23', '13:05', 'AB1CDE'],
    ['KE2030 타오위안→인천', '2026-12-26', '19:25', '2026-12-26', '22:55', 'FG2HIJ'],
  ]);
  const s = JSON.stringify(r);
  assert.ok(!/GILDONG|HONG|180-0000000001|1400000000000002/.test(s));
});

test('영문 쪽만 있어도 (∶ 시각, 오전·오후, 날짜가 시각 뒤)', () => {
  const en = TRIP_TICKET.slice(TRIP_TICKET.indexOf('Itinerary'));
  const r = readBookingText(en, REF);
  assert.deepEqual(r.items.map((b) => [b.title.split(' ')[0], b.date, b.time, b.endTime]), [
    ['TW667', '2026-12-23', '11:10', '13:05'],
    ['KE2030', '2026-12-26', '19:25', '22:55'],
  ]);
});
