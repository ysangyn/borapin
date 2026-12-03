# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.ts >> 보라핀 1단계 >> 계획: 날짜 고르기는 달력. 떠나는 날 → 오는 날을 누르면 몇 박 며칠이 저절로 (사용자 의견 11-25)
- Location: tests/app.spec.ts:1322:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByTestId('booking').filter({ hasText: '중산 호텔' })
Expected substring: "~12월 26일"
Received string:    "🏨중산 호텔1월 10일 체크인주소"
Timeout: 15000ms

Call log:
  - Expect "toContainText" getByTestId('booking').filter({ hasText: '중산 호텔' }) with timeout 15000ms
  - waiting for getByTestId('booking').filter({ hasText: '중산 호텔' })
    34 × locator resolved to <div class="booking-row" data-testid="booking">…</div>
       - unexpected value "🏨중산 호텔1월 10일 체크인주소"

```

```yaml
- button "중산 호텔 고치기": 중산 호텔 1월 10일 체크인
- button "중산 호텔 주소 크게 보기": 주소
```

# Test source

```ts
  1287 |     await expect(card).toContainText('대만달러');
  1288 |     await expect(card).toContainText('콘센트');
  1289 |     await expect(page.getByTestId('city-guide')).toHaveCount(0);
  1290 |     await page.goto('/region/country:TWN:%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4');
  1291 |     await expect(page.getByTestId('city-guide')).toBeVisible();
  1292 |   });
  1293 | 
  1294 |   test("+ 창: 역 이름도 찾고, '대회역'처럼 한 끗 틀리면 '혹시 이 역인가요?'로 대화역 → 둘레 맛집·볼거리 창 (사용자 의견 11-25)", async ({ page }) => {
  1295 |     await signIn(page, OWNER);
  1296 |     // 역 목록은 뒷단(오픈스트리트맵)에서 받아 폰에 둔다 — 시험에선 폰에 둔 것처럼 넣어 둔다
  1297 |     await page.evaluate(() => {
  1298 |       const list: [string, number, number][] = [['대화역', 37.67597, 126.74717], ['대곡역', 37.63168, 126.81102], ['주엽역', 37.67017, 126.76134], ['강남역', 37.49795, 127.02763], ['강남구청역', 37.51713, 127.04128]];
  1299 |       for (let i = 0; i < 120; i++) list.push([`시험${i}역`, 37 + i / 1000, 127]);
  1300 |       localStorage.setItem('borapin.stations.v1', JSON.stringify({ at: Date.now(), list }));
  1301 |     });
  1302 |     await page.reload();
  1303 |     await page.getByRole('button', { name: '남기기' }).click();
  1304 |     await page.getByTestId('where-search').fill('대회역');
  1305 |     const st = page.getByTestId('where-stations');
  1306 |     await expect(st).toContainText('혹시 이 역인가요?');
  1307 |     await expect(st.getByTestId('where-station').first()).toContainText('대화역');
  1308 |     await expect(page.getByTestId('where-landmark')).toContainText("'대회역' 둘레 보기");
  1309 |     await shot(page, '34-where-station');
  1310 |     // 자동완성: 앞부분만 쳐도
  1311 |     await page.getByTestId('where-search').fill('강남');
  1312 |     await expect(st).not.toContainText('혹시');
  1313 |     await expect(st.getByTestId('where-station')).toHaveText([/강남역/, /강남구청역/]);
  1314 |     // 역을 고르면 그 자리의 알아보기 창
  1315 |     await page.getByTestId('where-search').fill('대화');
  1316 |     await st.getByTestId('where-station').first().click();
  1317 |     const dlg = page.getByRole('dialog', { name: /대화역/ });
  1318 |     await expect(dlg).toBeVisible();
  1319 |     await expect(dlg).toContainText('고양시');
  1320 |   });
  1321 | 
  1322 |   test('계획: 날짜 고르기는 달력. 떠나는 날 → 오는 날을 누르면 몇 박 며칠이 저절로 (사용자 의견 11-25)', async ({ page }) => {
  1323 |     test.setTimeout(120_000); // 달력 → 여행 만들기 → 떠나기 전 한눈에 → 가이드 → 예약까지 한 흐름
  1324 |     // 환율은 CI가 날마다 받는 값이라 시험에서는 정해 둔 값으로
  1325 |     await page.route('**/data/abroad.json', (r) => r.fulfill({ json: { fx: { TWD: 43.5 }, fxAt: '2026-12-02' } }));
  1326 |     await signIn(page, OWNER);
  1327 |     await page.goto('/plan?place=country:TWN:%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4');
  1328 |     await page.getByRole('button', { name: '날짜 고르기' }).click();
  1329 |     const cal = page.getByTestId('month-calendar');
  1330 |     await expect(cal).toBeVisible();
  1331 |     await expect(page.getByText('며칠', { exact: true })).toHaveCount(0); // 며칠은 달력이 정한다
  1332 |     await cal.getByTestId('mcal-next').click();
  1333 |     await cal.getByRole('gridcell', { name: /^\d+월 10일/ }).click();
  1334 |     await expect(page.getByTestId('mcal-sum')).toContainText('오는 날을 눌러 주세요');
  1335 |     await page.getByTestId('planner-make').click();
  1336 |     await expect(page.getByRole('status')).toContainText('오는 날도 골라 주세요');
  1337 |     await cal.getByRole('gridcell', { name: /^\d+월 13일/ }).click();
  1338 |     await expect(page.getByTestId('mcal-sum')).toContainText('3박 4일');
  1339 |     await expect(cal.getByRole('gridcell', { name: /오는 날/ })).toHaveCount(1);
  1340 |     await shot(page, '33-plan-calendar');
  1341 | 
  1342 |     // 만든 여행의 개요: 떠나기 전 한눈에 — 날씨·환율 계산·대표 볼거리(눌러서 일정에) (사용자 의견 12-03)
  1343 |     await page.getByTestId('planner-make').click();
  1344 |     await expect(page).toHaveURL(/\/trips\/[^/?]+\/plan-next/);
  1345 |     await page.goto(page.url().replace(/\/plan-next.*$/, ''));
  1346 |     const brief = page.getByTestId('trip-brief');
  1347 |     await expect(brief.getByTestId('brief-weather')).toContainText(/낮 \d+°/);
  1348 |     // 환율 계산: 대만 달러 350 × 2 = 700 × 43.5원 = 30,450 → 30,500원. 거꾸로 5만 원은 1,149 대만달러
  1349 |     await expect(brief.getByTestId('fx-rate')).toContainText('43.5원');
  1350 |     await brief.getByTestId('fx-input').fill('350×2');
  1351 |     await expect(brief.getByTestId('fx-out')).toContainText('30,500원');
  1352 |     await brief.getByTestId('fx-fee').check();
  1353 |     await expect(brief.getByTestId('fx-out')).toContainText('30,900원');
  1354 |     await shot(page, '33b-trip-brief');
  1355 |     await brief.getByTestId('fx-swap').click();
  1356 |     await brief.getByTestId('fx-input').fill('50000');
  1357 |     await expect(brief.getByTestId('fx-out')).toContainText(/1,13\d/); // 수수료 1.5% 켠 채: 50000 ÷ (43.5 × 1.015)
  1358 |     // 대표 볼거리를 누르면 일정에 들어가고 ✓로 바뀐다
  1359 |     const pick = brief.getByTestId('brief-pick').first();
  1360 |     const name = (await pick.innerText()).replace('＋', '').trim();
  1361 |     await pick.click();
  1362 |     await expect(page.getByRole('status')).toContainText('일정에 넣었어요');
  1363 |     await expect(pick).toBeDisabled();
  1364 |     // 도시 가이드: 장을 펼치고, 근교를 눌러 일정에 (사용자 의견 12-03: 계획이 곧 가이드북)
  1365 |     const guide = page.getByTestId('city-guide');
  1366 |     await expect(guide).toContainText('타이베이 가이드');
  1367 |     await guide.getByTestId('guide-trips').click();
  1368 |     await expect(guide).toContainText('가는 법');
  1369 |     await guide.getByRole('button', { name: '지우펀 일정에 넣기' }).click();
  1370 |     await expect(page.getByRole('status')).toContainText('지우펀');
  1371 |     await expect(guide.getByRole('button', { name: '지우펀, 일정에 있음' })).toBeDisabled();
  1372 |     await guide.getByTestId('guide-in').click();
  1373 |     await expect(guide).toContainText('타오위안');
  1374 |     await shot(page, '33c-city-guide');
  1375 |     await page.getByRole('status').getByRole('button', { name: '일정 보기' }).click();
  1376 |     await expect(page.getByTestId('plan-tab')).toContainText(name);
  1377 |     await expect(page.getByTestId('plan-tab')).toContainText('지우펀');
  1378 | 
  1379 |     // 예약: 숙소 주소(현지 글자)를 넣으면 '주소'를 눌러 크게 보여 준다
  1380 |     await page.getByTestId('trip-tabs').getByRole('tab', { name: '준비' }).click();
  1381 |     await page.getByTestId('booking-add').click();
  1382 |     await page.getByRole('button', { name: '숙소' }).click();
  1383 |     await page.getByLabel('예약 이름').fill('중산 호텔');
  1384 |     await page.getByLabel('체크아웃 날짜').fill('2026-12-26');
  1385 |     await page.getByTestId('booking-addr-input').fill('台北市中山區南京西路1號');
  1386 |     await page.getByTestId('booking-save').click();
> 1387 |     await expect(page.getByTestId('booking').filter({ hasText: '중산 호텔' })).toContainText('~12월 26일');
       |                                                                            ^ Error: expect(locator).toContainText(expected) failed
  1388 |     await page.getByTestId('booking-addr').click();
  1389 |     await expect(page.getByTestId('addr-show')).toContainText('台北市中山區南京西路1號');
  1390 |     await shot(page, '33d-addr-show');
  1391 |     await page.getByTestId('addr-show').getByRole('button', { name: '닫기' }).click();
  1392 |   });
  1393 | 
  1394 |   test('어디든 찾아보기: 홈에서 서산을 찾으면 큰 지도에서 서산 창이 열리고, 지도에서 교토를 찾으면 세계로 (사용자 의견 11-21)', async ({ page }) => {
  1395 |     await signIn(page, OWNER);
  1396 |     await page.goto('/');
  1397 |     const box = page.getByTestId('place-search').first();
  1398 |     await box.getByLabel('지역 찾기').fill('서산');
  1399 |     await box.getByRole('option', { name: /서산시/ }).first().click();
  1400 |     await expect(page).toHaveURL(/\/map\?sel=kr%3A|\/map\?sel=kr:/);
  1401 |     const sheet = page.getByTestId('region-sheet');
  1402 |     await expect(sheet.getByTestId('sheet-title')).toContainText('서산');
  1403 |     await expect(sheet.getByTestId('region-info')).toBeVisible();
  1404 |     await shot(page, '31-search-seosan');
  1405 |     // 지도 화면에서: 교토 (도시) → 세계 지도의 일본 교토 창
  1406 |     await sheet.getByRole('button', { name: '닫기' }).first().click();
  1407 |     const mbox = page.getByTestId('place-search');
  1408 |     await mbox.getByLabel('지역 찾기').fill('교토');
  1409 |     await mbox.getByLabel('지역 찾기').press('Enter');
  1410 |     await expect(page.getByRole('tab', { name: '세계' })).toHaveAttribute('aria-selected', 'true');
  1411 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('교토');
  1412 |     // 나라를 고르면 '어느 도시예요?' 칩 → 도시 창으로 (지도는 나라로 칠해도 기록은 도시로)
  1413 |     await mbox.getByLabel('지역 찾기').fill('일본');
  1414 |     await mbox.getByLabel('지역 찾기').press('Enter');
  1415 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('일본');
  1416 |     await page.getByTestId('sheet-cities').getByTestId('sheet-city-오사카').click();
  1417 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('오사카');
  1418 |     await expect(page.getByTestId('sheet-been')).toContainText('다녀왔어요');
  1419 |     // 초성으로도 찾는다
  1420 |     await mbox.getByLabel('지역 찾기').fill('ㄱㄹ');
  1421 |     await expect(mbox.getByRole('option', { name: /강릉/ }).first()).toBeVisible();
  1422 |   });
  1423 | 
  1424 |   test('지역 창의 볼거리를 누르면 알아보기 창에서 가고 싶어요 (아내 의견: 지도보다 사진·소개·후기)', async ({ page }) => {
  1425 |     await signIn(page, OWNER);
  1426 |     // 기록이 많이 쌓인 뒤라 홈은 지도가 아래로 밀려 있다: 큰 지도에서 누른다
  1427 |     await page.goto('/map');
  1428 |     await expectMapDrawn(page);
  1429 |     await tapLngLat(page, 129.06, 35.2);
  1430 |     const sheet = page.getByTestId('region-sheet');
  1431 |     await expect(sheet.getByTestId('sheet-title')).toHaveText('부산');
  1432 |     // 볼거리는 사진 카드: 누르면 지도보다 먼저 '알아보기' 창 (사진·소개·후기·영상, 지도는 맨 아래 접어서) — 아내 의견 11-21
  1433 |     const item = sheet.getByTestId('explore-card').first();
  1434 |     const name = (await item.locator('.explore-name').innerText()).trim();
  1435 |     await item.click();
  1436 |     const dlg = page.getByTestId('spot-detail');
  1437 |     await expect(dlg).toContainText(name);
  1438 |     await expect(dlg.getByTestId('spot-reviews')).toHaveAttribute('href', /search\.naver\.com.*where=blog/);
  1439 |     // 밖으로 나가는 단추는 어디로 가는지 이름에 (사용자 의견 11-22)
  1440 |     await expect(dlg.getByTestId('spot-reviews')).toHaveText('네이버 블로그 후기 보기 ↗');
  1441 |     await expect(dlg.getByTestId('spot-videos')).toHaveAttribute('href', /youtube\.com\/results/);
  1442 |     // 지도는 처음엔 접혀 있다
  1443 |     await expect(dlg.getByTestId('spot-show-map')).toBeVisible();
  1444 |     await dlg.getByTestId('spot-wish').click();
  1445 |     await expect(page.getByRole('status')).toContainText('가고 싶은 곳에 담았어요');
  1446 |     await expect(dlg.getByTestId('spot-wish')).toHaveText(/가고 싶은 곳에 있어요/);
  1447 |     await expect(dlg.getByTestId('spot-wish')).toBeDisabled();
  1448 |     await shot(page, '30-spot-detail-wish');
  1449 |     // 먹거리 카드도 같은 창 (음식이면 '맛집 찾기'가 더 있다)
  1450 |     await dlg.getByRole('button', { name: '닫기' }).click();
  1451 |     await expect(dlg).toHaveCount(0);
  1452 |     const food = sheet.getByTestId('explore-food').first();
  1453 |     if (await food.count()) {
  1454 |       await food.click();
  1455 |       await expect(dlg).toContainText('먹거리');
  1456 |       await expect(dlg.getByRole('link', { name: /맛집 찾기/ })).toBeVisible();
  1457 |       await shot(page, '30b-food-detail');
  1458 |       await dlg.getByRole('button', { name: '닫기' }).click();
  1459 |     }
  1460 |     await page.goto('/wishes');
  1461 |     await expect(page.getByTestId('wish-card').filter({ hasText: '부산' })).toContainText(name);
  1462 |     // 우리 공간: 투어·티켓 찾을 곳 (기본은 누를 때마다 고르기, 한 곳으로 정할 수 있음)
  1463 |     await page.goto('/space');
  1464 |     const tp = page.getByTestId('tour-pref');
  1465 |     await expect(tp.getByRole('button', { name: '누를 때마다 고르기' })).toHaveAttribute('aria-pressed', 'true');
  1466 |     await tp.getByRole('button', { name: '클룩' }).click();
  1467 |     await expect(tp.getByRole('button', { name: '클룩' })).toHaveAttribute('aria-pressed', 'true');
  1468 |   });
  1469 | });
  1470 | 
```