# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.ts >> 보라핀 1단계 >> 지도에서 지역을 눌러 바로 핀 꽂기, 되돌리기, 확대하면 이름
- Location: tests/app.spec.ts:340:3

# Error details

```
Error: expect(locator).toHaveText(expected) failed

Locator: getByTestId('region-sheet').getByTestId('sheet-title')
Expected: "부산"
Timeout: 15000ms
Error: element(s) not found

Call log:
  - Expect "toHaveText" getByTestId('region-sheet').getByTestId('sheet-title') with timeout 15000ms
  - waiting for getByTestId('region-sheet').getByTestId('sheet-title')

```

```yaml
- button "뒤로"
- heading "물어보기" [level=1]
- text: 속초 설악산 어디 갈지, 어디 갔었는지 물어보세요 국내 160곳 여행정보와 가기 좋은 때, 우리 기록에서 바로 찾아 드려요.
- button "요즘 축제"
- button "안 가본 곳 추천"
- button "이번 달 가기 좋은 곳"
- button "다음 여행 언제야"
- button "우리 몇 곳 갔어?"
- button "또 가자고 한 맛집"
- textbox "질문":
  - /placeholder: 강릉 맛집, 작년 여름에 간 곳…
- button "말로 묻기"
- button "묻기" [disabled]
- navigation "주 메뉴":
  - link "홈":
    - /url: /
  - link "여행":
    - /url: /trips
  - button "남기기"
  - link "지도":
    - /url: /map
  - link "피드":
    - /url: /feed
- status
```

# Test source

