# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.ts >> 보라핀 1단계 >> 계획: 날짜 고르기는 달력. 떠나는 날 → 오는 날을 누르면 몇 박 며칠이 저절로 (사용자 의견 11-25)
- Location: tests/app.spec.ts:1342:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByTestId('booking-pdf-result')
Expected substring: "2편을 찾았어요"
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" getByTestId('booking-pdf-result') with timeout 15000ms
  - waiting for getByTestId('booking-pdf-result')

```

```yaml
- button "뒤로"
- text: 예정된 여행
- link "고치기":
  - /url: /trips/TGyXkaStZCJZlUQpHViC/edit
- text: 타이베이 여행 2027.1.10–13 · 3박 4일 D-24
- tablist "여행 보기":
  - tab "개요"
  - tab "일정"
  - tab "준비" [selected]
  - tab "사진"
- text: 예약
- button "PDF에서 읽기"
- button "+ 넣기"
- button "CI161 인천→타오위안 고치기": CI161 인천→타오위안 1월 10일 9:00 출발 → 10:40 도착
- link "중화항공 수하물 규정":
  - /url: https://www.china-airlines.com/tw/en/fly/prepare-for-the-fly/baggage/baggage-rules
  - text: 수하물
- button "중산 호텔 고치기": 중산 호텔 1월 10일 체크인 ~1월 13일
- button "중산 호텔 주소 크게 보기": 주소
- text: 대만 떠나기 전 준비 온라인 입국신고서 (TWAC) 1월 3일부터 작성할 수 있어요 도착 7일 전부터 입국 심사 전까지 온라인으로 작성해요. 무료이고 한국어 화면이 있어요. 여권, 항공편, 첫날 숙소 이름을 준비해요. 끝나면 확인 메일이 와요. 공식 사이트는 무료예요. 돈을 받는 대행 사이트와 헷갈리지 마세요.
- link "작성하러 가기 · 대만 이민서 공식 사이트":
  - /url: https://twac.immigration.gov.tw/
- text: 여권 입국하는 날 기준으로 여권이 6개월 이상 남아 있어야 해요. 관광은 비자 없이 90일까지 머물 수 있고, 돌아오는 항공권이 있어야 해요.
- link "여권 만료일을 적어 두면 이 여행에 충분한지 알려 드려요 ›":
  - /url: /space#travel-doc
- link "대만 외교부 영사국 (영문)":
  - /url: https://www.boca.gov.tw/cp-149-4486-7785a-2.html
- text: 가져가면 안 되는 것 고기·육가공품 · 소시지·육포·햄 같은 고기 제품은 가져갈 수 없어요. 고기 성분이 든 가공식품(라면 스프 등)도 걸릴 수 있어요. 걸리면 큰 벌금을 그 자리에서 내야 하고, 못 내면 입국이 거부될 수 있어요. 깜빡 가져왔다면 세관에 먼저 신고하면 버리고 끝나요.
- link "주한 타이베이 대표부":
  - /url: https://www.roc-taiwan.org/kr_ko/post/16813.html
- text: 전자담배 · 전자담배와 한국에서 산 가열식 담배는 가져갈 수 없어요. 걸리면 빼앗기고 큰 벌금이 나와요.
- link "타이베이 세관 (영문)":
  - /url: https://web.customs.gov.tw/etaipei/
- group: 돈·카드
- group: 교통카드·다닐 때
- group: 깔아 둘 앱
- group: 급할 때
- text: 2026년 12월 기준으로 공식 안내와 맞춰 봤어요. 입국 조건은 바뀌니 떠나기 전에 링크에서 한 번 더 확인해 주세요.
- heading "준비물" [level=2]
- text: 0/3 챙김
- button "준비물 보내기": 보내기
- checkbox "작은 우산 챙김"
- text: 작은 우산
- button "작은 우산 담당자": 담당
- button "작은 우산 빼기"
- checkbox "아침저녁 겉옷 챙김"
- text: 아침저녁 겉옷
- button "아침저녁 겉옷 담당자": 담당
- button "아침저녁 겉옷 빼기"
- checkbox "콘센트 어댑터 챙김"
- text: 콘센트 어댑터
- button "콘센트 어댑터 담당자": 담당
- button "콘센트 어댑터 빼기"
- textbox "준비물 추가":
  - /placeholder: 더 챙길 것
