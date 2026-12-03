# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.ts >> 보라핀 1단계 >> 계획: 날짜 고르기는 달력. 떠나는 날 → 오는 날을 누르면 몇 박 며칠이 저절로 (사용자 의견 11-25)
- Location: tests/app.spec.ts:1310:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: getByRole('status')
Expected substring: "일정에 넣었어요"
Error: strict mode violation: getByRole('status') resolved to 2 elements:
    1) <output class="fx-out" aria-live="polite" data-testid="fx-out">…</output> aka getByTestId('fx-out')
    2) <div role="status" aria-live="polite" class="toast-region"></div> aka getByRole('status').filter({ hasText: /^$/ })

Call log:
  - Expect "toContainText" getByRole('status') with timeout 15000ms
  - waiting for getByRole('status')

```

# Page snapshot

```yaml
- generic [active] [ref=f4e1]:
  - generic [ref=f4e2]:
    - generic [ref=f4e3]:
      - generic [ref=f4e4]:
        - generic [ref=f4e5]:
          - button "뒤로" [ref=f4e6] [cursor=pointer]
          - generic [ref=f4e9]: 예정된 여행
        - link "고치기" [ref=f4e10] [cursor=pointer]:
          - /url: /trips/mBZLCRB2747Q6ZnFh9GB/edit
      - generic [ref=f4e13]:
        - generic [ref=f4e14]:
          - generic [ref=f4e15]: 타이베이 여행
          - generic [ref=f4e16]:
            - generic [ref=f4e17]: 2027.1.10–13 · 3박 4일
            - generic [ref=f4e18]: D-38
        - link "이어서 계획하기 0/5 · 다음은 '언제'" [ref=f4e19] [cursor=pointer]:
          - /url: /trips/mBZLCRB2747Q6ZnFh9GB/plan-next?step=when
          - generic [ref=f4e20]: 이어서 계획하기
          - generic [ref=f4e21]: 0/5 · 다음은 '언제'
        - generic [ref=f4e28]:
          - button "타이베이 Taipei skyline 어디인지 보기" [ref=f4e29] [cursor=pointer]:
            - img "타이베이 Taipei skyline" [ref=f4e30]
            - generic [ref=f4e31]: 타이베이 Taipei skyline
          - generic [ref=f4e34]: 타이베이 대표 사진 · 우리 사진을 올리면 표지가 바뀌어요
        - tablist "여행 보기" [ref=f4e35]:
          - tab "개요" [selected] [ref=f4e36] [cursor=pointer]
          - tab "일정" [ref=f4e37] [cursor=pointer]
          - tab "준비" [ref=f4e38] [cursor=pointer]
          - tab "사진" [ref=f4e39] [cursor=pointer]
        - generic [ref=f4e40]:
          - generic [ref=f4e42]:
            - region "Map" [ref=f4e43]
            - generic: 흑해
            - generic: 필리핀해
            - generic: 태즈먼해
            - generic: 벵골만
            - generic: 남중국해
            - generic: 아라비아해
            - generic: 카리브해
            - generic: 멕시코만
            - generic: 허드슨만
            - generic: 카스피해
            - generic: 알래스카만
            - generic: 홍해
            - generic: 오호츠크해
            - generic: 페르시아만
            - generic: 지중해
            - generic: 산호해
            - generic: 동해
            - generic: 술라웨시해
            - generic: 술루해
            - generic: 발트해
            - generic: 북해
            - generic: 자와해
            - generic: 안다만해
            - generic: 황해
            - generic: 동중국해
            - generic: 아라푸라해
            - generic: 티모르해
            - generic: 타이만
            - generic: 베링해
            - generic: 대한해협
            - generic [aria-hidden]: 타이베이
          - generic [aria-hidden]:
            - generic: 대만
        - button "준비 준비물 목록 만들기 · 가는 길 · 항공권 · 현지어" [ref=f4e44] [cursor=pointer]:
          - generic [ref=f4e48]:
            - text: 준비
            - generic [ref=f4e49]: 준비물 목록 만들기 · 가는 길 · 항공권 · 현지어
        - generic [ref=f4e52]:
          - generic [ref=f4e53]:
            - generic [ref=f4e54]: 우리 계획
            - link "일정 보기" [ref=f4e55] [cursor=pointer]:
              - /url: /trips/mBZLCRB2747Q6ZnFh9GB?tab=plan
          - generic [ref=f4e57]:
            - term [ref=f4e58]: 날짜 없이
            - definition [ref=f4e59]: 1곳
        - generic [ref=f4e60]:
          - heading "떠나기 전 한눈에" [level=2] [ref=f4e61]
          - generic [ref=f4e62]:
            - generic [ref=f4e63]: 1월 날씨와 옷차림
            - generic [ref=f4e64]: 낮 17°·아침 12°쯤 · 긴팔에 가벼운 겉옷 · 가끔 비(작은 우산)
            - generic [ref=f4e65]: 평년 기후예요. 떠나기 보름 전부터는 그날그날 예보로 바뀌어요.
          - generic [ref=f4e67]:
            - generic [ref=f4e68]:
              - generic [ref=f4e69]: 환율 계산
              - generic [ref=f4e70]: 1 대만달러 ≈ 43.5원 · 12.2 기준
            - generic [ref=f4e71]:
              - generic [ref=f4e72]:
                - generic [ref=f4e73]: 원
                - textbox "원화 금액" [ref=f4e74]: "50000"
              - button "그 나라 돈에서 원화로 바꾸기" [ref=f4e75] [cursor=pointer]: ⇄
              - status [ref=f4e76]:
                - generic [ref=f4e77]: 대만달러로 약
                - generic [ref=f4e78]: 1,132 대만달러
            - generic [ref=f4e79]:
              - button "곱하기" [ref=f4e80] [cursor=pointer]: × 개수
              - button "더하기" [ref=f4e81] [cursor=pointer]: ＋ 더하기
              - button "지우기" [ref=f4e82] [cursor=pointer]
              - generic [ref=f4e83]:
                - checkbox "카드 수수료 약 1.5%" [checked] [ref=f4e84]
                - text: 카드 수수료 약 1.5%
            - generic [ref=f4e85]: 수출입은행 매매기준율로 어림한 값이에요. 실제 환전·결제 금액은 조금 달라요.
          - generic [ref=f4e86]:
            - generic [ref=f4e87]: 대표 볼거리 누르면 일정에 들어가요
            - generic [ref=f4e88]:
              - button "스린 야시장, 일정에 있음" [disabled] [ref=f4e89] [cursor=pointer]:
                - generic [aria-hidden] [ref=f4e90]: ✓
                - text: 스린 야시장
              - button "지우펀 일정에 넣기" [ref=f4e91] [cursor=pointer]:
                - generic [aria-hidden] [ref=f4e92]: ＋
                - text: 지우펀
              - button "베이터우 온천 일정에 넣기" [ref=f4e93] [cursor=pointer]:
                - generic [aria-hidden] [ref=f4e94]: ＋
                - text: 베이터우 온천
            - generic [ref=f4e95]: 먹어 볼 것
            - generic [ref=f4e96]:
              - button "샤오롱바오 일정에 넣기" [ref=f4e97] [cursor=pointer]:
                - generic [aria-hidden] [ref=f4e98]: ＋
                - text: 샤오롱바오
              - button "우육면 일정에 넣기" [ref=f4e99] [cursor=pointer]:
                - generic [aria-hidden] [ref=f4e100]: ＋
                - text: 우육면
              - button "망고빙수 일정에 넣기" [ref=f4e101] [cursor=pointer]:
                - generic [aria-hidden] [ref=f4e102]: ＋
                - text: 망고빙수
        - generic [ref=f4e103]:
          - generic [ref=f4e104]:
            - generic [ref=f4e105]: 어디
            - generic [ref=f4e106]: 대만 타이베이
          - generic [ref=f4e109]:
            - generic [ref=f4e110]: 누구와
            - generic [ref=f4e111]: 보라, 영상, mail.bora
          - generic [ref=f4e112]:
            - generic [ref=f4e113]: 남긴 사람
            - generic [ref=f4e114]: 영상
        - generic [ref=f4e115]:
          - heading "메모·글" [level=2] [ref=f4e116]
          - generic [ref=f4e117]:
            - generic [ref=f4e118]:
              - textbox "글 쓰기" [ref=f4e119]:
                - /placeholder: 그날 있었던 일, 기억하고 싶은 말…
              - group "며칠째 이야기" [ref=f4e120]:
                - button "1일째" [ref=f4e121] [cursor=pointer]
                - button "2일째" [ref=f4e122] [cursor=pointer]
                - button "3일째" [ref=f4e123] [cursor=pointer]
                - button "4일째" [ref=f4e124] [cursor=pointer]
              - generic [ref=f4e125]:
                - button "✉ 1년 뒤 우리에게" [ref=f4e126] [cursor=pointer]
                - button "남기기" [disabled] [ref=f4e127]
            - generic [ref=f4e128]: 아직 남긴 글이 없어요.
        - generic [ref=f4e129]:
          - generic [ref=f4e130]:
            - generic [ref=f4e131]: 링크 공개
            - generic [ref=f4e134]: 우리만 보기
          - generic [ref=f4e135]: 앱이 없어도 이 여행을 볼 수 있는 링크를 만들어요. 제목·날짜·장소, 사진과 촬영 날짜·설명, 들른 곳 이름이 보여요. 메모와 글, 함께 간 사람 이름은 넣지 않아요.
          - button "링크 만들기" [ref=f4e136] [cursor=pointer]
        - button "이 여행 지우기" [ref=f4e137] [cursor=pointer]
      - navigation "주 메뉴" [ref=f4e138]:
        - link "홈" [ref=f4e139] [cursor=pointer]:
          - /url: /
        - link "여행" [ref=f4e142] [cursor=pointer]:
          - /url: /trips
        - button "남기기" [ref=f4e145] [cursor=pointer]
        - link "지도" [ref=f4e148] [cursor=pointer]:
          - /url: /map
        - link "새 소식 2개 피드" [ref=f4e151] [cursor=pointer]:
          - /url: /feed
          - generic "새 소식 2개" [ref=f4e155]
          - text: 피드
    - status:
      - generic [ref=f4e156]:
        - generic [ref=f4e157]: "'스린 야시장'를 일정에 넣었어요"
        - button "일정 보기" [ref=f4e158] [cursor=pointer]
  - iframe [aria-hidden] [ref=f4e159]