```ts
  246 |     // 보라로 들어와도 같은 공간
  247 |     await signIn(page, 'bora@example.com');
  248 |     await expect(page.getByTestId('headline')).toBeVisible();
  249 |     await page.goto('/space');
  250 |     await expect(page.getByTestId('space-title')).toHaveText('보라 & 영상');
  251 |   });
  252 | 
  253 |   test('국내 여행 기록 (초성 검색, 연도만)', async ({ page }) => {
  254 |     await signIn(page, OWNER);
  255 |     await page.getByRole('button', { name: '남기기', exact: true }).click();
  256 |     await page.getByRole('menuitem', { name: /다녀온 여행/ }).click();
  257 |     await pickPlace(page, 'ㄱㄹ', '강릉시');
  258 |     await page.getByRole('button', { name: '몇 년', exact: true }).click();
  259 |     await page.getByLabel('연도').selectOption('2024');
  260 |     await page.getByPlaceholder('함께 간 사람 이름 (엄마, 동생…)').fill('엄마');
  261 |     await page.getByRole('button', { name: '추가', exact: true }).click();
  262 |     await shot(page, '03-record');
  263 |     await page.getByTestId('save').click();
  264 |     await expect(page.getByTestId('trip-title')).toHaveText('강릉시 여행');
  265 |     await expect(page.getByText('2024년쯤')).toBeVisible();
  266 |     await expectMapDrawn(page);
  267 |     await shot(page, '04-detail');
  268 |   });
  269 | 
  270 |   test('세계 여행: 나라를 고르면 도시를 여러 곳 고를 수 있다 (대만 → 타이베이·타이중)', async ({ page }) => {
  271 |     await signIn(page, OWNER);
  272 |     await page.goto('/record');
  273 |     await pickPlace(page, '대만', '대만');
  274 |     const chips = page.getByTestId('city-chips');
  275 |     await expect(chips).toContainText('타이베이');
  276 |     await expect(chips).toContainText('가오슝');
  277 |     await page.getByTestId('city-타이베이').click();
  278 |     await page.getByTestId('city-타이중').click();
  279 |     await expect(page.getByRole('button', { name: /타이베이 빼기/ })).toBeVisible();
  280 |     await expect(page.getByRole('button', { name: /타이중 빼기/ })).toBeVisible();
  281 |     // '나라만' 칸은 도시 칸으로 바뀌었다
  282 |     await expect(page.getByRole('button', { name: /^대만 빼기$/ })).toHaveCount(0);
  283 |     // 다시 누르면 뺀다. 도시가 다 빠지면 다시 '나라만'
  284 |     await page.getByTestId('city-타이중').click();
  285 |     await page.getByTestId('city-타이베이').click();
  286 |     await expect(page.getByRole('button', { name: /대만 빼기/ })).toHaveCount(1);
  287 |     await shot(page, '05b-world-cities');
  288 |   });
  289 | 
  290 |   test('해외 여행 기록 (도시, 계절만)', async ({ page }) => {
  291 |     await signIn(page, OWNER);
  292 |     await page.goto('/record');
  293 |     await pickPlace(page, '일본', '일본');
  294 |     // 나라를 고르면 그 나라의 도시가 칩으로 나온다
  295 |     await expect(page.getByTestId('city-chips')).toBeVisible();
  296 |     await page.getByTestId('city-교토').click();
  297 |     await expect(page.getByTestId('city-교토')).toHaveAttribute('aria-pressed', 'true');
  298 |     // 목록에 없는 도시는 직접 적는다
  299 |     await page.getByPlaceholder('목록에 없으면 직접 적기').fill('가나자와');
  300 |     await page.getByRole('button', { name: '도시 넣기' }).click();
  301 |     await expect(page.getByRole('button', { name: /가나자와 빼기/ })).toBeVisible();
  302 |     await page.getByRole('button', { name: /가나자와 빼기/ }).click();
  303 |     await page.getByRole('button', { name: '계절', exact: true }).click();
  304 |     await page.getByLabel('연도').selectOption('2025');
  305 |     await page.getByRole('button', { name: '가을' }).click();
  306 |     await page.getByLabel('제목').fill('교토 단풍 여행');
  307 |     await page.getByTestId('save').click();
  308 |     await expect(page.getByTestId('trip-title')).toHaveText(/교토|일본/);
  309 |   });
  310 | 
  311 |   test('여행 목록과 필터', async ({ page }) => {
  312 |     await signIn(page, OWNER);
  313 |     await page.goto('/trips');
  314 |     await expect(page.getByTestId('trip-row')).toHaveCount(2);
  315 |     await page.getByRole('button', { name: /^해외/ }).click();
  316 |     await expect(page.getByTestId('trip-row')).toHaveCount(1);
  317 |     await page.getByRole('button', { name: /^전체/ }).click();
  318 |     await shot(page, '05-trips');
  319 |   });
  320 | 
  321 |   test('홈 통계와 지도', async ({ page }) => {
  322 |     await signIn(page, OWNER);
  323 |     // 횟수는 우리말로 (times): '2번'이 아니라 '두 번'
  324 |     await expect(page.getByTestId('headline')).toContainText('두 번의 여행, 핀 2개 꽂았어요');
  325 |     await expectMapDrawn(page);
  326 |     await shot(page, '06-home');
  327 |     await page.goto('/map');
  328 |     await expect(page.getByTestId('map-stats')).toContainText('시·군 1/160');
  329 |     await expect(page.getByTestId('map-stats')).toContainText('광역 1/16');
  330 |     await expectMapDrawn(page);
  331 |     await page.waitForTimeout(800);
  332 |     await shot(page, '07-map');
  333 |     await page.getByRole('tab', { name: '세계' }).click();
  334 |     await expect(page.getByTestId('map-stats')).toContainText('나라 1');
  335 |     await page.waitForTimeout(1200);
  336 |     await expectMapDrawn(page);
  337 |     await shot(page, '08-map-world');
  338 |   });
  339 | 
  340 |   test('지도에서 지역을 눌러 바로 핀 꽂기, 되돌리기, 확대하면 이름', async ({ page }) => {
  341 |     await signIn(page, OWNER);
  342 |     await expectMapDrawn(page);
  343 |     // 부산을 누른다
  344 |     await tapLngLat(page, 129.06, 35.2);
  345 |     const sheet = page.getByTestId('region-sheet');
> 346 |     await expect(sheet.getByTestId('sheet-title')).toHaveText('부산');
      |                                                    ^ Error: expect(locator).toHaveText(expected) failed
  347 |     await expect(sheet).toContainText('아직 안 가본 곳');
  348 |     // 여행정보: 볼거리·먹거리, 더보기로 구·군
  349 |     const info = sheet.getByTestId('region-info');
  350 |     await expect(info).toContainText('볼거리');
  351 |     await info.getByRole('button', { name: /더보기/ }).click();
  352 |     await expect(info).toContainText('해운대구');
  353 |     await shot(page, '09a-region-info');
  354 |     await info.getByRole('button', { name: '접기' }).click();
  355 |     await sheet.getByTestId('sheet-been').click();
  356 |     await sheet.getByTestId('quick-pin').click();
  357 |     await expect(page.getByRole('status')).toContainText('부산에 핀을 꽂았어요');
  358 |     await expect(sheet).toContainText('다녀왔어요');
  359 |     await expect(sheet.getByTestId('trip-row')).toHaveCount(1);
  360 |     // 되돌리기
  361 |     await page.getByRole('button', { name: '되돌리기' }).click();
  362 |     await expect(sheet).toContainText('아직 안 가본 곳');
  363 |     await expect(sheet.getByTestId('trip-row')).toHaveCount(0);
  364 |     // 다시 꽂아 둔다
  365 |     await sheet.getByTestId('sheet-been').click();
  366 |     await sheet.getByTestId('quick-pin').click();
  367 |     await expect(sheet.getByTestId('trip-row')).toHaveCount(1);
  368 |     // 꽃 지도: 핀만 꽂아도 고장 꽃 따라 보랏빛으로 물들기 시작 (지도 칸 자료에 물빛 색이 들어가고, 시트에 한 줄)
  369 |     await expect(sheet.getByTestId('plant-line')).toContainText('보랏빛으로 물들기 시작했어요');
  370 |     await expect.poll(() => page.evaluate(() => {
  371 |       const m = (window as unknown as { __map: { querySourceFeatures: (s: string) => { properties: Record<string, unknown> }[] } }).__map;
  372 |       return m.querySourceFeatures('kr').find((f) => f.properties.cell === '26')?.properties.wash ?? null;
  373 |     })).toMatch(/^#[0-9A-F]{6}$/);
  374 |     await expect(page.getByTestId('headline')).toContainText('세 번의 여행, 핀 3개 꽂았어요');
  375 |     await shot(page, '09-sheet');
  376 |     await sheet.getByRole('button', { name: '닫기' }).click();
  377 |     await expect(sheet).toHaveCount(0);
  378 | 
  379 |     // 확대하면 시·군 이름이 보이고, 다녀온 곳은 진하게
  380 |     await page.evaluate(() => (window as unknown as { __map: { jumpTo: (o: object) => void } }).__map.jumpTo({ center: [128.95, 35.25], zoom: 7.6 }));
  381 |     // 이름표는 숨길 때 지우지 않고 display:none으로 두므로(끌 때 같이 움직이게), 보이는 것만 고른다
  382 |     const busan = page.locator('.map-label:visible', { hasText: /^부산$/ });
  383 |     await expect(busan).toBeVisible();
  384 |     await expect(busan).toHaveClass(/\bon\b/);
  385 |     await expect(page.locator('.map-label:visible', { hasText: /^김해시$/ })).toBeVisible();
  386 |     await page.getByTestId('map').first().scrollIntoViewIfNeeded();
  387 |     await shot(page, '09b-labels-cells');
  388 | 
  389 |     // 큰 지도: 중간 확대에서는 도 이름
  390 |     await page.goto('/map');
  391 |     await expectMapDrawn(page);
  392 |     await page.evaluate(() => (window as unknown as { __map: { jumpTo: (o: object) => void } }).__map.jumpTo({ center: [127.9, 36.3], zoom: 6.1 }));
  393 |     await expect(page.locator('.map-label.province', { hasText: '강원' })).toHaveClass(/\bon\b/);
  394 |     await expect(page.locator('.map-label.province', { hasText: '경남' })).toBeVisible();
  395 |     await expect(page.locator('.map-label.province', { hasText: '경남' })).not.toHaveClass(/\bon\b/);
  396 |     await shot(page, '09c-labels-provinces');
  397 | 
  398 |     // 세계: 나라 이름, 다녀온 일본은 진하게
  399 |     await page.getByRole('tab', { name: '세계' }).click();
  400 |     await page.waitForTimeout(900);
  401 |     await page.evaluate(() => (window as unknown as { __map: { jumpTo: (o: object) => void } }).__map.jumpTo({ center: [131, 35], zoom: 3.4 }));
  402 |     await expect(page.locator('.map-label.country', { hasText: /^일본$/ })).toHaveClass(/\bon\b/);
  403 |     await expect(page.locator('.map-label.country', { hasText: /^한국$/ })).toHaveClass(/\bon\b/);
  404 |     await shot(page, '09d-labels-world');
  405 | 
  406 |     // 우리 공간에는 더 이상 가져오기 버튼이 없다
  407 |     await page.goto('/space');
  408 |     await expect(page.getByText('백업 파일 내려받기')).toBeVisible();
  409 |     await expect(page.getByText(/가져오기/)).toHaveCount(0);
  410 |   });
  411 | 
  412 |   test('가고 싶은 곳: 지도에서 담기, 고치기, 여행 만들기, 깃발, 뽑기', async ({ page }) => {
  413 |     await signIn(page, OWNER);
  414 |     // 비어 있으면 홈에 이번 달 추천 3곳
  415 |     const homeWishes = page.getByTestId('home-wishes');
  416 |     await expect(homeWishes).toContainText('가고 싶은 곳 3곳만 담아볼까요?');
  417 |     await expect(homeWishes.getByRole('button', { name: '가고 싶어요' })).toHaveCount(3);
  418 |     await expectMapDrawn(page);
  419 |     // 추천지 이름을 누르면 지도의 지역 창이 열려 자세히 보고 바로 기록할 수 있다
  420 |     const firstPick = homeWishes.getByTestId('pick-detail').first();
  421 |     const pickName = (await firstPick.getAttribute('aria-label'))!.replace(' 자세히 보기', '');
  422 |     await firstPick.click();
  423 |     await expect(page).toHaveURL(/\/map\?sel=/);
  424 |     // 창 제목은 '전북 순창'처럼 시·군을 뗀 이름: 앞 두 글자(지역 이름 첫머리)로 맞춰 본다
  425 |     await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText(pickName.split(' ').pop()!.slice(0, 2));
  426 |     // 말은 둘뿐: 다녀왔어요 → 핀만 / 다녀온 여행 / 다녀온 가게 (사용자 의견 11-22)
  427 |     await page.getByTestId('region-sheet').getByTestId('sheet-been').click();
  428 |     await expect(page.getByTestId('region-sheet').getByRole('menuitem', { name: /다녀온 여행 남기기/ })).toHaveAttribute('href', /\/record\?place=kr:/);
  429 |     await page.getByTestId('region-sheet').getByTestId('sheet-been').click();
  430 |     // 오늘의 추천 사진 카드에도 자세히·계획하기 (추천은 안 가 본 곳이라 기록 대신 계획)
  431 |     await page.goto('/');
  432 |     await expect(page.getByTestId('month-pick-detail')).toBeVisible();
  433 |     await expect(page.getByTestId('month-pick-plan')).toHaveAttribute('href', /\/plan\?place=kr:\d+/);
  434 |     await expect(page.getByTestId('month-pick-record')).toHaveCount(0);
  435 |     await expectMapDrawn(page);
  436 | 
  437 |     // 지도에서 제주를 눌러 하트로 담기 → 알림의 '메모 쓰기'
  438 |     await tapLngLat(page, 126.55, 33.38);
  439 |     const sheet = page.getByTestId('region-sheet');
  440 |     await expect(sheet.getByTestId('sheet-title')).toHaveText('제주');
  441 |     await sheet.getByTestId('sheet-want').click();
  442 |     await sheet.getByTestId('sheet-wish').click();
  443 |     await expect(page.getByRole('status')).toContainText('가고 싶은 곳에 담았어요');
  444 |     await page.getByRole('button', { name: '메모 쓰기' }).click();
  445 |     await expect(page).toHaveURL(/\/wishes\/[A-Za-z0-9]+$/);
  446 | 
```