- button "추가" [disabled]
- text: 가는 길 대만 타이베이 공항 공항 TPE
- link "항공권 보기 · 인천 → 타이베이 · 1월":
  - /url: https://www.skyscanner.co.kr/transport/flights/icn/tpe/2701/?rtn=1&preferdirects=false
- text: 가기 좋은 때 3·4, 10~12월 · 덥지 않고 비가 덜해요
- link "타이베이 지도·볼거리·우리 기록 보기":
  - /url: /map?sel=country:TWN:%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4
- text: 대만 타이베이 기본 정보
- term: 가기 좋은 때
- definition: 3·4, 10~12월 · 덥지 않고 비가 덜해요
- term: 1월 옷차림
- definition: 낮 17°·아침 12°쯤 · 긴팔에 가벼운 겉옷 · 가끔 비(작은 우산) · 평년 기후 · 떠나기 전 날씨 확인
- term: 비행
- definition: 인천에서 2시간 반쯤
- term: 시차
- definition: 한국보다 1시간 느려요 · 지금 그곳은 오후 1:20
- term: 돈
- definition: TWD 대만달러 · 물가 가벼움 · 1대만달러 ≈ 43.5원 (12월 2일)
- term: 말·콘센트
- definition: 중국어(번체) · A(110V)
- term: 걷기
- definition: 적당히 걷기 · 둘이·친구·부모님과 좋아요
- term: 입국
- definition: 무비자 90일 · 2026.10 기준 · 떠나기 전 확인
- link "중국어 한마디 30문장":
  - /url: /phrases/zh?city=%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4
- button "투어·티켓 찾기"
- text: 먹거리 샤오롱바오 우육면 망고빙수 볼거리 스린 야시장 지우펀 베이터우 온천
- link "중국어 한마디 인사·주문·길 묻기 30문장 · 한글 발음과 소리로":
  - /url: /phrases/zh?city=%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4
- navigation "주 메뉴":
  - link "홈":
    - /url: /
  - link "여행":
    - /url: /trips
  - button "남기기"
  - link "지도":
    - /url: /map
  - link "새 소식 2개 피드":
    - /url: /feed
    - text: 피드