```

# Test source

```ts
  1249 |     await page.getByTestId('save').click();
  1250 |     await expect(page.getByTestId('trip-title')).toHaveText('엄마랑 강릉');
  1251 |     await page.getByRole('button', { name: '이 여행 지우기' }).click();
  1252 |     await page.getByRole('button', { name: '지우기', exact: true }).click();
  1253 |     await expect(page).toHaveURL(/\/trips$/);
  1254 |     await expect(page.getByTestId('trip-row').filter({ hasText: '엄마랑 강릉' })).toHaveCount(0);
  1255 |     await expect(page.getByTestId('trip-row')).toHaveCount(before - 1);
  1256 |   });
  1257 | 
  1258 |   test('처음 가 보는 나라: 브루나이 한 장 → 4박 5일 → 이 일정으로 계획하기 → 여행 일정에 곳마다 들어간다 (사용자 의견 11-21)', async ({ page }) => {
  1259 |     await signIn(page, OWNER);
  1260 |     await page.goto('/region/country:BRN');
  1261 |     const ft = page.getByTestId('first-time');
  1262 |     await expect(ft).toBeVisible();
  1263 |     await expect(ft).toContainText('브루나이');
  1264 |     await expect(ft.getByTestId('first-facts')).toContainText('무비자 30일');
  1265 |     await expect(ft.getByTestId('first-facts')).toContainText('술을 팔지 않아요');
  1266 |     await expect(ft.getByTestId('first-days').locator('li')).toHaveCount(3);
  1267 |     await ft.getByTestId('first-4').click();
  1268 |     await expect(ft.getByTestId('first-days').locator('li')).toHaveCount(5);
  1269 |     await shot(page, '32-first-time-brunei');
  1270 |     // 대표 볼거리를 누르면 알아보기 창
  1271 |     await ft.getByTestId('first-see').first().click();
  1272 |     await expect(page.getByTestId('spot-detail')).toBeVisible();
  1273 |     await page.getByTestId('spot-detail').click({ position: { x: 5, y: 5 } });
  1274 |     await ft.getByTestId('first-plan').click();
  1275 |     await expect(page).toHaveURL(/\/plan\?place=country.*first=4/);
  1276 |     await page.getByTestId('planner-make').click();
  1277 |     await expect(page).toHaveURL(/\/trips\/[A-Za-z0-9]+\?tab=plan/);
  1278 |     await expect(page.getByText('울루 템부롱 국립공원').first()).toBeVisible();
  1279 |     await expect(page.getByText('캄퐁 아에르').first()).toBeVisible();
  1280 |   });
  1281 | 
  1282 |   test("+ 창: 역 이름도 찾고, '대회역'처럼 한 끗 틀리면 '혹시 이 역인가요?'로 대화역 → 둘레 맛집·볼거리 창 (사용자 의견 11-25)", async ({ page }) => {
  1283 |     await signIn(page, OWNER);
  1284 |     // 역 목록은 뒷단(오픈스트리트맵)에서 받아 폰에 둔다 — 시험에선 폰에 둔 것처럼 넣어 둔다
  1285 |     await page.evaluate(() => {
  1286 |       const list: [string, number, number][] = [['대화역', 37.67597, 126.74717], ['대곡역', 37.63168, 126.81102], ['주엽역', 37.67017, 126.76134], ['강남역', 37.49795, 127.02763], ['강남구청역', 37.51713, 127.04128]];
  1287 |       for (let i = 0; i < 120; i++) list.push([`시험${i}역`, 37 + i / 1000, 127]);
  1288 |       localStorage.setItem('borapin.stations.v1', JSON.stringify({ at: Date.now(), list }));
  1289 |     });
  1290 |     await page.reload();
  1291 |     await page.getByRole('button', { name: '남기기' }).click();
  1292 |     await page.getByTestId('where-search').fill('대회역');
  1293 |     const st = page.getByTestId('where-stations');
  1294 |     await expect(st).toContainText('혹시 이 역인가요?');
  1295 |     await expect(st.getByTestId('where-station').first()).toContainText('대화역');
  1296 |     await expect(page.getByTestId('where-landmark')).toContainText("'대회역' 둘레 보기");
  1297 |     await shot(page, '34-where-station');
  1298 |     // 자동완성: 앞부분만 쳐도
  1299 |     await page.getByTestId('where-search').fill('강남');
  1300 |     await expect(st).not.toContainText('혹시');
  1301 |     await expect(st.getByTestId('where-station')).toHaveText([/강남역/, /강남구청역/]);
  1302 |     // 역을 고르면 그 자리의 알아보기 창
  1303 |     await page.getByTestId('where-search').fill('대화');
  1304 |     await st.getByTestId('where-station').first().click();
  1305 |     const dlg = page.getByRole('dialog', { name: /대화역/ });
  1306 |     await expect(dlg).toBeVisible();
  1307 |     await expect(dlg).toContainText('고양시');
  1308 |   });
  1309 | 
  1310 |   test('계획: 날짜 고르기는 달력. 떠나는 날 → 오는 날을 누르면 몇 박 며칠이 저절로 (사용자 의견 11-25)', async ({ page }) => {
  1311 |     // 환율은 CI가 날마다 받는 값이라 시험에서는 정해 둔 값으로
  1312 |     await page.route('**/data/abroad.json', (r) => r.fulfill({ json: { fx: { TWD: 43.5 }, fxAt: '2026-12-02' } }));
  1313 |     await signIn(page, OWNER);
  1314 |     await page.goto('/plan?place=country:TWN:%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4');
  1315 |     await page.getByRole('button', { name: '날짜 고르기' }).click();
  1316 |     const cal = page.getByTestId('month-calendar');
  1317 |     await expect(cal).toBeVisible();
  1318 |     await expect(page.getByText('며칠', { exact: true })).toHaveCount(0); // 며칠은 달력이 정한다
  1319 |     await cal.getByTestId('mcal-next').click();
  1320 |     await cal.getByRole('gridcell', { name: /^\d+월 10일/ }).click();
  1321 |     await expect(page.getByTestId('mcal-sum')).toContainText('오는 날을 눌러 주세요');
  1322 |     await page.getByTestId('planner-make').click();
  1323 |     await expect(page.getByRole('status')).toContainText('오는 날도 골라 주세요');
  1324 |     await cal.getByRole('gridcell', { name: /^\d+월 13일/ }).click();
  1325 |     await expect(page.getByTestId('mcal-sum')).toContainText('3박 4일');
  1326 |     await expect(cal.getByRole('gridcell', { name: /오는 날/ })).toHaveCount(1);
  1327 |     await shot(page, '33-plan-calendar');
  1328 | 
  1329 |     // 만든 여행의 개요: 떠나기 전 한눈에 — 날씨·환율 계산·대표 볼거리(눌러서 일정에) (사용자 의견 12-03)
  1330 |     await page.getByTestId('planner-make').click();
  1331 |     await expect(page).toHaveURL(/\/trips\/[^/?]+\/plan-next/);
  1332 |     await page.goto(page.url().replace(/\/plan-next.*$/, ''));
  1333 |     const brief = page.getByTestId('trip-brief');
  1334 |     await expect(brief.getByTestId('brief-weather')).toContainText(/낮 \d+°/);
  1335 |     // 환율 계산: 대만 달러 350 × 2 = 700 × 43.5원 = 30,450 → 30,500원. 거꾸로 5만 원은 1,149 대만달러
  1336 |     await expect(brief.getByTestId('fx-rate')).toContainText('43.5원');
  1337 |     await brief.getByTestId('fx-input').fill('350×2');
  1338 |     await expect(brief.getByTestId('fx-out')).toContainText('30,500원');
  1339 |     await brief.getByTestId('fx-fee').check();
  1340 |     await expect(brief.getByTestId('fx-out')).toContainText('30,900원');
  1341 |     await shot(page, '33b-trip-brief');
  1342 |     await brief.getByTestId('fx-swap').click();
  1343 |     await brief.getByTestId('fx-input').fill('50000');
  1344 |     await expect(brief.getByTestId('fx-out')).toContainText(/1,13\d/); // 수수료 1.5% 켠 채: 50000 ÷ (43.5 × 1.015)
  1345 |     // 대표 볼거리를 누르면 일정에 들어가고 ✓로 바뀐다
  1346 |     const pick = brief.getByTestId('brief-pick').first();
  1347 |     const name = (await pick.innerText()).replace('＋', '').trim();
  1348 |     await pick.click();
> 1349 |     await expect(page.getByRole('status')).toContainText('일정에 넣었어요');
       |                                            ^ Error: expect(locator).toContainText(expected) failed
  1350 |     await expect(pick).toBeDisabled();
  1351 |     await page.getByRole('status').getByRole('button', { name: '일정 보기' }).click();
  1352 |     await expect(page.getByTestId('plan-tab')).toContainText(name);
  1353 |   });
  1354 | 
  1355 |   test('어디든 찾아보기: 홈에서 서산을 찾으면 큰 지도에서 서산 창이 열리고, 지도에서 교토를 찾으면 세계로 (사용자 의견 11-21)', async ({ page }) => {
  1356 |     await signIn(page, OWNER);
  1357 |     await page.goto('/');
  1358 |     const box = page.getByTestId('place-search').first();
  1359 |     await box.getByLabel('지역 찾기').fill('서산');
  1360 |     await box.getByRole('option', { name: /서산시/ }).first().click();
  1361 |     await expect(page).toHaveURL(/\/map\?sel=kr%3A|\/map\?sel=kr:/);
  1362 |     const sheet = page.getByTestId('region-sheet');
  1363 |     await expect(sheet.getByTestId('sheet-title')).toContainText('서산');
  1364 |     await expect(sheet.getByTestId('region-info')).toBeVisible();
  1365 |     await shot(page, '31-search-seosan');
  1366 |     // 지도 화면에서: 교토 (도시) → 세계 지도의 일본 교토 창
  1367 |     await sheet.getByRole('button', { name: '닫기' }).first().click();
  1368 |     const mbox = page.getByTestId('place-search');
  1369 |     await mbox.getByLabel('지역 찾기').fill('교토');
  1370 |     await mbox.getByLabel('지역 찾기').press('Enter');
  1371 |     await expect(page.getByRole('tab', { name: '세계' })).toHaveAttribute('aria-selected', 'true');
  1372 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('교토');
  1373 |     // 나라를 고르면 '어느 도시예요?' 칩 → 도시 창으로 (지도는 나라로 칠해도 기록은 도시로)
  1374 |     await mbox.getByLabel('지역 찾기').fill('일본');
  1375 |     await mbox.getByLabel('지역 찾기').press('Enter');
  1376 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('일본');
  1377 |     await page.getByTestId('sheet-cities').getByTestId('sheet-city-오사카').click();
  1378 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('오사카');
  1379 |     await expect(page.getByTestId('sheet-been')).toContainText('다녀왔어요');
  1380 |     // 초성으로도 찾는다
  1381 |     await mbox.getByLabel('지역 찾기').fill('ㄱㄹ');
  1382 |     await expect(mbox.getByRole('option', { name: /강릉/ }).first()).toBeVisible();
  1383 |   });
  1384 | 
  1385 |   test('지역 창의 볼거리를 누르면 알아보기 창에서 가고 싶어요 (아내 의견: 지도보다 사진·소개·후기)', async ({ page }) => {
  1386 |     await signIn(page, OWNER);
  1387 |     // 기록이 많이 쌓인 뒤라 홈은 지도가 아래로 밀려 있다: 큰 지도에서 누른다
  1388 |     await page.goto('/map');
  1389 |     await expectMapDrawn(page);
  1390 |     await tapLngLat(page, 129.06, 35.2);
  1391 |     const sheet = page.getByTestId('region-sheet');
  1392 |     await expect(sheet.getByTestId('sheet-title')).toHaveText('부산');
  1393 |     // 볼거리는 사진 카드: 누르면 지도보다 먼저 '알아보기' 창 (사진·소개·후기·영상, 지도는 맨 아래 접어서) — 아내 의견 11-21
  1394 |     const item = sheet.getByTestId('explore-card').first();
  1395 |     const name = (await item.locator('.explore-name').innerText()).trim();
  1396 |     await item.click();
  1397 |     const dlg = page.getByTestId('spot-detail');
  1398 |     await expect(dlg).toContainText(name);
  1399 |     await expect(dlg.getByTestId('spot-reviews')).toHaveAttribute('href', /search\.naver\.com.*where=blog/);
  1400 |     // 밖으로 나가는 단추는 어디로 가는지 이름에 (사용자 의견 11-22)
  1401 |     await expect(dlg.getByTestId('spot-reviews')).toHaveText('네이버 블로그 후기 보기 ↗');
  1402 |     await expect(dlg.getByTestId('spot-videos')).toHaveAttribute('href', /youtube\.com\/results/);
  1403 |     // 지도는 처음엔 접혀 있다
  1404 |     await expect(dlg.getByTestId('spot-show-map')).toBeVisible();
  1405 |     await dlg.getByTestId('spot-wish').click();
  1406 |     await expect(page.getByRole('status')).toContainText('가고 싶은 곳에 담았어요');
  1407 |     await expect(dlg.getByTestId('spot-wish')).toHaveText(/가고 싶은 곳에 있어요/);
  1408 |     await expect(dlg.getByTestId('spot-wish')).toBeDisabled();
  1409 |     await shot(page, '30-spot-detail-wish');
  1410 |     // 먹거리 카드도 같은 창 (음식이면 '맛집 찾기'가 더 있다)
  1411 |     await dlg.getByRole('button', { name: '닫기' }).click();
  1412 |     await expect(dlg).toHaveCount(0);
  1413 |     const food = sheet.getByTestId('explore-food').first();
  1414 |     if (await food.count()) {
  1415 |       await food.click();
  1416 |       await expect(dlg).toContainText('먹거리');
  1417 |       await expect(dlg.getByRole('link', { name: /맛집 찾기/ })).toBeVisible();
  1418 |       await shot(page, '30b-food-detail');
  1419 |       await dlg.getByRole('button', { name: '닫기' }).click();
  1420 |     }
  1421 |     await page.goto('/wishes');
  1422 |     await expect(page.getByTestId('wish-card').filter({ hasText: '부산' })).toContainText(name);
  1423 |     // 우리 공간: 투어·티켓 찾을 곳 (기본은 누를 때마다 고르기, 한 곳으로 정할 수 있음)
  1424 |     await page.goto('/space');
  1425 |     const tp = page.getByTestId('tour-pref');
  1426 |     await expect(tp.getByRole('button', { name: '누를 때마다 고르기' })).toHaveAttribute('aria-pressed', 'true');
  1427 |     await tp.getByRole('button', { name: '클룩' }).click();
  1428 |     await expect(tp.getByRole('button', { name: '클룩' })).toHaveAttribute('aria-pressed', 'true');
  1429 |   });
  1430 | });
  1431 | 
```