- status
```

# Test source

```ts
  1349 |     const cal = page.getByTestId('month-calendar');
  1350 |     await expect(cal).toBeVisible();
  1351 |     await expect(page.getByText('며칠', { exact: true })).toHaveCount(0); // 며칠은 달력이 정한다
  1352 |     await cal.getByTestId('mcal-next').click();
  1353 |     await cal.getByRole('gridcell', { name: /^\d+월 10일/ }).click();
  1354 |     await expect(page.getByTestId('mcal-sum')).toContainText('오는 날을 눌러 주세요');
  1355 |     await page.getByTestId('planner-make').click();
  1356 |     await expect(page.getByRole('status')).toContainText('오는 날도 골라 주세요');
  1357 |     await cal.getByRole('gridcell', { name: /^\d+월 13일/ }).click();
  1358 |     await expect(page.getByTestId('mcal-sum')).toContainText('3박 4일');
  1359 |     await expect(cal.getByRole('gridcell', { name: /오는 날/ })).toHaveCount(1);
  1360 |     await shot(page, '33-plan-calendar');
  1361 | 
  1362 |     // 만든 여행의 개요: 떠나기 전 한눈에 — 날씨·환율 계산·대표 볼거리(눌러서 일정에) (사용자 의견 12-03)
  1363 |     await page.getByTestId('planner-make').click();
  1364 |     await expect(page).toHaveURL(/\/trips\/[^/?]+\/plan-next/);
  1365 |     await page.goto(page.url().replace(/\/plan-next.*$/, ''));
  1366 |     const brief = page.getByTestId('trip-brief');
  1367 |     await expect(brief.getByTestId('brief-weather')).toContainText(/낮 \d+°/);
  1368 |     // 규칙으로만: 첫날 해 뜨고 지는 시각, 날씨·콘센트로 챙길 것 (대만은 A·B형이라 어댑터) → 준비물에 넣기
  1369 |     await expect(brief.getByTestId('brief-sun')).toContainText(/해 0[67]:\d\d에 뜨고 1[78]:\d\d에 져요/);
  1370 |     await expect(brief.getByTestId('brief-pack')).toContainText('콘센트 어댑터');
  1371 |     await brief.getByTestId('brief-pack-add').click();
  1372 |     await expect(page.getByRole('status')).toContainText('준비물에');
  1373 |     await expect(brief.getByTestId('brief-pack')).toHaveCount(0);
  1374 |     // 환율 계산: 대만 달러 350 × 2 = 700 × 43.5원 = 30,450 → 30,500원. 거꾸로 5만 원은 1,149 대만달러
  1375 |     await expect(brief.getByTestId('fx-rate')).toContainText('43.5원');
  1376 |     await brief.getByTestId('fx-input').fill('350×2');
  1377 |     await expect(brief.getByTestId('fx-out')).toContainText('30,500원');
  1378 |     await brief.getByTestId('fx-fee').check();
  1379 |     await expect(brief.getByTestId('fx-out')).toContainText('30,900원');
  1380 |     await shot(page, '33b-trip-brief');
  1381 |     await brief.getByTestId('fx-swap').click();
  1382 |     await brief.getByTestId('fx-input').fill('50000');
  1383 |     await expect(brief.getByTestId('fx-out')).toContainText(/1,13\d/); // 수수료 1.5% 켠 채: 50000 ÷ (43.5 × 1.015)
  1384 |     // 대표 볼거리: 이름을 누르면 알아보기 창, ＋를 누르면 일정에 들어가고 ✓ (사용자 의견 12-04: 뭔지 알아야 담는다)
  1385 |     const pick = brief.getByTestId('brief-picks').getByTestId('guide-pick').first();
  1386 |     const name = (await pick.getByRole('button').first().innerText()).trim();
  1387 |     await pick.getByRole('button', { name: `${name} 알아보기` }).click();
  1388 |     const spotDlg = page.getByRole('dialog', { name: new RegExp(name) });
  1389 |     await expect(spotDlg).toBeVisible();
  1390 |     await expect(spotDlg).toContainText('네이버 블로그 후기');
  1391 |     await spotDlg.getByRole('button', { name: '닫기' }).click();
  1392 |     await expect(spotDlg).toHaveCount(0);
  1393 |     await pick.getByRole('button', { name: `${name} 일정에 넣기` }).click();
  1394 |     await expect(page.getByRole('status')).toContainText('일정에 넣었어요');
  1395 |     const undo = pick.getByRole('button', { name: `${name} 일정에서 빼기` });
  1396 |     await expect(undo).toHaveAttribute('aria-pressed', 'true');
  1397 |     // ✓를 다시 누르면 빠진다 (사용자 의견 12-04: 선택 해제가 안 됐다) → 되돌리기로 다시
  1398 |     await undo.click();
  1399 |     await expect(page.getByRole('status')).toContainText('일정에서 뺐어요');
  1400 |     await expect(pick.getByRole('button', { name: `${name} 일정에 넣기` })).toHaveAttribute('aria-pressed', 'false');
  1401 |     await page.getByRole('status').getByRole('button', { name: '되돌리기' }).click();
  1402 |     await expect(undo).toBeVisible();
  1403 |     // 도시 가이드: 장을 펼치고, 근교를 눌러 일정에 (사용자 의견 12-03: 계획이 곧 가이드북)
  1404 |     const guide = page.getByTestId('city-guide');
  1405 |     await expect(guide).toContainText('타이베이 가이드');
  1406 |     await guide.getByTestId('guide-trips').click();
  1407 |     await expect(guide).toContainText('가는 법');
  1408 |     await guide.getByRole('button', { name: '지우펀 일정에 넣기' }).click();
  1409 |     await expect(page.getByRole('status')).toContainText('지우펀');
  1410 |     await expect(guide.getByRole('button', { name: '지우펀 일정에서 빼기' })).toHaveAttribute('aria-pressed', 'true');
  1411 |     await guide.getByTestId('guide-in').click();
  1412 |     await expect(guide).toContainText('타오위안');
  1413 |     await shot(page, '33c-city-guide');
  1414 |     await page.getByRole('status').getByRole('button', { name: '일정 보기' }).click();
  1415 |     await expect(page.getByTestId('plan-tab')).toContainText(name);
  1416 |     await expect(page.getByTestId('plan-tab')).toContainText('지우펀');
  1417 | 
  1418 |     // 예약: 숙소 주소(현지 글자)를 넣으면 '주소'를 눌러 크게 보여 준다
  1419 |     await page.getByTestId('trip-tabs').getByRole('tab', { name: '준비' }).click();
  1420 |     await page.getByTestId('booking-add').click();
  1421 |     await page.getByRole('button', { name: '숙소' }).click();
  1422 |     await page.getByLabel('예약 이름').fill('중산 호텔');
  1423 |     // 나오는 날은 들어가는 날(여행 첫날) 사흘 뒤
  1424 |     const inDay = await page.getByLabel('체크인 날짜').inputValue();
  1425 |     const out = new Date(`${inDay}T00:00:00`); out.setDate(out.getDate() + 3);
  1426 |     const outStr = `${out.getFullYear()}-${String(out.getMonth() + 1).padStart(2, '0')}-${String(out.getDate()).padStart(2, '0')}`;
  1427 |     await page.getByLabel('체크아웃 날짜').fill(outStr);
  1428 |     await page.getByTestId('booking-addr-input').fill('台北市中山區南京西路1號');
  1429 |     await page.getByTestId('booking-save').click();
  1430 |     await expect(page.getByTestId('booking').filter({ hasText: '중산 호텔' })).toContainText(`~${out.getMonth() + 1}월 ${out.getDate()}일`);
  1431 |     await page.getByTestId('booking-addr').click();
  1432 |     await expect(page.getByTestId('addr-show')).toContainText('台北市中山區南京西路1號');
  1433 |     await shot(page, '33d-addr-show');
  1434 |     await page.getByTestId('addr-show').getByRole('button', { name: '닫기' }).click();
  1435 | 
  1436 |     // 비행기: 도착 시각을 적으면 한 줄에 '→ 10:40 도착' (12-17: 첫날 일정이 그 뒤부터 잡힘)
  1437 |     await page.getByTestId('booking-add').click();
  1438 |     await page.getByRole('button', { name: '비행기' }).click();
  1439 |     await page.getByLabel('예약 이름').fill('CI161 인천→타오위안');
  1440 |     await page.getByLabel('시각', { exact: true }).fill('09:00');
  1441 |     await page.getByLabel('도착 시각').fill('10:40');
  1442 |     await page.getByTestId('booking-save').click();
  1443 |     await expect(page.getByTestId('booking').filter({ hasText: 'CI161' })).toContainText('→ 10:40 도착');
  1444 |     await shot(page, '33e-booking-arrive');
  1445 | 
  1446 |     // PDF에서 읽기 (12-17): 전자항공권 → 찾은 편을 보여 주고 고른 것만 넣는다. 이름·항공권 번호는 안 읽음
  1447 |     await page.getByTestId('booking-pdf-input').setInputFiles('tests/fixtures/e-ticket-sample.pdf');
  1448 |     const pdfRes = page.getByTestId('booking-pdf-result');
> 1449 |     await expect(pdfRes).toContainText('2편을 찾았어요');
       |                          ^ Error: expect(locator).toContainText(expected) failed
  1450 |     await expect(pdfRes).toContainText('CI160 타오위안→인천');
  1451 |     await expect(pdfRes).not.toContainText('HONG');
  1452 |     await shot(page, '33h-booking-pdf');
  1453 |     await pdfRes.getByTestId('booking-pdf-add').click();
  1454 |     await expect(page.getByRole('status')).toContainText('넣었어요');
  1455 |     const back = page.getByTestId('booking').filter({ hasText: 'CI160' });
  1456 |     await expect(back).toContainText('11:50');
  1457 |     await expect(back).toContainText('QK7P2M');
  1458 |     // 수하물 규정: 항공사 공식 안내로
  1459 |     await expect(back.getByTestId('booking-bag')).toHaveAttribute('href', /china-airlines\.com/);
  1460 |     // 숙소 예약증 → 넣기 칸이 채워져 열린다 (자리 찾기까지 거친 뒤 사람이 넣음)
  1461 |     await page.getByTestId('booking-pdf-input').setInputFiles('tests/fixtures/hotel-sample.pdf');
  1462 |     await expect(page.getByLabel('예약 이름')).toHaveValue('Sample Garden Hotel Zhongshan');
  1463 |     await expect(page.getByLabel('체크인 시각')).toHaveValue('15:00');
  1464 |     await expect(page.getByLabel('체크아웃 시각')).toHaveValue('11:00');
  1465 |     await page.getByTestId('booking-form').getByRole('button', { name: '그만두기' }).click();
  1466 |     // 사진으로 만든 PDF는 글자가 없다고 알려 준다
  1467 |     await page.getByTestId('booking-pdf-input').setInputFiles('tests/fixtures/scan-sample.pdf');
  1468 |     await expect(page.getByTestId('booking-pdf-result')).toContainText('글자가 없는 PDF');
  1469 |     await page.getByTestId('booking-pdf-result').getByRole('button', { name: '그만두기' }).click();
  1470 | 
  1471 |     // 떠나기 전 준비 (12-17): 대만은 온라인 입국신고서가 먼저, 공식 주소로, 언제부터 쓸 수 있는지
  1472 |     const prep = page.getByTestId('country-prep');
  1473 |     await expect(prep).toContainText('대만 떠나기 전 준비');
  1474 |     await expect(prep.getByTestId('cprep-entry')).toContainText('온라인 입국신고서 (TWAC)');
  1475 |     await expect(prep.getByTestId('cprep-window')).toContainText('부터 작성할 수 있어요');
  1476 |     await expect(prep.getByRole('link', { name: /작성하러 가기/ })).toHaveAttribute('href', 'https://twac.immigration.gov.tw/');
  1477 |     await expect(prep).toContainText('6개월 이상');
  1478 |     await expect(prep.getByTestId('cprep-ban')).toContainText('전자담배');
  1479 |     await prep.getByText('급할 때').click();
  1480 |     await expect(prep.getByTestId('cprep-sos').getByRole('link', { name: /경찰 110/ })).toHaveAttribute('href', 'tel:110');
  1481 |     await prep.scrollIntoViewIfNeeded();
  1482 |     await shot(page, '33f-country-prep');
  1483 | 
  1484 |     // 내 여행 서류 (12-17): 여권 만료일을 적으면 이 여행에 충분한지 알려 준다. 여권번호는 이 기기에만
  1485 |     await expect(prep.getByTestId('passport-add')).toBeVisible();
  1486 |     const tripUrl = page.url();
  1487 |     await prep.getByTestId('passport-add').click();
  1488 |     await page.getByTestId('travel-doc-edit').click();
  1489 |     // 여행 첫날 석 달 뒤에 끝나는 여권 → 대만(입국일 기준 6개월)에는 모자람
  1490 |     const exp = new Date(`${inDay}T00:00:00`); exp.setMonth(exp.getMonth() + 3);
  1491 |     const expStr = `${exp.getFullYear()}-${String(exp.getMonth() + 1).padStart(2, '0')}-${String(exp.getDate()).padStart(2, '0')}`;
  1492 |     await page.getByLabel('여권 만료일').fill(expStr);
  1493 |     await page.getByLabel('항공사 1').fill('대한항공');
  1494 |     await page.getByLabel('회원번호 1').fill('1234 5678 9012');
  1495 |     await page.getByTestId('passno-input').fill('m123a4567');
  1496 |     await page.getByTestId('travel-doc-save').click();
  1497 |     await expect(page.getByRole('status')).toContainText('여행 서류를 적었어요');
  1498 |     await expect(page.getByTestId('passno-copy')).toContainText('M12••••••');
  1499 |     // 여권번호는 이 기기에만: 브라우저 저장소에는 있고, 서버로 간 내 서류 문서에는 없다
  1500 |     expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('bp.passportNo.')).map((k) => localStorage.getItem(k)))).toEqual(['M123A4567']);
  1501 |     await shot(page, '33g-travel-doc');
  1502 |     await page.goto(tripUrl);
  1503 |     await page.getByTestId('trip-tabs').getByRole('tab', { name: '준비' }).click();
  1504 |     await expect(page.getByTestId('country-prep').getByTestId('passport-line')).toContainText('까지는 남아 있어야 해요');
  1505 |     await page.getByTestId('trip-tabs').getByRole('tab', { name: '개요' }).click();
  1506 |     await expect(page.getByTestId('trip-brief').getByTestId('passport-line')).toBeVisible();
  1507 |   });
  1508 | 
  1509 |   test('어디든 찾아보기: 홈에서 서산을 찾으면 큰 지도에서 서산 창이 열리고, 지도에서 교토를 찾으면 세계로 (사용자 의견 11-21)', async ({ page }) => {
  1510 |     await signIn(page, OWNER);
  1511 |     await page.goto('/');
  1512 |     const box = page.getByTestId('place-search').first();
  1513 |     await box.getByLabel('지역 찾기').fill('서산');
  1514 |     await box.getByRole('option', { name: /서산시/ }).first().click();
  1515 |     await expect(page).toHaveURL(/\/map\?sel=kr%3A|\/map\?sel=kr:/);
  1516 |     const sheet = page.getByTestId('region-sheet');
  1517 |     await expect(sheet.getByTestId('sheet-title')).toContainText('서산');
  1518 |     await expect(sheet.getByTestId('region-info')).toBeVisible();
  1519 |     await shot(page, '31-search-seosan');
  1520 |     // 지도 화면에서: 교토 (도시) → 세계 지도의 일본 교토 창
  1521 |     await sheet.getByRole('button', { name: '닫기' }).first().click();
  1522 |     const mbox = page.getByTestId('place-search');
  1523 |     await mbox.getByLabel('지역 찾기').fill('교토');
  1524 |     await mbox.getByLabel('지역 찾기').press('Enter');
  1525 |     await expect(page.getByRole('tab', { name: '세계' })).toHaveAttribute('aria-selected', 'true');
  1526 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('교토');
  1527 |     // 나라를 고르면 '어느 도시예요?' 칩 → 도시 창으로 (지도는 나라로 칠해도 기록은 도시로)
  1528 |     await mbox.getByLabel('지역 찾기').fill('일본');
  1529 |     await mbox.getByLabel('지역 찾기').press('Enter');
  1530 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('일본');
  1531 |     await page.getByTestId('sheet-cities').getByTestId('sheet-city-오사카').click();
  1532 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('오사카');
  1533 |     await expect(page.getByTestId('sheet-been')).toContainText('다녀왔어요');
  1534 |     // 초성으로도 찾는다
  1535 |     await mbox.getByLabel('지역 찾기').fill('ㄱㄹ');
  1536 |     await expect(mbox.getByRole('option', { name: /강릉/ }).first()).toBeVisible();
  1537 |   });
  1538 | 
  1539 |   test('지역 창의 볼거리를 누르면 알아보기 창에서 가고 싶어요 (아내 의견: 지도보다 사진·소개·후기)', async ({ page }) => {
  1540 |     await signIn(page, OWNER);
  1541 |     // 기록이 많이 쌓인 뒤라 홈은 지도가 아래로 밀려 있다: 큰 지도에서 누른다
  1542 |     await page.goto('/map');
  1543 |     await expectMapDrawn(page);
  1544 |     await tapLngLat(page, 129.06, 35.2);
  1545 |     const sheet = page.getByTestId('region-sheet');
  1546 |     await expect(sheet.getByTestId('sheet-title')).toHaveText('부산');
  1547 |     // 볼거리는 사진 카드: 누르면 지도보다 먼저 '알아보기' 창 (사진·소개·후기·영상, 지도는 맨 아래 접어서) — 아내 의견 11-21
  1548 |     const item = sheet.getByTestId('explore-card').first();
  1549 |     const name = (await item.locator('.explore-name').innerText()).trim();
```