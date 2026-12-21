import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

const OWNER = 'ysangyn@gmail.com';
const SHOTS = 'test-results/screens';
fs.mkdirSync(SHOTS, { recursive: true });
const shot = (page: Page, name: string) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

// 화면에서 난 오류는 모두 모아 두었다가 테스트 끝에 확인한다
const IGNORED = [/permission[-_ ]denied/i, /Missing or insufficient permissions/i];
let problems: string[] = [];
/** 이 테스트에서 일부러 내는 오류 응답 (예: 틀린 비밀번호) */
let expected: RegExp[] = [];
test.beforeEach(({ page }) => {
  problems = [];
  expected = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}\n${(e.stack ?? '').split('\n').slice(0, 6).join('\n')}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORED.some((r) => r.test(m.text()))) problems.push(`console: ${m.text().slice(0, 300)}`);
  });
  page.on('response', (r) => {
    if ((r.status() === 404 || r.status() === 400 || r.status() >= 500) && !expected.some((x) => x.test(r.url()))) problems.push(`${r.status()}: ${r.url().slice(0, 160)}`);
  });
});
test.afterEach(() => {
  // 일부러 낸 오류 응답은 브라우저도 콘솔에 'Failed to load resource'로 남긴다
  if (expected.length) problems = problems.filter((p) => !/^console: Failed to load resource: the server responded with a status of 400/.test(p));
  expect(problems, problems.join('\n')).toEqual([]);
});

/** 지도가 실제로 경계를 그렸는지 (그려진 칸 수 > 0) */
async function expectMapDrawn(page: Page) {
  await expect(page.getByTestId('map').first()).toHaveAttribute('data-features', /^[1-9]\d*$/, { timeout: 20_000 });
}

/** 지도 위 경도·위도 지점을 누른다 */
async function tapLngLat(page: Page, lng: number, lat: number) {
  const project = () => page.evaluate(([x, y]) => (window as unknown as { __map: { project: (l: [number, number]) => { x: number; y: number } } }).__map.project([x, y]), [lng, lat] as [number, number]);
  // 사람처럼: 지도가 화면 아래에 걸쳐 있으면 먼저 지도까지 내린다 (홈 위에 찾기 칸이 생겨 지도가 내려갔다)
  await page.getByTestId('map').first().scrollIntoViewIfNeeded();
  const box = await page.getByTestId('map').first().boundingBox();
  if (!box) throw new Error('지도가 없어요');
  let pt = await project();
  // 홈 지도는 최근 핀 둘레만 보여 주므로, 누를 곳이 화면 밖이면 사람처럼 '전체 보기'를 먼저 누른다
  if (pt.x < 0 || pt.y < 0 || pt.x > box.width || pt.y > box.height) {
    await page.getByRole('button', { name: '전체 보기' }).click();
    await page.waitForFunction(() => (window as unknown as { __map: { isMoving: () => boolean } }).__map.isMoving() === false);
    await page.waitForTimeout(150);
    pt = await project();
  }
  await page.mouse.click(box.x + pt.x, box.y + pt.y);
}

async function signIn(page: Page, email: string) {
  await page.goto('/');
  await page.waitForFunction(() => typeof (window as unknown as { __testSignIn?: unknown }).__testSignIn === 'function');
  await page.evaluate((e) => (window as unknown as { __testSignIn: (e: string) => Promise<void> }).__testSignIn(e), email);
}

async function pickPlace(page: Page, q: string, label: string) {
  await page.getByLabel('어디 검색').fill(q);
  await page.getByRole('option', { name: new RegExp(label) }).first().click();
}

test.describe.serial('보라핀 1단계', () => {
  test('로그인 화면', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('login')).toBeVisible();
    await shot(page, '01-login');
  });

  test('주인 계정으로 들어오면 빈 홈', async ({ page }) => {
    await signIn(page, OWNER);
    await expect(page.getByTestId('headline')).toHaveText('첫 핀을 꽂아 볼까요?');
    await expectMapDrawn(page);
    await shot(page, '02-home-empty');
  });

  test('기록이 없으면 빈 상태 카드가 지도 바로 아래(물어보기 다음)에, 묶음은 그 뒤에', async ({ page }) => {
    await signIn(page, OWNER);
    await expectMapDrawn(page);
    const empty = page.getByTestId('home-empty');
    await expect(empty).toBeVisible();
    await expect(empty).toContainText('아직 기록이 없어요');
    // 안내 글은 실제 흐름대로: 지역을 누르면 '핀 꽂기 단추'가 나온다 (바로 꽂히지 않는다)
    await expect(empty).toContainText('핀 꽂기 단추가 나와요');
    await expect(page.getByTestId('map-hint')).toContainText('지역을 누르면 핀 꽂기 단추가 나와요');
    await expect(page.getByTestId('map-hint')).not.toContainText('⛶');
    const map = (await page.locator('.map-card').boundingBox())!;
    const ask = (await page.getByTestId('home-ask').boundingBox())!;
    const card = (await empty.boundingBox())!;
    const hub = (await page.getByTestId('next-hub').boundingBox())!;
    expect(card.y).toBeGreaterThan(map.y + map.height);
    expect(card.y).toBeGreaterThan(ask.y + ask.height);
    expect(card.y + card.height).toBeLessThanOrEqual(hub.y + 1);
    // 기록이 없을 땐 '최근에 남긴 기록' 빈 칸을 또 보여 주지 않는다
    await expect(page.getByRole('heading', { name: '최근에 남긴 기록' })).toHaveCount(0);
    // 홈 위 돋보기는 없다 (입력칸과 떠 있는 보라가 물어보기 입구)
    await expect(page.locator('.topbar').getByRole('link', { name: '물어보기' })).toHaveCount(0);
    await expect(page.getByTestId('home-ask').getByLabel('물어보기')).toBeVisible();
    await expect(page.getByTestId('home-more')).toHaveCount(0);
    // '다가오는 여행' 칸은 없고(묶음이 맡음), 가고 싶은 곳이 없으면 '여행지 뽑기'는 뽑기를 바로 연다
    await expect(page.getByText('다가오는 여행', { exact: true })).toHaveCount(0);
    const nextHub = page.getByTestId('next-hub');
    await expect(nextHub.getByRole('link', { name: '여행지 뽑기' })).toHaveAttribute('href', '/wishes?find=dice');
    // 해외 예정 여행이 없으면 오늘의 영어는 큰 카드 대신 한 줄 링크
    await expect(nextHub.getByTestId('hub-english')).toHaveCount(0);
    await expect(nextHub.getByTestId('hub-english-line')).toHaveAttribute('href', '/study');
    await nextHub.getByRole('link', { name: '여행지 뽑기' }).click();
    await expect(page.getByTestId('dice-roll')).toBeVisible();
  });

  test('피드는 둘의 소식만: 일반 소식 묶음이 없고, 비어 있으면 다음 단추가 있다', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/feed');
    await expect(page.getByTestId('feed')).toBeVisible();
    await expect(page.getByTestId('feed-empty')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('news-digest')).toHaveCount(0);
    await expect(page.getByTestId('feed-empty-wish')).toHaveAttribute('href', '/wishes');
    await page.getByTestId('feed-empty-record').click();
    await expect(page).toHaveURL(/\/record$/);
  });

  test('초대 링크: 관리자가 만들고 → 링크로 온 사람이 로그인하면 바로 들어온다 (한 번만)', async ({ page, browser }) => {
    await signIn(page, OWNER);
    await page.goto('/space');
    await page.getByLabel('초대 이름').fill('막내');
    await page.getByTestId('invite-make').click();
    await expect(page.getByRole('status')).toContainText('초대 링크를 만들었어요');
    const row = page.getByTestId('invite-row').first();
    await expect(row).toContainText('막내 초대');
    const url = (await row.getByTestId('invite-url').textContent())!.trim();
    expect(url).toMatch(/\/join\/[a-z0-9]{8,}$/);
    await shot(page, '02b-invite');

    // 새 사람: 링크를 열면 로그인 화면에 '초대 링크로 오셨네요', 로그인하면 들어가기 화면 → 들어가기
    const ctx = await browser.newContext({ locale: 'ko-KR' });
    const p2 = await ctx.newPage();
    await p2.goto(url);
    await expect(p2.getByTestId('login-invite')).toBeVisible();
    await p2.waitForFunction(() => typeof (window as unknown as { __testSignIn?: unknown }).__testSignIn === 'function');
    await p2.evaluate(() => (window as unknown as { __testSignIn: (e: string) => Promise<void> }).__testSignIn('newbie@example.com'));
    await expect(p2.getByTestId('join')).toContainText('보라핀에 초대받았어요');
    await expect(p2.getByTestId('join')).toContainText('막내');
    await shot(p2, '02c-join');
    await p2.getByTestId('join-go').click();
    // 처음 들어오면 환영 3장면: 어서 와요 → 내 이름(바꾸면 공간 문서의 names에 내 칸만) → 우리 집 → 지도
    await expect(p2.getByTestId('welcome')).toBeVisible({ timeout: 20_000 });
    await expect(p2.getByTestId('welcome')).toContainText('어서 와요');
    await p2.getByTestId('welcome-next').click();
    await p2.getByLabel('내 이름').fill('막내둥이');
    await p2.getByTestId('welcome-name-next').click();
    await expect(p2.getByRole('status')).toContainText('막내둥이로 불려요');
    await p2.getByTestId('welcome-done').click();
    await expect(p2.getByTestId('headline')).toBeVisible({ timeout: 20_000 });
    await p2.goto('/space');
    await expect(p2.getByText('막내둥이', { exact: true })).toBeVisible();
    await ctx.close();
    // 관리자 화면에서 그 링크는 사라졌고(한 번 쓰면 끝), 막내가 함께 쓰는 사람에 있다
    await page.reload();
    await expect(page.getByTestId('invite-row')).toHaveCount(0);
    await expect(page.getByText('newbie@example.com')).toBeVisible();
    // 정리: 막내를 빼서 다음 시험들이 둘만 있는 공간을 보게
    await page.getByLabel('newbie@example.com 빼기').click();
    await page.getByRole('button', { name: '빼기', exact: true }).click();
    await expect(page.getByText('newbie@example.com')).toHaveCount(0);
  });

  test('새 공간 열어 주기: 주인이 링크를 만들고 → 받은 사람은 우리와 따로 쓰는 자기 공간의 관리자가 된다', async ({ page, browser }) => {
    await signIn(page, OWNER);
    await page.goto('/space');
    const sec = page.getByTestId('new-space-section');
    await sec.getByLabel('새 공간 받는 사람 이름').fill('처제');
    await sec.getByLabel('새 공간 이름').fill('꿈꾸는파랑새');
    await sec.getByTestId('new-space-make').click();
    await expect(page.getByRole('status')).toContainText('새 공간 링크를 만들었어요');
    const row = sec.getByTestId('invite-row').first();
    await expect(row).toContainText('꿈꾸는파랑새 열어 주기');
    const url = (await row.getByTestId('invite-url').textContent())!.trim();
    expect(url).toMatch(/\/join\/[a-z0-9]{8,}$/);
    // 우리 공간 초대 목록에는 섞이지 않는다
    await expect(page.getByTestId('invite-section').getByTestId('invite-row')).toHaveCount(0);
    await shot(page, '02d-new-space-link');

    // 받은 사람: 링크 → 로그인 → '새로 시작해요' → 들어가기 → 환영 → 홈
    const ctx = await browser.newContext({ locale: 'ko-KR' });
    const p2 = await ctx.newPage();
    await p2.goto(url);
    await expect(p2.getByTestId('login-invite')).toBeVisible();
    await p2.waitForFunction(() => typeof (window as unknown as { __testSignIn?: unknown }).__testSignIn === 'function');
    await p2.evaluate(() => (window as unknown as { __testSignIn: (e: string) => Promise<void> }).__testSignIn('sister@example.com'));
    await expect(p2.getByTestId('join-title')).toHaveText('보라핀을 새로 시작해요');
    await expect(p2.getByTestId('join')).toContainText('처제');
    await shot(p2, '02e-join-new-space');
    await p2.getByTestId('join-go').click();
    await expect(p2.getByTestId('welcome')).toBeVisible({ timeout: 20_000 });
    await p2.getByTestId('welcome-next').click();
    // 초대장에 적힌 이름('처제')이 이미 들어가 있다. 바꾸면 이 공간의 내 구성원 문서에 (옛 목록이 아니라)
    await expect(p2.getByLabel('내 이름')).toHaveValue('처제');
    await p2.getByLabel('내 이름').fill('파랑새');
    await p2.getByTestId('welcome-name-next').click();
    await expect(p2.getByRole('status')).toContainText('파랑새로 불려요');
    await p2.getByTestId('welcome-done').click();
    await expect(p2.getByTestId('headline')).toBeVisible({ timeout: 20_000 });
    // 설정: 함께 쓰는 사람은 나 하나(관리자). 우리 공간 사람은 보이지 않고, 새 공간 열어 주기는 주인에게만
    await p2.goto('/space');
    await expect(p2.getByText('sister@example.com', { exact: true })).toBeVisible();
    await expect(p2.getByText('파랑새', { exact: true }).first()).toBeVisible();
    await expect(p2.getByText(OWNER)).toHaveCount(0);
    await expect(p2.getByText('관리자', { exact: true }).first()).toBeVisible();
    await expect(p2.getByTestId('new-space-section')).toHaveCount(0);
    await expect(p2.getByTestId('admin-link')).toHaveCount(0);
    // 자기 공간에 짝을 들이는 초대 링크를 만든다
    await p2.getByLabel('초대 이름').fill('제부');
    await p2.getByTestId('invite-make').click();
    await expect(p2.getByTestId('invite-row').first()).toContainText('제부 초대');
    await shot(p2, '02f-new-space-settings');
    await ctx.close();
    // 주인 화면: 그 링크는 쓰여서 사라졌고, 우리 함께 쓰는 사람에 처제는 없다
    await page.reload();
    await expect(page.getByTestId('new-space-section').getByTestId('invite-row')).toHaveCount(0);
    await expect(page.getByText('sister@example.com')).toHaveCount(0);
  });

  test('초대 안 된 계정은 막고, 이름과 함께 추가하면 들어와 같은 공간을 본다', async ({ page }) => {
    await signIn(page, 'stranger@example.com');
    await expect(page.getByText('아직 초대되지 않은 계정이에요')).toBeVisible();
    // 다음에 뭘 해야 하는지와 복사할 메일 주소가 보인다
    await expect(page.getByText(/우리 공간 → 함께 쓰는 사람 → 추가/)).toBeVisible();
    await expect(page.getByTestId('denied-mail')).toContainText('stranger@example.com');
    await shot(page, '10-denied');
    await page.getByRole('button', { name: '다른 계정으로 로그인' }).click();
    await signIn(page, OWNER);
    // 혼자일 때는 내 이름만 (박아 둔 '보라 & 영상'이 아니라)
    await page.goto('/space');
    await expect(page.getByTestId('space-title')).toHaveText('영상');
    await expect(page.getByTestId('avatars').first()).toHaveAttribute('aria-label', '영상');
    await page.getByLabel('추가할 계정').fill('bora@example.com');
    await page.getByRole('textbox', { name: '부를 이름' }).fill('보라');
    await page.getByRole('button', { name: '추가', exact: true }).click();
    await expect(page.getByText('bora@example.com', { exact: false }).first()).toBeVisible();
    await expect(page.getByTestId('space-title')).toHaveText('보라 & 영상');
    await shot(page, '11-space');
    await page.getByRole('button', { name: '로그아웃' }).click();
    // 보라로 들어와도 같은 공간
    await signIn(page, 'bora@example.com');
    await expect(page.getByTestId('headline')).toBeVisible();
    await page.goto('/space');
    await expect(page.getByTestId('space-title')).toHaveText('보라 & 영상');
  });

  test('국내 여행 기록 (초성 검색, 연도만)', async ({ page }) => {
    await signIn(page, OWNER);
    await page.getByRole('button', { name: '남기기', exact: true }).click();
    await page.getByRole('menuitem', { name: /다녀온 여행/ }).click();
    await pickPlace(page, 'ㄱㄹ', '강릉시');
    await page.getByRole('button', { name: '몇 년', exact: true }).click();
    await page.getByLabel('연도').selectOption('2024');
    await page.getByPlaceholder('함께 간 사람 이름 (엄마, 동생…)').fill('엄마');
    await page.getByRole('button', { name: '추가', exact: true }).click();
    await shot(page, '03-record');
    await page.getByTestId('save').click();
    await expect(page.getByTestId('trip-title')).toHaveText('강릉시 여행');
    await expect(page.getByText('2024년쯤')).toBeVisible();
    await expectMapDrawn(page);
    await shot(page, '04-detail');
  });

  test('세계 여행: 나라를 고르면 도시를 여러 곳 고를 수 있다 (대만 → 타이베이·타이중)', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/record');
    await pickPlace(page, '대만', '대만');
    const chips = page.getByTestId('city-chips');
    await expect(chips).toContainText('타이베이');
    await expect(chips).toContainText('가오슝');
    await page.getByTestId('city-타이베이').click();
    await page.getByTestId('city-타이중').click();
    await expect(page.getByRole('button', { name: /타이베이 빼기/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /타이중 빼기/ })).toBeVisible();
    // '나라만' 칸은 도시 칸으로 바뀌었다
    await expect(page.getByRole('button', { name: /^대만 빼기$/ })).toHaveCount(0);
    // 다시 누르면 뺀다. 도시가 다 빠지면 다시 '나라만'
    await page.getByTestId('city-타이중').click();
    await page.getByTestId('city-타이베이').click();
    await expect(page.getByRole('button', { name: /대만 빼기/ })).toHaveCount(1);
    await shot(page, '05b-world-cities');
  });

  test('해외 여행 기록 (도시, 계절만)', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/record');
    await pickPlace(page, '일본', '일본');
    // 나라를 고르면 그 나라의 도시가 칩으로 나온다
    await expect(page.getByTestId('city-chips')).toBeVisible();
    await page.getByTestId('city-교토').click();
    await expect(page.getByTestId('city-교토')).toHaveAttribute('aria-pressed', 'true');
    // 목록에 없는 도시는 직접 적는다
    await page.getByPlaceholder('목록에 없으면 직접 적기').fill('가나자와');
    await page.getByRole('button', { name: '도시 넣기' }).click();
    await expect(page.getByRole('button', { name: /가나자와 빼기/ })).toBeVisible();
    await page.getByRole('button', { name: /가나자와 빼기/ }).click();
    await page.getByRole('button', { name: '계절', exact: true }).click();
    await page.getByLabel('연도').selectOption('2025');
    await page.getByRole('button', { name: '가을' }).click();
    await page.getByLabel('제목').fill('교토 단풍 여행');
    await page.getByTestId('save').click();
    await expect(page.getByTestId('trip-title')).toHaveText(/교토|일본/);
  });

  test('여행 목록과 필터', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/trips');
    await expect(page.getByTestId('trip-row')).toHaveCount(2);
    await page.getByRole('button', { name: /^해외/ }).click();
    await expect(page.getByTestId('trip-row')).toHaveCount(1);
    await page.getByRole('button', { name: /^전체/ }).click();
    await shot(page, '05-trips');
  });

  test('홈 통계와 지도', async ({ page }) => {
    await signIn(page, OWNER);
    // 횟수는 우리말로 (times): '2번'이 아니라 '두 번'
    await expect(page.getByTestId('headline')).toContainText('두 번의 여행, 핀 2개 꽂았어요');
    await expectMapDrawn(page);
    await shot(page, '06-home');
    await page.goto('/map');
    await expect(page.getByTestId('map-stats')).toContainText('시·군 1/160');
    await expect(page.getByTestId('map-stats')).toContainText('광역 1/16');
    await expectMapDrawn(page);
    await page.waitForTimeout(800);
    await shot(page, '07-map');
    await page.getByRole('tab', { name: '세계' }).click();
    await expect(page.getByTestId('map-stats')).toContainText('나라 1');
    await page.waitForTimeout(1200);
    await expectMapDrawn(page);
    await shot(page, '08-map-world');
  });

  test('지도에서 지역을 눌러 바로 핀 꽂기, 되돌리기, 확대하면 이름', async ({ page }) => {
    await signIn(page, OWNER);
    await expectMapDrawn(page);
    // 부산을 누른다
    await tapLngLat(page, 129.06, 35.2);
    const sheet = page.getByTestId('region-sheet');
    await expect(sheet.getByTestId('sheet-title')).toHaveText('부산');
    await expect(sheet).toContainText('아직 안 가본 곳');
    // 여행정보: 볼거리·먹거리, 더보기로 구·군
    const info = sheet.getByTestId('region-info');
    await expect(info).toContainText('볼거리');
    await info.getByRole('button', { name: /더보기/ }).click();
    await expect(info).toContainText('해운대구');
    await shot(page, '09a-region-info');
    await info.getByRole('button', { name: '접기' }).click();
    await sheet.getByTestId('sheet-been').click();
    await sheet.getByTestId('quick-pin').click();
    await expect(page.getByRole('status')).toContainText('부산에 핀을 꽂았어요');
    await expect(sheet).toContainText('다녀왔어요');
    await expect(sheet.getByTestId('trip-row')).toHaveCount(1);
    // 되돌리기
    await page.getByRole('button', { name: '되돌리기' }).click();
    await expect(sheet).toContainText('아직 안 가본 곳');
    await expect(sheet.getByTestId('trip-row')).toHaveCount(0);
    // 다시 꽂아 둔다
    await sheet.getByTestId('sheet-been').click();
    await sheet.getByTestId('quick-pin').click();
    await expect(sheet.getByTestId('trip-row')).toHaveCount(1);
    // 꽃 지도: 핀만 꽂아도 고장 꽃 따라 보랏빛으로 물들기 시작 (지도 칸 자료에 물빛 색이 들어가고, 시트에 한 줄)
    await expect(sheet.getByTestId('plant-line')).toContainText('보랏빛으로 물들기 시작했어요');
    await expect.poll(() => page.evaluate(() => {
      const m = (window as unknown as { __map: { querySourceFeatures: (s: string) => { properties: Record<string, unknown> }[] } }).__map;
      return m.querySourceFeatures('kr').find((f) => f.properties.cell === '26')?.properties.wash ?? null;
    })).toMatch(/^#[0-9A-F]{6}$/);
    await expect(page.getByTestId('headline')).toContainText('세 번의 여행, 핀 3개 꽂았어요');
    await shot(page, '09-sheet');
    await sheet.getByRole('button', { name: '닫기' }).click();
    await expect(sheet).toHaveCount(0);

    // 확대하면 시·군 이름이 보이고, 다녀온 곳은 진하게
    await page.evaluate(() => (window as unknown as { __map: { jumpTo: (o: object) => void } }).__map.jumpTo({ center: [128.95, 35.25], zoom: 7.6 }));
    // 이름표는 숨길 때 지우지 않고 display:none으로 두므로(끌 때 같이 움직이게), 보이는 것만 고른다
    const busan = page.locator('.map-label:visible', { hasText: /^부산$/ });
    await expect(busan).toBeVisible();
    await expect(busan).toHaveClass(/\bon\b/);
    await expect(page.locator('.map-label:visible', { hasText: /^김해시$/ })).toBeVisible();
    await page.getByTestId('map').first().scrollIntoViewIfNeeded();
    await shot(page, '09b-labels-cells');

    // 큰 지도: 중간 확대에서는 도 이름
    await page.goto('/map');
    await expectMapDrawn(page);
    await page.evaluate(() => (window as unknown as { __map: { jumpTo: (o: object) => void } }).__map.jumpTo({ center: [127.9, 36.3], zoom: 6.1 }));
    await expect(page.locator('.map-label.province', { hasText: '강원' })).toHaveClass(/\bon\b/);
    await expect(page.locator('.map-label.province', { hasText: '경남' })).toBeVisible();
    await expect(page.locator('.map-label.province', { hasText: '경남' })).not.toHaveClass(/\bon\b/);
    await shot(page, '09c-labels-provinces');

    // 세계: 나라 이름, 다녀온 일본은 진하게
    await page.getByRole('tab', { name: '세계' }).click();
    await page.waitForTimeout(900);
    await page.evaluate(() => (window as unknown as { __map: { jumpTo: (o: object) => void } }).__map.jumpTo({ center: [131, 35], zoom: 3.4 }));
    await expect(page.locator('.map-label.country', { hasText: /^일본$/ })).toHaveClass(/\bon\b/);
    await expect(page.locator('.map-label.country', { hasText: /^한국$/ })).toHaveClass(/\bon\b/);
    await shot(page, '09d-labels-world');

    // 우리 공간에는 더 이상 가져오기 버튼이 없다
    await page.goto('/space');
    await expect(page.getByText('백업 파일 내려받기')).toBeVisible();
    await expect(page.getByText(/가져오기/)).toHaveCount(0);
  });

  test('가고 싶은 곳: 지도에서 담기, 고치기, 여행 만들기, 깃발, 뽑기', async ({ page }) => {
    await signIn(page, OWNER);
    // 비어 있으면 홈에 이번 달 추천 3곳
    const homeWishes = page.getByTestId('home-wishes');
    await expect(homeWishes).toContainText('가고 싶은 곳 3곳만 담아볼까요?');
    await expect(homeWishes.getByRole('button', { name: '가고 싶어요' })).toHaveCount(3);
    await expectMapDrawn(page);
    // 추천지 이름을 누르면 지도의 지역 창이 열려 자세히 보고 바로 기록할 수 있다
    const firstPick = homeWishes.getByTestId('pick-detail').first();
    const pickName = (await firstPick.getAttribute('aria-label'))!.replace(' 자세히 보기', '');
    await firstPick.click();
    await expect(page).toHaveURL(/\/map\?sel=/);
    // 창 제목은 '전북 순창'처럼 시·군을 뗀 이름: 앞 두 글자(지역 이름 첫머리)로 맞춰 본다
    await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText(pickName.split(' ').pop()!.slice(0, 2));
    // 말은 둘뿐: 다녀왔어요 → 핀만 / 다녀온 여행 / 다녀온 가게 (사용자 의견 11-22)
    await page.getByTestId('region-sheet').getByTestId('sheet-been').click();
    await expect(page.getByTestId('region-sheet').getByRole('menuitem', { name: /다녀온 여행 남기기/ })).toHaveAttribute('href', /\/record\?place=kr:/);
    await page.getByTestId('region-sheet').getByTestId('sheet-been').click();
    // 오늘의 추천 사진 카드에도 자세히·계획하기 (추천은 안 가 본 곳이라 기록 대신 계획)
    await page.goto('/');
    await expect(page.getByTestId('month-pick-detail')).toBeVisible();
    await expect(page.getByTestId('month-pick-plan')).toHaveAttribute('href', /\/plan\?place=kr:\d+/);
    await expect(page.getByTestId('month-pick-record')).toHaveCount(0);
    await expectMapDrawn(page);

    // 지도에서 제주를 눌러 하트로 담기 → 알림의 '메모 쓰기'
    await tapLngLat(page, 126.55, 33.38);
    const sheet = page.getByTestId('region-sheet');
    await expect(sheet.getByTestId('sheet-title')).toHaveText('제주');
    await sheet.getByTestId('sheet-want').click();
    await sheet.getByTestId('sheet-wish').click();
    await expect(page.getByRole('status')).toContainText('가고 싶은 곳에 담았어요');
    await page.getByRole('button', { name: '메모 쓰기' }).click();
    await expect(page).toHaveURL(/\/wishes\/[A-Za-z0-9]+$/);

    // 고치기: 둘 다 원해요, 1순위, 볼거리
    await expect(page.getByRole('button', { name: /제주 빼기/ })).toBeVisible();
    await page.getByRole('button', { name: '보라', exact: true }).click();
    await expect(page.getByText('둘 다 원해요')).toBeVisible();
    await page.getByRole('button', { name: '1순위' }).click();
    await page.getByLabel('관광지·볼거리').fill('성산일출봉\n우도');
    await page.getByTestId('wish-save').click();
    // 저장하면 들어왔던 화면(홈)으로 돌아간다
    await expect(page.getByRole('status')).toContainText('고쳤어요');
    await expect(page).toHaveURL(/:5174\/$/);
    await page.goto('/wishes');
    const card = page.getByTestId('wish-card').filter({ hasText: '제주' });
    await expect(card).toContainText('둘 다 원해요');
    await expect(card).toContainText('볼거리 성산일출봉 외 1');
    await expect(card.getByLabel('1순위')).toBeVisible();
    await shot(page, '10-wishes');

    // 여행 만들기 → 계획하기의 빠른 길(목적지는 정해짐, 언제만 고르기) → 예정된 여행, 카드는 '예정'
    await card.getByTestId('wish-plan').click();
    await expect(page).toHaveURL(/\/plan\?wish=/);
    await expect(page.getByTestId('planner-dest')).toContainText('제주');
    // 날짜는 아직 몰라요: 홈 위 단계 카드가 아니라 '다음 여행 준비' 묶음이 이 여행을 맡는다
    await page.getByRole('button', { name: '아직 몰라요' }).click();
    await page.getByTestId('planner-make').click();
    // 만들면 바로 계획 이어가기 (날짜를 몰라도 건너뛰고 갈 수 있게)
    await expect(page).toHaveURL(/\/trips\/[^/?]+\/plan-next/);
    await expect(page.getByTestId('plan-flow')).toHaveAttribute('data-step', 'when');
    await page.getByTestId('flow-skip').click();
    await expect(page.getByTestId('plan-flow')).toHaveAttribute('data-step', 'stay');
    await page.goto(page.url().replace(/\/plan-next.*$/, ''));
    await expect(page.getByTestId('trip-title')).toHaveText('제주 여행');
    await page.goto('/wishes');
    await expect(page.getByTestId('wish-card').filter({ hasText: '제주' })).toContainText('예정');

    // 지도에 깃발
    await page.goto('/map');
    await expectMapDrawn(page);
    await expect(page.getByTestId('wish-flag')).toHaveCount(1);
    // 깃발이 실제로 제주 위에 그려졌는지 (위치 확인)
    const jeju = await page.evaluate(() => {
      const w = window as unknown as { __map: { project: (l: [number, number]) => { x: number; y: number } } };
      return w.__map.project([126.55, 33.38]);
    });
    const mapBox = (await page.getByTestId('map').first().boundingBox())!;
    const flagBox = (await page.getByTestId('wish-flag').boundingBox())!;
    expect(Math.abs(flagBox.x + flagBox.width / 2 - (mapBox.x + jeju.x))).toBeLessThan(40);
    expect(Math.abs(flagBox.y + flagBox.height - (mapBox.y + jeju.y))).toBeLessThan(40);
    await shot(page, '10b-map-flags');

    // 여행지 뽑기: 강원 · 바다 → 담기
    await page.goto('/wishes');
    await page.getByTestId('dice-open').click();
    await page.getByLabel('뽑을 범위').selectOption('gangwon');
    await page.getByRole('button', { name: '바다', exact: true }).click();
    await page.getByTestId('dice-roll').click();
    await expect(page.getByTestId('dice-add')).toBeVisible();
    await expect(page.getByTestId('dice-face')).toContainText('강원');
    await shot(page, '10c-dice');
    await page.getByTestId('dice-add').click();
    await expect(page.getByTestId('wish-card')).toHaveCount(2);
    // 한 명만 원하는 곳은 한 줄로, 오른쪽 하트로 바로 뺐다 넣었다 (목록에서 마음 맞추기)
    const gw = page.getByTestId('wish-card').filter({ hasText: '강원' });
    await expect(gw.getByTestId('wish-heart')).toHaveAttribute('aria-pressed', 'true');
    await gw.getByTestId('wish-heart').click();
    await expect(page.getByRole('status')).toContainText('내 하트를 뺐어요');
    await expect(gw.getByTestId('wish-heart')).toHaveAttribute('aria-pressed', 'false');
    await gw.getByTestId('wish-heart').click();
    await expect(gw.getByTestId('wish-heart')).toHaveAttribute('aria-pressed', 'true');
    // 둘 다 원하는 곳(제주, 예정)과 한 명만(강원)이 묶음으로 나뉜다
    await expect(page.getByTestId('wish-group-예정')).toContainText('제주');
    await expect(page.getByTestId('wish-group-한 명만 원해요')).toContainText('강원');
    await shot(page, '10c2-wishes-groups');

    // 해외 도시 고르기: 속성을 조합한다 (예산 가볍게 + 4시간 안 + 미식) → 목록이 줄고 → 담기
    await page.getByLabel('뽑을 범위').selectOption('world');
    const wp = page.getByTestId('world-picker');
    await expect(wp).toBeVisible();
    await wp.getByLabel('떠날 달').selectOption('1');
    const before = Number((await wp.getByTestId('world-count').textContent())!.match(/\d+/)![0]);
    await wp.getByRole('button', { name: '가볍게' }).click();
    await wp.getByRole('button', { name: '4시간 안' }).click();
    await wp.getByRole('button', { name: '미식', exact: true }).click();
    const after = Number((await wp.getByTestId('world-count').textContent())!.match(/\d+/)![0]);
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(before);
    const rows = wp.getByTestId('world-city');
    await expect(rows.first()).toContainText('물가 가벼움');
    await expect(rows.first()).toContainText('인천에서');
    await shot(page, '10e-world-picker');
    const cityName = (await rows.first().locator('.t').textContent())!.trim().split(' ')[0];
    await rows.first().getByTestId('world-add').click();
    await expect(page.getByRole('status')).toContainText(`가고 싶은 곳에 담았어요`);
    await expect(page.getByTestId('wish-card')).toHaveCount(3);
    // 해외 도시 카드엔 도시 정보: 통화·입국·먹을 것, 눌러서 메모에 넣기
    await page.getByTestId('wish-card').filter({ hasText: cityName }).locator('.wish-main').click();
    await expect(page).toHaveURL(/\/wishes\/[A-Za-z0-9]+$/);
    const info = page.getByTestId('city-info');
    await expect(info).toBeVisible();
    await expect(info).toContainText('입국');
    await expect(info).toContainText('떠나기 전 확인');
    const firstEat = info.getByRole('button', { name: /메모에 넣기$/ }).first();
    const eatText = (await firstEat.getAttribute('aria-label'))!.replace(' 메모에 넣기', '');
    await firstEat.click();
    await expect(page.getByLabel('맛집·카페')).toHaveValue(new RegExp(eatText));
    // 투어·티켓 찾기: 단추 하나 → 세 곳 고르기 창
    await info.getByTestId('tour-pick').click();
    const tc = page.getByTestId('tour-choice');
    await expect(tc.getByRole('link')).toHaveText(['마이리얼트립', 'KKday', '클룩']);
    await tc.getByRole('button', { name: '그대로 두기' }).click();
    await expect(tc).toHaveCount(0);
    await shot(page, '10f-city-info');
    await page.getByTestId('wish-save').click();
    await expect(page.getByRole('status')).toContainText('고쳤어요');
    // 현지어 한마디: 30문장, 묶음으로 거르기, 영어권은 오늘의 영어로
    await page.goto('/phrases/ja?city=교토');
    await expect(page.getByTestId('phrase-row')).toHaveCount(30);
    await expect(page.getByTestId('phrases')).toContainText('교토에서');
    await page.getByRole('tab', { name: '급할 때' }).click();
    await expect(page.getByTestId('phrase-row')).toHaveCount(4);
    await expect(page.getByTestId('phrase-row').first()).toContainText('도와주세요');
    await shot(page, '10g-phrases');
    await page.goto('/phrases/tr');
    await expect(page.getByTestId('phrases')).toContainText('아직 없어요');

    // 홈 '다음 여행 준비'는 예정된 제주 여행을 맡고, 여행 탭에도 보인다
    await page.goto('/');
    await expect(page.getByTestId('next-hub')).toHaveAttribute('data-anchor', 'trip');
    await expect(page.getByTestId('hub-first')).toContainText('제주 여행');
    await page.goto('/trips');
    await expect(page.getByTestId('trips-wishes')).toContainText('제주');
  });

  test('홈 다음 여행 준비: 오늘의 한 질문은 둘 다 답해야 열리고, 영어·가는 길이 같은 곳을 본다', async ({ page, browser }) => {
    await signIn(page, OWNER);
    const hub = page.getByTestId('next-hub');
    await expect(hub).toBeVisible();
    // 1. 다음은 어디: 예정된 제주 여행이 맨 위, 그다음은 가고 싶은 곳(강원)
    await expect(hub.getByTestId('hub-first')).toContainText('제주 여행');
    await expect(hub.locator('.hub-others')).toContainText('강원');
    // 2. 오늘의 한 질문: 제주 이야기. 내가 답하면 상대 답은 잠겨 있다
    const ask = hub.getByTestId('hub-ask');
    await expect(ask).toContainText('제주');
    await ask.getByLabel('오늘의 질문 답').fill('흑돼지랑 고기국수');
    await ask.getByTestId('hub-ask-send').click();
    await expect(page.getByRole('status')).toContainText('답을 남겼어요');
    await expect(ask.locator('.hub-answer.mine')).toContainText('흑돼지랑 고기국수');
    await expect(ask.getByTestId('hub-ask-waiting')).toBeVisible();
    await expect(ask.getByTestId('hub-answer-other')).toHaveCount(0);
    await shot(page, '10d-home-hub');
    // 보라가 들어와 같은 질문을 보고 답하면 → 서로의 답이 열린다 (내 화면은 새로 고침 없이)
    const bora = await browser.newPage();
    await signIn(bora, 'bora@example.com');
    const bAsk = bora.getByTestId('hub-ask');
    await expect(bAsk).toContainText('제주');
    await expect(bAsk.getByTestId('hub-answer-other')).toHaveCount(0);
    await bAsk.getByLabel('오늘의 질문 답').fill('한라산 보이는 카페');
    await bAsk.getByTestId('hub-ask-send').click();
    await expect(bAsk.getByTestId('hub-answer-other')).toContainText('흑돼지랑 고기국수');
    await expect(bAsk.getByTestId('hub-answer-other')).toContainText('영상');
    await bora.close();
    await expect(ask.getByTestId('hub-answer-other')).toContainText('한라산 보이는 카페');
    await expect(ask.getByTestId('hub-answer-other')).toContainText('보라');
    await expect(ask.getByTestId('hub-ask-waiting')).toHaveCount(0);
    // 상대의 답은 새 소식: 아래 메뉴에 점, 피드에 '오늘의 질문에 답함'
    await expect.poll(async () => page.evaluate(() => JSON.stringify((window as unknown as { __unseen?: unknown }).__unseen)), { timeout: 15_000, message: '점 계산 자료에 질문 답' }).toContain('"kind":"ask"');
    await expect(page.getByTestId('feed-dot')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('nav-feed').click();
    const askItem = page.locator('[data-testid="feed-item"][data-kind="ask"]').first();
    await expect(askItem).toContainText('한라산 보이는 카페');
    await expect(page.getByTestId('feed-dot')).toHaveCount(0);
    await page.goto('/');
    // 먹을 것·가볼 곳 질문이면 답을 가고 싶은 곳 메모에 넣을 수 있다 (오늘 질문이 그런 종류일 때)
    const save = ask.locator('.hub-answer.mine').getByRole('button', { name: '메모에 넣기' });
    if (await save.count()) {
      await save.click();
      await expect(page.getByRole('status')).toContainText('메모에 넣었어요');
      await page.getByRole('status').getByRole('button', { name: '보기' }).click();
      await expect(page).toHaveURL(/\/wishes\/[A-Za-z0-9]+$/);
      await expect.poll(() => page.locator('textarea').evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value).join('\n')), { timeout: 15_000 }).toContain('흑돼지랑 고기국수');
      await page.goto('/');
    }
    // 3. 오늘의 영어: 다음 예정 여행(제주)이 국내라 큰 카드 대신 묶음 맨 아래 한 줄 링크
    await expect(hub.getByTestId('hub-english')).toHaveCount(0);
    const en = hub.getByTestId('hub-english-line');
    await expect(en).toContainText('오늘의 영어');
    await expect(en).toContainText(/\d문장 · 90초/);
    // 한 줄 링크는 묶음의 맨 아래 (가는 길 뒤)
    expect((await en.boundingBox())!.y).toBeGreaterThan((await hub.getByTestId('hub-way').boundingBox())!.y);
    // 4. 가는 길: 같은 곳(제주)의 가기 좋은 때
    const way = hub.getByTestId('hub-way');
    await expect(way).toContainText('제주');
    await expect(way).toContainText('가기 좋은 때');
    // 바깥 링크(항공권·뉴스)는 국내 여행지엔 없다
    await expect(way.locator('a[target="_blank"]')).toHaveCount(0);
    // 우리 집을 안 정했으면 정하러 가는 안내만
    await expect(way.getByTestId('home-route-empty')).toBeVisible();
    await en.click();
    await expect(page).toHaveURL(/\/study$/);
  });

  test('여행 계획하기: + → 조건만 고르면 후보 3곳 → 둘이 하트 → 여기로 정해요 → 갈 예정 여행과 하루 뼈대', async ({ page, browser }) => {
    await signIn(page, OWNER);
    await expect(page.getByTestId('headline')).toBeVisible();
    await page.getByRole('button', { name: '남기기', exact: true }).click();
    await expect(page.getByTestId('plus-sheet')).toBeVisible();
    await page.getByRole('menuitem', { name: /여행 계획하기/ }).click();
    await expect(page).toHaveURL(/\/plan$/);
    await page.getByRole('button', { name: '다음 주말' }).click();
    await page.getByRole('button', { name: '1박 2일' }).click();
    await page.getByRole('button', { name: '국내', exact: true }).click();
    await shot(page, '10h-planner');
    await page.getByTestId('planner-go').click();
    await expect(page).toHaveURL(/\/plan\/[A-Za-z0-9]+$/);
    const cands = page.getByTestId('plan-cand');
    await expect(cands).toHaveCount(3);
    const url = page.url();
    // 나만 하트 → 상대를 기다린다
    await cands.first().getByTestId('plan-heart').click();
    await expect(cands.first().getByTestId('plan-heart')).toHaveAttribute('aria-pressed', 'true');
    await expect(cands.first()).toContainText('상대가 고르길 기다려요');
    await expect(cands.first().getByTestId('plan-decide')).toHaveCount(0);
    await shot(page, '10i-plan-pick');
    const name = (await cands.first().locator('.plan-cand-name').textContent())!.trim();
    // 보라가 같은 링크로 와서 같은 곳에 하트 → 여기로 정해요
    const bora = await browser.newPage();
    await signIn(bora, 'bora@example.com');
    await bora.goto(url);
    const bc = bora.getByTestId('plan-cand').filter({ hasText: name });
    await expect(bc).toContainText('영상');
    await bc.getByTestId('plan-heart').click();
    await expect(bc.getByTestId('plan-decide')).toBeVisible();
    await bora.close();
    // 내 화면에도 바로 '여기로 정해요'가 뜬다
    await expect(cands.first().getByTestId('plan-decide')).toBeVisible({ timeout: 15_000 });
    await cands.first().getByTestId('plan-decide').click();
    // 정하면 바로 계획 이어가기 다섯 걸음 (에뮬레이터 빌드에서 FLAGS.planFlow 켜짐)
    await expect(page.getByRole('status')).toContainText('이어서 계획해요');
    await expect(page).toHaveURL(/\/trips\/[^/?]+\/plan-next/);
    const flow = page.getByTestId('plan-flow');
    await expect(flow).toHaveAttribute('data-step', 'when');
    await expect(page.getByTestId('flow-nights')).toHaveText('1박 2일');
    // 고른 날(다음 주말)이 달력에 칠해져 있다
    await expect(page.getByTestId('flow-cal').locator('.c.start')).toHaveCount(1);
    await shot(page, '10j-plan-when');
    await page.getByTestId('flow-when-save').click();
    await expect(flow).toHaveAttribute('data-step', 'stay');
    // 여기서 멈추고 여행으로 → 맨 위 '이어서 계획하기 1/5 · 다음은 어디서 자요'
    const tripUrl = page.url().replace(/\/plan-next.*$/, '');
    await page.goto(tripUrl);
    await expect(page.getByTestId('plan-continue')).toContainText("1/5 · 다음은 '어디서 자요'");
    await page.getByTestId('plan-continue').click();
    await expect(flow).toHaveAttribute('data-step', 'stay');
    // 정한 뒤 계획 화면은 '정했어요'
    await page.goto(url);
    await expect(page.getByTestId('plan-decided')).toBeVisible();
  });

  test('우리 장소: 네이버 공유 붙여넣기, 둘의 한 줄 평, 여행 상세·지도 시트에 보임', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/trips');
    await page.getByText('강릉시 여행', { exact: true }).click();
    await page.getByTestId('trip-places').getByRole('link', { name: '+ 맛집·카페 남기기' }).click();
    await expect(page.getByRole('button', { name: /강릉시 빼기/ })).toBeVisible();
    await page.getByLabel('네이버지도 공유 글').fill('[네이버지도]\n초당할머니순두부\n강원 강릉시 초당순두부길 77\nhttps://naver.me/xYz12');
    await expect(page.getByLabel('장소 이름')).toHaveValue('초당할머니순두부');
    await expect(page.getByTestId('naver-link')).toContainText('naver.me/xYz12');
    await expect(page.getByLabel('주소')).toHaveValue('강원 강릉시 초당순두부길 77');
    // 가리고 쓰기: 켜면 내 것을 쓰기 전엔 보라 칸이 가려지고, 쓰면 열린다 (끄면 그냥 보인다)
    await page.getByTestId('blind-toggle').click();
    await expect(page.getByTestId('review-hidden')).toBeVisible();
    await expect(page.getByLabel('보라 한 줄 평')).toHaveCount(0);
    await page.getByLabel('영상 한 줄 평').fill('순두부 젤라또까지 완벽');
    await expect(page.getByLabel('보라 한 줄 평')).toBeVisible();
    await page.getByTestId('blind-toggle').click();
    await page.getByLabel('보라 한 줄 평').fill('아침으로 최고');
    await page.getByRole('button', { name: '또 갈래요' }).click();
    await shot(page, '11-place-edit');
    await page.getByTestId('place-save').click();
    // 개요엔 들른 곳 요약 한 줄만, 평가·한 줄 평은 '들른 곳' 탭에
    const tp = page.getByTestId('trip-places');
    await expect(tp).toContainText('맛집·명소 1곳');
    await expect(tp).toContainText('초당할머니순두부');
    await tp.getByTestId('places-summary').click();
    await expect(page.getByRole('tab', { name: '맛집·명소' })).toHaveAttribute('aria-selected', 'true');
    const visited = page.getByTestId('trip-visited');
    await expect(visited.getByTestId('place-rec')).toContainText('초당할머니순두부');
    await expect(visited).toContainText('또 갈래요');
    await expect(visited).toContainText('순두부 젤라또까지 완벽');

    // 지도에서 강릉을 누르면 우리 장소가 모여 보인다
    await page.goto('/');
    await expectMapDrawn(page);
    await tapLngLat(page, 128.86, 37.73);
    const sheet = page.getByTestId('region-sheet');
    await expect(sheet.getByTestId('sheet-title')).toHaveText('강원 강릉시');
    await expect(sheet).toContainText('맛집·명소 · 1');
    await expect(sheet.getByTestId('place-rec')).toContainText('초당할머니순두부');

    // 우리 장소 목록과 '또 갈래요' 거르기
    await page.goto('/places');
    await page.getByRole('button', { name: '또 갈래요' }).click();
    await expect(page.getByTestId('place-rec')).toHaveCount(1);
    await shot(page, '11b-places');

    // 장소를 열면 '보기' 화면: 이름·지도 앱·자리 그림·한 줄 평, 고치기를 누르면 고치는 칸
    await page.getByTestId('place-rec').click();
    await expect(page.getByRole('heading', { name: '초당할머니순두부' })).toBeVisible();
    // 바깥으로 가는 단추는 설정한 지도 앱 길찾기 하나뿐 (11-05 바깥 링크 줄이기)
    await expect(page.getByTestId('map-app')).toHaveCount(1);
    await expect(page.getByTestId('spot-map')).toBeVisible();
    await expect(page.getByText('아침으로 최고')).toBeVisible();
    await shot(page, '11c-place-view');
    await page.getByTestId('place-edit').click();
    await expect(page.getByLabel('장소 이름')).toHaveValue('초당할머니순두부');
    await page.getByLabel('장소 메모').fill('줄 30분');
    await page.getByTestId('place-save').click();
    await expect(page.getByRole('heading', { name: '초당할머니순두부' })).toBeVisible();
    await expect(page.getByText('줄 30분')).toBeVisible();
  });

  test('사진: 촬영 정보로 날짜 채우기, 표지, 슬라이드쇼, 사진첩', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/trips');
    await page.getByText('강릉시 여행', { exact: true }).click();
    await page.getByRole('tab', { name: /사진/ }).click();
    const sec = page.getByTestId('trip-photos');
    await sec.getByTestId('photo-input').setInputFiles([
      'tests/fixtures/photo-gangneung.jpg',
      'tests/fixtures/photo-gangneung2.jpg',
      'tests/fixtures/photo-noexif.jpg',
    ]);
    await expect(page.getByRole('status')).toContainText('사진 3장을 올렸어요', { timeout: 40_000 });
    await expect(sec.locator('.photo-cell img[data-loaded]')).toHaveCount(3);
    // 촬영일(2019.5.3~4)로 날짜 채우기
    const sug = page.getByTestId('photo-suggest');
    await expect(sug).toContainText('2019.5.3–4');
    await sug.getByRole('button', { name: '채우기' }).click();
    await expect(page.getByText(/^2019\.5\.3–4( · 1박 2일)?$/).first()).toBeVisible();
    await expect(page.getByTestId('photo-suggest')).toHaveCount(0);
    await shot(page, '12-photos');
    // 표지 사진은 개요 탭 위에
    await page.getByRole('tab', { name: '개요' }).click();
    await expect(page.locator('.trip-cover img')).toBeVisible();
    await page.getByRole('tab', { name: /사진/ }).click();
    // 슬라이드쇼: 자막에 촬영 시각과 장소
    await sec.locator('.photo-cell img').first().click();
    const cap = page.locator('.pswp__caption-bp');
    await expect(cap).toContainText('2019.5.3 14:20');
    await expect(cap).toContainText('강원 강릉시');
    await page.waitForTimeout(600);
    await shot(page, '12b-slideshow');
    await expect(page.locator('.pswp__img').first()).toHaveAttribute('src', /^blob:/);
    await page.keyboard.press('Escape');
    // 추억 탭: 사진첩, 지도 다시 보기, 결산, 잔디, 뱃지
    await page.goto('/memories');
    await expect(page.getByTestId('album')).toContainText('강릉시 여행 · 3장');
    // 새로 열면 사진 파일을 DB에서 받아 그린다
    await page.getByTestId('album').scrollIntoViewIfNeeded();
    const albumImgs = page.getByTestId('album').locator('img[data-loaded]');
    await expect(albumImgs).toHaveCount(3);
    expect(await albumImgs.first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(100);
    await expect(page.getByTestId('replay-year')).toBeVisible();
    await page.getByLabel('다시 보기 연도').fill('0');
    const firstYear = await page.getByTestId('replay-year').textContent();
    await page.getByTestId('replay-play').click();
    await expect(page.getByTestId('replay-year')).not.toHaveText(firstYear ?? '', { timeout: 5000 });
    await page.getByLabel('결산 연도').selectOption('2019');
    await expect(page.getByTestId('year-review')).toContainText('처음 가본 곳');
    await expect(page.getByTestId('year-review')).toContainText('2');
    await expect(page.getByTestId('heatmap')).toBeVisible();
    await expect(page.getByTestId('badges').locator('.badge.on').first()).toContainText('첫 핀');
    await shot(page, '12c-memories');
  });

  test('여행 상세: 탭 넷, 일정 3단계, 들른 곳, 둘의 기록, 여행책, 예정 여행 준비물', async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page, OWNER);
    // 홈 단계 카드: 다음 주말 여행(계획하기로 만든 것). 단추는 말한 탭(준비)으로, 카드는 개요로
    await expect(page.getByTestId('headline')).toBeVisible();
    const stage = page.getByTestId('stage-card');
    await expect(stage).toHaveAttribute('data-stage', 'before');
    // 계획 걸음이 남았으면 단추는 '이어서 계획하기' (남은 첫 걸음으로)
    await expect(stage.getByTestId('stage-plan')).toHaveText('이어서 계획하기');
    await expect(stage.getByTestId('stage-plan')).toHaveAttribute('href', /^\/trips\/[^/?]+\/plan-next\?step=stay$/);
    await expect(stage).toContainText("계획 1/5 · 다음은 '어디서 자요'");
    // 접힌 둘러보기 칸 제목엔 '추억'이 없다 (추억 카드는 있으면 접힌 칸 안에)
    await expect(page.getByTestId('home-more').locator('summary')).toHaveText('이달의 추천 · 가고 싶은 곳 · 최근 기록');
    await page.goto((await stage.getByTestId('stage-link').getAttribute('href'))! + '?tab=prep');
    await expect(page).toHaveURL(/\/trips\/[^/?]+\?tab=prep$/);
    await expect(page.getByRole('tab', { name: '준비' })).toHaveAttribute('aria-selected', 'true');
    // 예정 여행의 탭은 개요·일정·준비·사진 (글은 개요 아래)
    const tabs = page.getByTestId('trip-tabs').getByRole('tab');
    await expect(tabs).toHaveText(['개요', '일정', '준비', /^사진/]);
    // 주소로 없는 탭(글)을 열면 개요로, 개요 아래에 글 쓰는 칸
    await page.goto(page.url().replace(/\?tab=prep$/, '?tab=notes'));
    await expect(page.getByRole('tab', { name: '개요' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('trip-notes').getByTestId('notes-tab')).toBeVisible();

    // 일정 ① 적기(한글 Enter·추가 단추) ② 날짜 ③ 시간
    await page.getByRole('tab', { name: '일정' }).click();
    const plan = page.getByTestId('plan-tab');
    // 이미 있던 일정이 다 그려진 뒤에 센다 (구독이 늦게 와서 0개로 세는 일이 없게: 개수가 1초 동안 그대로일 때)
    await expect(plan.getByLabel('가볼 곳 추가')).toBeVisible();
    let n0 = -1;
    for (let k = 0, same = 0; k < 40 && same < 4; k++) {
      const c = await plan.getByTestId('plan-item').count();
      same = c === n0 ? same + 1 : 0;
      n0 = c;
      await page.waitForTimeout(250);
    }
    await plan.getByLabel('가볼 곳 추가').fill('시장 구경');
    await plan.getByLabel('가볼 곳 추가').press('Enter');
    await plan.getByLabel('가볼 곳 추가').fill('저녁 산책');
    await plan.getByRole('button', { name: '추가', exact: true }).click();
    await expect(plan.getByTestId('plan-item')).toHaveCount(n0 + 2);
    // 예정 여행의 일정엔 '또 갈래요' 하트가 없고 체크만
    await expect(plan.getByTestId('plan-again')).toHaveCount(0);
    await plan.locator('.plan-name', { hasText: '시장 구경' }).click();
    await plan.getByLabel('날짜').selectOption({ index: 2 });
    await expect(plan.getByLabel('날짜')).not.toHaveValue('');
    await plan.getByLabel('시간').selectOption('18:30');
    await expect(plan).toContainText('2일째');
    await expect(plan.getByTestId('plan-item').filter({ hasText: '시장 구경' })).toContainText('18:30');
    await shot(page, '13-plan');

    // 차례 바꾸기·빼기: ↑ ↓ × (사용자 의견 11-25). '날짜 없이' 맨 위에서 ↑ → 마지막 날로 올라간다
    await expect(plan.getByTestId('plan-near')).toHaveText('가까운 곳끼리 날짜 나누기');
    await plan.getByTestId('plan-arrange').click();
    const walkRow = plan.getByTestId('plan-item').filter({ hasText: '저녁 산책' });
    const walkDay = plan.locator('section', { hasText: '저녁 산책' }).locator('.year-head');
    await expect(walkDay).toHaveText('날짜 없이');
    await walkRow.getByTestId('plan-up').click();
    await expect(walkDay).toHaveText(/2일째/);
    await shot(page, '13b-plan-arrange');
    await walkRow.getByTestId('plan-remove').click();
    await expect(plan.getByTestId('plan-item')).toHaveCount(n0 + 1);
    await page.getByRole('status').getByRole('button', { name: '되돌리기' }).click();
    await expect(plan.getByTestId('plan-item')).toHaveCount(n0 + 2);
    await plan.getByTestId('plan-arrange').click();
    await expect(plan.getByTestId('plan-up')).toHaveCount(0);
    // 자리 찾기가 안 되는 곳(시험 환경)에서는 묶지 못했다고 알려 주고 아무것도 안 바꾼다
    await plan.getByTestId('plan-near').click();
    await expect(page.getByRole('status')).toContainText(/묶지 못했어요|묶을 곳이/, { timeout: 30_000 });
    await expect(plan.getByTestId('plan-item')).toHaveCount(n0 + 2);

    // 다녀온 강릉 여행: 개요·들른 곳·사진·글, 탭 글은 375px에서도 한 줄
    const vp = page.viewportSize()!;
    await page.setViewportSize({ width: 375, height: 760 });
    await page.goto('/trips');
    await page.getByText('강릉시 여행', { exact: true }).click();
    await expect(tabs).toHaveText(['개요', '맛집·명소', /^사진/, /^글/]);
    await expect(page.getByRole('tab', { name: '준비' })).toHaveCount(0);
    const boxes = await tabs.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { y: r.y, h: r.height, wrap: getComputedStyle(e).whiteSpace, over: e.scrollWidth > e.clientWidth + 1 }; }));
    for (const b of boxes) {
      expect(b.y).toBe(boxes[0].y);
      expect(b.wrap).toBe('nowrap');
      expect(b.over).toBe(false);
    }
    // 개요엔 '장소' 목록 구역이 없고(요약 한 줄), 옛 개발자 글도 없다
    await expect(page.getByRole('heading', { name: '장소', exact: true })).toHaveCount(0);
    await expect(page.getByText('v22에서 가져옴')).toHaveCount(0);
    // 들른 곳 = 우리 장소 기록(평가·한 줄 평). 일정 줄의 '또 갈래요' 하트·적는 칸은 없다
    await page.getByRole('tab', { name: '맛집·명소' }).click();
    const visited = page.getByTestId('trip-visited');
    await expect(visited.getByTestId('place-rec')).toContainText('초당할머니순두부');
    await expect(page.getByTestId('plan-tab')).toHaveCount(0);
    await expect(page.getByTestId('plan-again')).toHaveCount(0);
    await expect(page.getByLabel('들른 곳 추가')).toHaveCount(0);
    await shot(page, '13a-visited');
    await page.setViewportSize(vp);

    // 기록: 쓴 사람이 보인다
    await page.getByRole('tab', { name: /글/ }).click();
    const notes = page.getByTestId('notes-tab');
    await notes.getByLabel('글 쓰기').fill('바다 보며 커피 마신 날');
    await notes.getByRole('button', { name: '남기기' }).click();
    await expect(notes.getByTestId('note')).toContainText('바다 보며 커피 마신 날');
    await expect(notes.getByTestId('note')).toContainText('영상');
    await expect(page.getByRole('tab', { name: '글 1' })).toBeVisible();
    // 타임캡슐 '1년 뒤 우리에게': 봉하면 봉투로만 보이고 글은 안 보인다
    await notes.getByTestId('capsule-toggle').click();
    await notes.getByLabel('글 쓰기').fill('1년 뒤에도 같이 커피 마시자');
    await notes.getByTestId('note-save').click();
    await expect(page.getByRole('status')).toContainText('봉했어요');
    await expect(notes.getByTestId('capsule-sealed')).toContainText('에 열려요');
    await expect(notes).not.toContainText('1년 뒤에도 같이 커피 마시자');

    // 다녀온 여행 → 여행책 (12-21): 돌아보면 한 줄, 하루 쪽, 봉한 편지는 내용 없이 '열리는 편지'로만
    await page.getByRole('tab', { name: '개요' }).click();
    await page.getByTestId('trip-storybook').click();
    await expect(page).toHaveURL(/\/book$/);
    const sbook = page.getByTestId('trip-book');
    await expect(sbook.locator('[data-kind="cover"]')).toContainText('다녀온 여행');
    await expect(sbook.locator('[data-kind="look"]')).toContainText('남겼어요');
    await expect(sbook.locator('[data-kind="look"]')).not.toContainText('0곳');
    await expect(sbook.locator('[data-kind="cover"]')).toContainText('강릉'); // 국내 여행도 지역 이름
    await expect(sbook.locator('[data-kind="places"]')).toContainText('초당할머니순두부'); // 우리 장소 기록도 간 곳
    await expect(sbook.locator('[data-kind="look"]')).toContainText('열리는 편지 1통');
    await expect(sbook).toContainText('바다 보며 커피 마신 날');
    await expect(sbook).not.toContainText('1년 뒤에도 같이 커피 마시자');
    await expect(sbook.getByRole('tab', { name: '여행책' })).toHaveAttribute('aria-selected', 'true');
    await shot(page, '13c-storybook');
    await sbook.locator('[data-kind="look"]').scrollIntoViewIfNeeded();
    await shot(page, '13d-storybook-look');
    const [sdl] = await Promise.all([page.waitForEvent('download'), sbook.getByTestId('book-save-file').click()]);
    expect(sdl.suggestedFilename()).toMatch(/^보라핀 여행책 - .+\.html$/);
    expect(fs.readFileSync((await sdl.path())!, 'utf8')).not.toContain('1년 뒤에도 같이 커피 마시자');
    // 떠나기 전 가이드북으로 바꿔 볼 수도 있다
    await sbook.getByRole('tab', { name: '떠나기 전 가이드북' }).click();
    await expect(sbook.locator('[data-kind="cover"]')).not.toContainText('다녀온 여행');

    // 준비물: 예정된 제주 여행
    await page.goto('/trips');
    await page.getByText('제주 여행', { exact: true }).click();
    // 개요엔 준비 요약 한 줄 → 누르면 '준비' 탭 (준비물·가는 길·현지어가 한곳에)
    await page.getByTestId('packing-summary').click();
    await expect(page.getByRole('tab', { name: '준비' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('prep-way')).toContainText('제주공항');
    const pack = page.getByTestId('packing');
    await pack.getByRole('button', { name: '휴양' }).click();
    await expect(pack).toContainText('수영복');
    // 휴양 목록이 저장되며 한 번 다시 그려질 수 있어서: 체크가 남을 때까지 (사람도 안 되면 다시 누른다)
    await expect(async () => {
      const box = pack.getByLabel('수영복 챙김');
      await box.scrollIntoViewIfNeeded();
      if (!(await box.isChecked())) await box.click();
      await expect(pack).toContainText(/1\/\d+ 챙김/, { timeout: 2000 });
    }).toPass({ timeout: 15_000 });
    await pack.getByLabel('선크림 담당자').click();
    await expect(pack.getByLabel('선크림 담당자')).toHaveText('보라');
    await shot(page, '13b-packing');
  });

  test('찾아보기: 여행정보, 이어서 묻기, 우리 기록, 되묻기', async ({ page }) => {
    await signIn(page, OWNER);
    const box = page.getByTestId('home-ask').getByLabel('물어보기');
    await box.fill('강릉 맛집');
    await box.press('Enter');
    await expect(page).toHaveURL(/\/ask/);
    const answers = page.getByTestId('answer');
    await expect(answers.last()).toContainText('초당 순두부');
    await expect(answers.last()).toContainText('초당할머니순두부');
    const input = page.getByLabel('질문');
    await input.fill('거기 언제 가면 좋아?');
    await input.press('Enter');
    await expect(answers.last()).toContainText('강원 강릉시는');
    await input.fill('강릉 몇 번 갔지?');
    await input.press('Enter');
    await expect(answers.last()).toContainText('한 번 다녀왔어요');
    await input.fill('고성 맛집');
    await input.press('Enter');
    await expect(answers.last()).toContainText('여러 곳');
    await answers.last().getByRole('button', { name: '강원 고성군' }).click();
    await expect(answers.last()).toContainText('강원 고성군');
    await shot(page, '14-ask');
    await page.getByRole('button', { name: '처음으로' }).click();
    await page.getByRole('button', { name: '우리 몇 곳 갔어?' }).click();
    await expect(answers.last()).toContainText('시·군');
  });

  test('피드: 둘이 남긴 사진·글·장소·핀이 시간순으로, 다른 사람 소식엔 아래 메뉴에 점', async ({ page, browser }) => {
    await signIn(page, OWNER);
    await page.getByTestId('nav-feed').click();
    await expect(page).toHaveURL(/\/feed$/);
    const items = page.getByTestId('feed-item');
    await expect(items.first()).toBeVisible({ timeout: 15_000 });
    // 앞 시험들이 남긴 것들이 다 보인다: 사진 묶음, 글, 우리 장소, 핀
    await expect(page.locator('[data-testid="feed-item"][data-kind="photos"]').first()).toContainText('사진');
    await expect(page.locator('[data-testid="feed-item"][data-kind="note"]').first()).toContainText('바다 보며 커피 마신 날');
    // 짧은 글은 배경 위에 크게 (강릉 사진이 있으니 사진 배경)
    const quote = page.locator('[data-testid="feed-item"][data-kind="note"]').first().getByTestId('feed-quote-card');
    await expect(quote).toBeVisible();
    await expect(quote).toHaveClass(/has-photo/);
    await expect(page.locator('[data-testid="feed-item"][data-kind="place"]').first()).toBeVisible();
    await expect(page.locator('[data-testid="feed-item"][data-kind="trip"]').first()).toBeVisible();
    // 시간순(최신 먼저): 각 줄의 '얼마 전' 글이 거꾸로 가지 않는지는 단위 시험이 보고, 여기선 내가 남긴 건 '나'로 보이는지
    await expect(items.first().locator('.feed-who')).toContainText('나');
    // 내 소식만 있으니 점은 없다
    await expect(page.getByTestId('feed-dot')).toHaveCount(0);
    await shot(page, '17-feed');
    // 내가 피드를 보고 있는 동안 들어온 소식은 본 것으로 치므로, 먼저 홈으로 나간다
    await page.goto('/');
    await expect(page.getByTestId('nav-feed')).toBeVisible();

    // 보라가 핀을 꽂으면 → 내 화면 아래 메뉴에 새 소식 점, 피드에 들어가면 사라진다
    const bora = await browser.newPage();
    await signIn(bora, 'bora@example.com');
    await expect(bora.getByRole('navigation', { name: '주 메뉴' })).toBeVisible({ timeout: 15_000 });
    await bora.goto('/record');
    await bora.getByLabel('어디 검색').fill('통영');
    await bora.getByRole('option', { name: /통영시/ }).first().click();
    await bora.getByLabel('제목').fill('보라의 통영 나들이');
    await bora.getByRole('button', { name: '몰라요' }).click();
    await bora.getByTestId('save').click();
    await expect(bora.getByTestId('trip-title')).toHaveText('보라의 통영 나들이');
    await bora.close();
    await expect.poll(async () => page.evaluate(() => JSON.stringify((window as unknown as { __unseen?: unknown }).__unseen)), { timeout: 15_000, message: '점 계산 자료' }).toContain('"by":"보라"');
    const dbg = await page.evaluate(() => JSON.stringify((window as unknown as { __unseen?: unknown }).__unseen));
    await expect(page.getByTestId('feed-dot'), `새 소식 점이 없어요: ${dbg}`).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('nav-feed').click();
    await expect(items.first()).toContainText('보라의 통영 나들이');
    await expect(items.first().locator('.feed-who')).toContainText('보라');
    await expect(page.getByTestId('feed-dot')).toHaveCount(0);
    // 하트: 내가 누르면 '나', 보라가 보면 '영상'으로 보이고, 보라 화면 아래 메뉴에 점
    await items.first().getByTestId('feed-heart').click();
    await expect(items.first().getByTestId('feed-heart')).toHaveAttribute('aria-pressed', 'true');
    await expect(items.first().getByTestId('feed-heart-names')).toHaveText('나');
    const bora2 = await browser.newPage();
    await signIn(bora2, 'bora@example.com');
    await expect(bora2.getByTestId('feed-dot')).toBeVisible({ timeout: 15_000 });
    await bora2.getByTestId('nav-feed').click();
    await expect(bora2.getByTestId('feed-item').first().getByTestId('feed-heart-names')).toHaveText('영상');
    await expect(bora2.getByTestId('feed-dot')).toHaveCount(0);
    await bora2.close();
    // 다시 누르면 뺀다
    await items.first().getByTestId('feed-heart').click();
    await expect(items.first().getByTestId('feed-heart')).toHaveAttribute('aria-pressed', 'false');
    // 추억 돌아보기로 넘어갈 수 있다
    await page.getByTestId('to-memories').click();
    await expect(page).toHaveURL(/\/memories$/);
  });

  test('공유: 링크 공개(로그인 없이 보기), 공유 카드, 엑셀 내보내기', async ({ page, browser }) => {
    await signIn(page, OWNER);
    await page.goto('/trips');
    await page.getByText('강릉시 여행', { exact: true }).click();
    const card = page.getByTestId('share-link');
    await card.getByTestId('share-on').click();
    const url = await card.getByLabel('공유 링크').inputValue();
    expect(url).toMatch(/\/s\/[a-z0-9]{8,}$/);
    // 보내기: 시험 주소는 카카오에 등록돼 있지 않으니 기기 공유하기로 (제목과 링크를 넘긴다)
    await expect(card.getByTestId('share-send')).toHaveText('보내기');
    await page.evaluate(() => { (navigator as unknown as { share: (d: ShareData) => Promise<void> }).share = async (d) => { (window as unknown as { __shared: ShareData }).__shared = d; }; });
    await card.getByTestId('share-send').click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shared?: ShareData }).__shared)).toMatchObject({ title: '강릉시 여행', url });

    // 로그인하지 않은 사람이 링크로 연다
    const anon = await (await browser.newContext({ locale: 'ko-KR', serviceWorkers: 'block' })).newPage();
    await anon.goto(url);
    const shared = anon.getByTestId('shared-trip');
    await expect(shared).toContainText('강릉시 여행');
    await expect(shared).toContainText('초당할머니순두부');
    await shared.locator('.photo-grid').scrollIntoViewIfNeeded();
    await expect(shared.locator('.photo-cell img[data-loaded]')).toHaveCount(3);
    await expect(shared.locator('.trip-cover img[data-loaded]')).toHaveCount(1);
    await expect(shared).not.toContainText('바다 보며 커피 마신 날');
    const photoId = await shared.locator('.photo-cell img').first().getAttribute('data-photo');
    // 로그인 없이도 지도가 그려진다
    await expectMapDrawn(anon);
    await anon.screenshot({ path: `${SHOTS}/15-shared-trip.png` });

    // 공개를 끄면 링크가 닫힌다
    await card.getByRole('button', { name: '공개 끄기' }).click();
    await expect(card.getByTestId('share-on')).toBeVisible();
    await anon.reload();
    await expect(anon.getByText('공개가 끝났거나 없는 여행이에요')).toBeVisible();
    // 공개를 끈 사진 파일은 로그인 없이 못 읽는다
    const denied = await anon.evaluate((id) => (window as unknown as { __testPhoto: (id: string) => Promise<number> }).__testPhoto(id!).then(() => 'read', (e: { code?: string; message: string }) => e.code ?? e.message), photoId);
    expect(denied).toBe('permission-denied');
    await anon.context().close();

    // 공유 카드: 1080×1350 그림
    await page.goto('/memories');
    const sc = page.getByTestId('share-cards');
    await sc.getByRole('button', { name: '우리 지도' }).click();
    await expect(sc.getByTestId('card-img')).toBeVisible();
    const size = await sc.getByTestId('card-img').evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]);
    expect(size).toEqual([1080, 1350]);
    await sc.getByTestId('card-img').screenshot({ path: `${SHOTS}/15b-card-map.png` });
    // 다른 카드를 고르면 새 그림(blob 주소)이 올 때까지 옛 그림이 남는다: 주소가 바뀌고 다 그려진 뒤에 찍는다
    const mapCardSrc = await sc.getByTestId('card-img').getAttribute('src');
    await sc.getByRole('button', { name: '메모 인용' }).click();
    await expect(sc.getByTestId('card-img')).not.toHaveAttribute('src', mapCardSrc ?? '');
    await expect.poll(() => sc.getByTestId('card-img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await sc.getByTestId('card-img').screenshot({ path: `${SHOTS}/15c-card-quote.png` });

    // 사진함용 여행 목록: 다녀온 여행만 든 JSON
    await page.goto('/space');
    const [tj] = await Promise.all([page.waitForEvent('download'), page.getByTestId('trips-json').click()]);
    expect(tj.suggestedFilename()).toMatch(/^보라핀-여행목록_.*\.json$/);
    const tjson = JSON.parse((await import('node:fs')).readFileSync((await tj.path())!, 'utf8'));
    expect(tjson.v).toBe(1);
    expect(tjson.trips.length).toBeGreaterThan(0);
    expect(tjson.trips.every((t: { status: string }) => t.status === 'done')).toBe(true);

    // 사진 훑어보기(폰): 고른 사진을 폰 안에서만 읽어 네 숫자 — 같은 사진 두 번 고르면 중복 1
    await page.getByTestId('desk-link').click();
    await expect(page).toHaveURL(/\/desk$/);
    const FIX = new URL('./desk/fixtures/', import.meta.url).pathname;
    const nfs = await import('node:fs');
    const pick = (name: string, from: string, tail = '') => ({ name, mimeType: 'image/jpeg', buffer: Buffer.concat([nfs.readFileSync(`${FIX}${from}`), Buffer.from(tail)]) });
    await page.getByTestId('desk-files').setInputFiles([
      pick('exif-gangneung.jpg', 'exif-gangneung.jpg'), pick('20190812_183000.jpg', '20190812_183000.jpg'), pick('IMG_0421.JPG', 'IMG_0421.JPG'),
      pick('copy.jpg', 'exif-gangneung.jpg'), // 같은 사진 → 중복
      pick('DSC_9999.JPG', '20190812_183000.jpg', ' '), // 촬영 정보도 파일명 날짜도 없음 → 모름 (뒤에 한 바이트 붙여 다른 사진으로)
    ]);
    const nums = page.getByTestId('desk-nums');
    await expect(nums).toContainText('사진 4장', { timeout: 15_000 });
    await expect(nums).toContainText('파일 5개');
    await expect(nums).toContainText('중복 1장');
    // 서랍: 모르는 사진 → 언제 모름 → DSC_9999 (촬영 정보도 파일명 날짜도 없음)
    const drawers = page.getByTestId('desk-drawers');
    await expect(drawers).toContainText('모르는 사진');
    await shot(page, '15d-desk-scan');
    await drawers.getByRole('button', { name: /^모르는 사진/ }).click();
    await drawers.getByRole('button', { name: /^언제 모름/ }).click();
    await expect(page.getByTestId('desk-crumb')).toContainText('언제 모름');
    await expect(page.getByTestId('desk-grid').getByRole('button', { name: 'DSC_9999.JPG' })).toBeVisible();
    await page.getByTestId('desk-grid').getByRole('button', { name: 'DSC_9999.JPG' }).click();
    await expect(page.getByRole('dialog')).toContainText('수정 시각(추정)');
    await shot(page, '15d2-desk-view');
    await page.getByRole('dialog').click();
    await page.getByTestId('desk-crumb').getByRole('button', { name: '서랍' }).click();
    await expect(drawers).toContainText('중복');
    await page.goto('/space');

    // 엑셀: 시트 4개짜리 .xlsx
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('xlsx').click()]);
    expect(dl.suggestedFilename()).toMatch(/^보라핀_.*\.xlsx$/);
    const fs = await import('node:fs');
    const buf = fs.readFileSync((await dl.path())!);
    expect(buf.subarray(0, 2).toString()).toBe('PK');
    expect(buf.length).toBeGreaterThan(5000);
  });

  test('우리 공간엔 개발자 글 대신 출처와 버전 링크, 버전·지도 출처는 /credits에', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/space');
    await expect(page.getByTestId('space-title')).toBeVisible();
    // 횟수는 우리말로 ('3번'이 아니라 '세 번')
    await expect(page.locator('.page')).not.toContainText(/여행 \d+번/);
    await expect(page.getByTestId('app-version')).toHaveCount(0);
    await expect(page.getByText(/SGIS/)).toHaveCount(0);
    await page.getByTestId('credits-link').click();
    await expect(page).toHaveURL(/\/credits$/);
    await expect(page.getByRole('heading', { name: '출처와 버전' })).toBeVisible();
    await expect(page.getByTestId('app-version')).toContainText(/보라핀 v\S+ · 빌드 /);
    await expect(page.getByTestId('map-credits')).toContainText('통계청 SGIS');
  });

  test('관리자: 사용량, 사진 올리기 멈춤, 문제 신고', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/space');
    // 문제 신고
    page.once('dialog', (d) => d.accept('지도가 가끔 늦게 떠요'));
    await page.getByTestId('report').click();
    await expect(page.getByRole('status')).toContainText('보내 주셔서 고마워요');
    await page.getByTestId('admin-link').click();
    const admin = page.getByTestId('admin');
    await expect(admin.getByTestId('usage')).toContainText('사진 3장');
    await expect(admin.getByTestId('usage')).toContainText('/ 1GB');
    await expect(admin.getByTestId('plan')).toContainText('무료(Spark)');
    await expect(admin.getByTestId('reports')).toContainText('지도가 가끔 늦게 떠요');
    // 사진 올리기 멈춤 → 여행 사진 탭에서 막힘
    await admin.getByLabel('멈추는 이유').fill('예산 점검');
    await admin.getByTestId('uploads-off').click();
    await expect(admin.getByTestId('cutoff')).toContainText('멈춤 · 예산 점검');
    await shot(page, '16-admin');
    await page.goto('/trips');
    await page.getByText('강릉시 여행', { exact: true }).click();
    await page.getByRole('tab', { name: /사진/ }).click();
    await page.getByTestId('photo-add').click();
    await expect(page.getByRole('status')).toContainText('사진 올리기를 잠시 멈췄어요');
    await page.goto('/admin');
    await page.getByTestId('uploads-on').click();
    await expect(page.getByTestId('cutoff')).toContainText('켜짐');
    await page.getByTestId('reports').getByRole('button', { name: '해결함' }).first().click();
    await expect(page.getByTestId('reports')).toContainText('들어온 신고가 없어요');
  });

  test('이메일로 가입하고 메일 인증 뒤 들어온다', async ({ page }) => {
    const MAIL = 'mail.bora@example.com';
    // 주인이 먼저 이 메일을 함께 쓰는 사람에 넣는다
    await signIn(page, OWNER);
    await page.goto('/space');
    await page.getByLabel('추가할 계정').fill(MAIL);
    await page.getByRole('button', { name: '추가', exact: true }).click();
    await expect(page.getByText(MAIL).first()).toBeVisible();
    await page.getByRole('button', { name: '로그아웃' }).click();
    // 가입 (메일 칸은 접혀 있다)
    await page.getByTestId('email-open').click();
    const form = page.getByTestId('email-form');
    await form.getByRole('radio', { name: '처음이에요' }).click();
    await form.getByLabel('메일 주소').fill(MAIL);
    await form.getByLabel('비밀번호').fill('borapin-1234');
    await form.getByTestId('email-submit').click();
    await expect(page.getByTestId('verify')).toContainText(MAIL);
    await shot(page, '10b-verify');
    // 인증 전에는 못 들어온다
    await page.getByTestId('verified').click();
    await expect(page.getByTestId('verify')).toContainText('아직 인증되지 않았어요');
    // 메일 속 링크를 누른 것처럼 (에뮬레이터에서 인증 코드를 적용)
    const host = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
    const codes = (await (await fetch(`http://${host}/emulator/v1/projects/demo-borapin/oobCodes`)).json()) as { oobCodes: { email: string; oobCode: string; requestType: string }[] };
    const code = codes.oobCodes.reverse().find((c) => c.email === MAIL && c.requestType === 'VERIFY_EMAIL');
    expect(code).toBeTruthy();
    const r = await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/accounts:update?key=fake`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ oobCode: code!.oobCode }) });
    expect(r.ok).toBeTruthy();
    await page.getByTestId('verified').click();
    await expect(page.getByRole('navigation', { name: '주 메뉴' })).toBeVisible({ timeout: 15_000 });
    // 다시 로그인: 틀린 비밀번호(400이 정상) → 맞는 비밀번호
    expected = [/accounts:signInWithPassword/];
    await page.goto('/space');
    await page.getByRole('button', { name: '로그아웃' }).click();
    // 지난번에 메일로 들어왔으면 메일 칸이 이미 펼쳐져 있다
    await expect(page.getByTestId('email-form')).toBeVisible();
    await page.getByLabel('메일 주소').fill(MAIL);
    await page.getByLabel('비밀번호').fill('wrong-pass');
    await page.getByTestId('email-submit').click();
    await expect(page.getByTestId('email-form')).toContainText('메일 주소나 비밀번호가 맞지 않아요');
    await page.getByLabel('비밀번호').fill('borapin-1234');
    await page.getByTestId('email-submit').click();
    await expect(page.getByRole('navigation', { name: '주 메뉴' })).toBeVisible({ timeout: 15_000 });
    await page.goto('/space');
    await page.getByRole('button', { name: '로그아웃' }).click();
  });

  test('기록 고치기와 지우기', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/trips');
    await expect(page.getByTestId('trip-row').first()).toBeVisible();
    const before = await page.getByTestId('trip-row').count();
    await page.getByText('강릉시 여행', { exact: true }).click();
    await page.getByRole('link', { name: '고치기' }).click();
    await expect(page.getByRole('button', { name: /강릉시 빼기/ })).toBeVisible();
    await expect(page.getByLabel('제목')).toHaveValue('강릉시 여행');
    await page.getByLabel('제목').fill('엄마랑 강릉');
    await page.getByTestId('save').click();
    await expect(page.getByTestId('trip-title')).toHaveText('엄마랑 강릉');
    await page.getByRole('button', { name: '이 여행 지우기' }).click();
    await page.getByRole('button', { name: '지우기', exact: true }).click();
    await expect(page).toHaveURL(/\/trips$/);
    await expect(page.getByTestId('trip-row').filter({ hasText: '엄마랑 강릉' })).toHaveCount(0);
    await expect(page.getByTestId('trip-row')).toHaveCount(before - 1);
  });

  test('처음 가 보는 나라: 브루나이 한 장 → 4박 5일 → 이 일정으로 계획하기 → 여행 일정에 곳마다 들어간다 (사용자 의견 11-21)', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/region/country:BRN');
    const ft = page.getByTestId('first-time');
    await expect(ft).toBeVisible();
    await expect(ft).toContainText('브루나이');
    await expect(ft.getByTestId('first-facts')).toContainText('무비자 30일');
    await expect(ft.getByTestId('first-facts')).toContainText('술을 팔지 않아요');
    await expect(ft.getByTestId('first-days').locator('li')).toHaveCount(3);
    await ft.getByTestId('first-4').click();
    await expect(ft.getByTestId('first-days').locator('li')).toHaveCount(5);
    await shot(page, '32-first-time-brunei');
    // 대표 볼거리를 누르면 알아보기 창
    await ft.getByTestId('first-see').first().click();
    await expect(page.getByTestId('spot-detail')).toBeVisible();
    await page.getByTestId('spot-detail').click({ position: { x: 5, y: 5 } });
    await ft.getByTestId('first-plan').click();
    await expect(page).toHaveURL(/\/plan\?place=country.*first=4/);
    await page.getByTestId('planner-make').click();
    await expect(page).toHaveURL(/\/trips\/[A-Za-z0-9]+\?tab=plan/);
    await expect(page.getByText('울루 템부롱 국립공원').first()).toBeVisible();
    await expect(page.getByText('캄퐁 아에르').first()).toBeVisible();
  });

  test('정리된 가이드가 없는 도시도 기본 카드: 같은 나라의 돈·시차·콘센트 (사용자 의견 12-03)', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto(`/region/country:TWN:${encodeURIComponent('타이난')}`);
    const card = page.getByTestId('city-auto');
    await expect(card).toContainText('타이난');
    await expect(card).toContainText('대만달러');
    await expect(card).toContainText('콘센트');
    await expect(page.getByTestId('city-guide')).toHaveCount(0);
    await page.goto('/region/country:TWN:%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4');
    await expect(page.getByTestId('city-guide')).toBeVisible();
  });

  test("가이드 없는 도시에 자동 '볼 곳' 칸: 한글 이름·갈래, ＋로 가고 싶은 곳에 담기 (12-04)", async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto(`/region/country:JPN:${encodeURIComponent('나고야')}`);
    const box = page.getByTestId('city-sights');
    await expect(box).toBeVisible();
    await expect(box).toContainText('아쓰타 신궁');
    await expect(box).toContainText('위키보이지');
    // 대표 볼거리에 이미 있는 나고야성은 여기서 다시 안 나온다 (12-05)
    await expect(box).not.toContainText('나고야 성');
    await box.scrollIntoViewIfNeeded();
    await shot(page, '35-city-sights');
    await box.getByRole('button', { name: '아쓰타 신궁 가고 싶은 곳에 담기' }).click();
    await expect(page.getByRole('status')).toContainText('가고 싶은 곳에 담았어요');
    await expect(box.getByRole('button', { name: '아쓰타 신궁 가고 싶은 곳에 담았어요' })).toBeDisabled();
    // 손으로 쓴 가이드가 있는 도시는 그 가이드만
    await page.goto('/region/country:TWN:%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4');
    await expect(page.getByTestId('city-guide')).toBeVisible();
    await expect(page.getByTestId('city-sights')).toHaveCount(0);
  });

  test("+ 창: 역 이름도 찾고, '대회역'처럼 한 끗 틀리면 '혹시 이 역인가요?'로 대화역 → 둘레 맛집·볼거리 창 (사용자 의견 11-25)", async ({ page }) => {
    await signIn(page, OWNER);
    // 역 목록은 뒷단(오픈스트리트맵)에서 받아 폰에 둔다 — 시험에선 폰에 둔 것처럼 넣어 둔다
    await page.evaluate(() => {
      const list: [string, number, number][] = [['대화역', 37.67597, 126.74717], ['대곡역', 37.63168, 126.81102], ['주엽역', 37.67017, 126.76134], ['강남역', 37.49795, 127.02763], ['강남구청역', 37.51713, 127.04128]];
      for (let i = 0; i < 120; i++) list.push([`시험${i}역`, 37 + i / 1000, 127]);
      localStorage.setItem('borapin.stations.v1', JSON.stringify({ at: Date.now(), list }));
    });
    await page.reload();
    await page.getByRole('button', { name: '남기기' }).click();
    await page.getByTestId('where-search').fill('대회역');
    const st = page.getByTestId('where-stations');
    await expect(st).toContainText('혹시 이 역인가요?');
    await expect(st.getByTestId('where-station').first()).toContainText('대화역');
    await expect(page.getByTestId('where-landmark')).toContainText("'대회역' 둘레 보기");
    await shot(page, '34-where-station');
    // 자동완성: 앞부분만 쳐도
    await page.getByTestId('where-search').fill('강남');
    await expect(st).not.toContainText('혹시');
    await expect(st.getByTestId('where-station')).toHaveText([/강남역/, /강남구청역/]);
    // 역을 고르면 그 자리의 알아보기 창
    await page.getByTestId('where-search').fill('대화');
    await st.getByTestId('where-station').first().click();
    const dlg = page.getByRole('dialog', { name: /대화역/ });
    await expect(dlg).toBeVisible();
    await expect(dlg).toContainText('고양시');
  });

  test('계획: 날짜 고르기는 달력. 떠나는 날 → 오는 날을 누르면 몇 박 며칠이 저절로 (사용자 의견 11-25)', async ({ page }) => {
    test.setTimeout(180_000); // 달력 → 여행 만들기 → 떠나기 전 한눈에 → 가이드 → 예약 → 할 일 → 가이드북까지 한 흐름
    // 환율은 CI가 날마다 받는 값이라 시험에서는 정해 둔 값으로
    await page.route('**/data/abroad.json', (r) => r.fulfill({ json: { fx: { TWD: 43.5 }, fxAt: '2026-12-02' } }));
    await signIn(page, OWNER);
    await page.goto('/plan?place=country:TWN:%ED%83%80%EC%9D%B4%EB%B2%A0%EC%9D%B4');
    await page.getByRole('button', { name: '날짜 고르기' }).click();
    const cal = page.getByTestId('month-calendar');
    await expect(cal).toBeVisible();
    await expect(page.getByText('며칠', { exact: true })).toHaveCount(0); // 며칠은 달력이 정한다
    await cal.getByTestId('mcal-next').click();
    await cal.getByRole('gridcell', { name: /^\d+월 10일/ }).click();
    await expect(page.getByTestId('mcal-sum')).toContainText('오는 날을 눌러 주세요');
    await page.getByTestId('planner-make').click();
    await expect(page.getByRole('status')).toContainText('오는 날도 골라 주세요');
    await cal.getByRole('gridcell', { name: /^\d+월 13일/ }).click();
    await expect(page.getByTestId('mcal-sum')).toContainText('3박 4일');
    await expect(cal.getByRole('gridcell', { name: /오는 날/ })).toHaveCount(1);
    await shot(page, '33-plan-calendar');

    // 만든 여행의 개요: 떠나기 전 한눈에 — 날씨·환율 계산·대표 볼거리(눌러서 일정에) (사용자 의견 12-03)
    await page.getByTestId('planner-make').click();
    await expect(page).toHaveURL(/\/trips\/[^/?]+\/plan-next/);
    await page.goto(page.url().replace(/\/plan-next.*$/, ''));
    const brief = page.getByTestId('trip-brief');
    await expect(brief.getByTestId('brief-weather')).toContainText(/낮 \d+°/);
    // 규칙으로만: 첫날 해 뜨고 지는 시각, 날씨·콘센트로 챙길 것 (대만은 A·B형이라 어댑터) → 준비물에 넣기
    await expect(brief.getByTestId('brief-sun')).toContainText(/해 0[67]:\d\d에 뜨고 1[78]:\d\d에 져요/);
    await expect(brief.getByTestId('brief-pack')).toContainText('콘센트 어댑터');
    await brief.getByTestId('brief-pack-add').click();
    await expect(page.getByRole('status')).toContainText('준비물에');
    await expect(brief.getByTestId('brief-pack')).toHaveCount(0);
    // 환율 계산: 대만 달러 350 × 2 = 700 × 43.5원 = 30,450 → 30,500원. 거꾸로 5만 원은 1,149 대만달러
    await expect(brief.getByTestId('fx-rate')).toContainText('43.5원');
    await brief.getByTestId('fx-input').fill('350×2');
    await expect(brief.getByTestId('fx-out')).toContainText('30,500원');
    await brief.getByTestId('fx-fee').check();
    await expect(brief.getByTestId('fx-out')).toContainText('30,900원');
    await shot(page, '33b-trip-brief');
    await brief.getByTestId('fx-swap').click();
    await brief.getByTestId('fx-input').fill('50000');
    await expect(brief.getByTestId('fx-out')).toContainText(/1,13\d/); // 수수료 1.5% 켠 채: 50000 ÷ (43.5 × 1.015)
    // 대표 볼거리: 이름을 누르면 알아보기 창, ＋를 누르면 일정에 들어가고 ✓ (사용자 의견 12-04: 뭔지 알아야 담는다)
    const pick = brief.getByTestId('brief-picks').getByTestId('guide-pick').first();
    const name = (await pick.getByRole('button').first().innerText()).trim();
    await pick.getByRole('button', { name: `${name} 알아보기` }).click();
    const spotDlg = page.getByRole('dialog', { name: new RegExp(name) });
    await expect(spotDlg).toBeVisible();
    await expect(spotDlg).toContainText('네이버 블로그 후기');
    await spotDlg.getByRole('button', { name: '닫기' }).click();
    await expect(spotDlg).toHaveCount(0);
    await pick.getByRole('button', { name: `${name} 일정에 넣기` }).click();
    await expect(page.getByRole('status')).toContainText('일정에 넣었어요');
    const undo = pick.getByRole('button', { name: `${name} 일정에서 빼기` });
    await expect(undo).toHaveAttribute('aria-pressed', 'true');
    // ✓를 다시 누르면 빠진다 (사용자 의견 12-04: 선택 해제가 안 됐다) → 되돌리기로 다시
    await undo.click();
    await expect(page.getByRole('status')).toContainText('일정에서 뺐어요');
    await expect(pick.getByRole('button', { name: `${name} 일정에 넣기` })).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('status').getByRole('button', { name: '되돌리기' }).click();
    await expect(undo).toBeVisible();
    // 도시 가이드: 장을 펼치고, 근교를 눌러 일정에 (사용자 의견 12-03: 계획이 곧 가이드북)
    const guide = page.getByTestId('city-guide');
    await expect(guide).toContainText('타이베이 가이드');
    await guide.getByTestId('guide-trips').click();
    await expect(guide).toContainText('가는 법');
    await guide.getByRole('button', { name: '지우펀 일정에 넣기' }).click();
    await expect(page.getByRole('status')).toContainText('지우펀');
    await expect(guide.getByRole('button', { name: '지우펀 일정에서 빼기' })).toHaveAttribute('aria-pressed', 'true');
    await guide.getByTestId('guide-in').click();
    await expect(guide).toContainText('타오위안');
    await shot(page, '33c-city-guide');
    await page.getByRole('status').getByRole('button', { name: '일정 보기' }).click();
    await expect(page.getByTestId('plan-tab')).toContainText(name);
    await expect(page.getByTestId('plan-tab')).toContainText('지우펀');

    // 예약: 숙소 주소(현지 글자)를 넣으면 '주소'를 눌러 크게 보여 준다
    await page.getByTestId('trip-tabs').getByRole('tab', { name: '준비' }).click();
    await page.getByTestId('booking-add').click();
    await page.getByRole('button', { name: '숙소' }).click();
    await page.getByLabel('예약 이름').fill('중산 호텔');
    // 나오는 날은 들어가는 날(여행 첫날) 사흘 뒤
    const inDay = await page.getByLabel('체크인 날짜').inputValue();
    const out = new Date(`${inDay}T00:00:00`); out.setDate(out.getDate() + 3);
    const outStr = `${out.getFullYear()}-${String(out.getMonth() + 1).padStart(2, '0')}-${String(out.getDate()).padStart(2, '0')}`;
    await page.getByLabel('체크아웃 날짜').fill(outStr);
    await page.getByTestId('booking-addr-input').fill('台北市中山區南京西路1號');
    await page.getByTestId('booking-save').click();
    await expect(page.getByTestId('booking').filter({ hasText: '중산 호텔' })).toContainText(`~${out.getMonth() + 1}월 ${out.getDate()}일`);
    await page.getByTestId('booking-addr').click();
    await expect(page.getByTestId('addr-show')).toContainText('台北市中山區南京西路1號');
    await shot(page, '33d-addr-show');
    await page.getByTestId('addr-show').getByRole('button', { name: '닫기' }).click();

    // 비행기: 도착 시각을 적으면 한 줄에 '→ 10:40 도착' (12-17: 첫날 일정이 그 뒤부터 잡힘)
    await page.getByTestId('booking-add').click();
    await page.getByRole('button', { name: '비행기' }).click();
    await page.getByLabel('예약 이름').fill('CI161 인천→타오위안');
    await page.getByLabel('시각', { exact: true }).fill('09:00');
    await page.getByLabel('도착 시각').fill('10:40');
    await page.getByTestId('booking-save').click();
    await expect(page.getByTestId('booking').filter({ hasText: 'CI161' })).toContainText('→ 10:40 도착');
    await shot(page, '33e-booking-arrive');

    // PDF에서 읽기 (12-17): 전자항공권 → 찾은 편을 보여 주고 고른 것만 넣는다. 이름·항공권 번호는 안 읽음
    await page.getByTestId('booking-pdf-input').setInputFiles('tests/fixtures/e-ticket-sample.pdf');
    const pdfRes = page.getByTestId('booking-pdf-result');
    await expect(pdfRes).toContainText('2편을 찾았어요');
    await expect(pdfRes).toContainText('CI160 타오위안→인천');
    await expect(pdfRes).not.toContainText('HONG');
    await shot(page, '33h-booking-pdf');
    await pdfRes.getByTestId('booking-pdf-add').click();
    await expect(page.getByRole('status')).toContainText('넣었어요');
    const back = page.getByTestId('booking').filter({ hasText: 'CI160' });
    await expect(back).toContainText('11:50');
    await expect(back).toContainText('QK7P2M');
    // 수하물 규정: 항공사 공식 안내로
    await expect(back.getByTestId('booking-bag')).toHaveAttribute('href', /china-airlines\.com/);
    // 숙소 예약증 → 넣기 칸이 채워져 열린다 (자리 찾기까지 거친 뒤 사람이 넣음)
    await page.getByTestId('booking-pdf-input').setInputFiles('tests/fixtures/hotel-sample.pdf');
    await expect(page.getByLabel('예약 이름')).toHaveValue('Sample Garden Hotel Zhongshan');
    await expect(page.getByLabel('체크인 시각')).toHaveValue('15:00');
    await expect(page.getByLabel('체크아웃 시각')).toHaveValue('11:00');
    await page.getByTestId('booking-form').getByRole('button', { name: '그만두기' }).click();
    // 사진으로 만든 PDF는 글자가 없다고 알려 준다
    await page.getByTestId('booking-pdf-input').setInputFiles('tests/fixtures/scan-sample.pdf');
    await expect(page.getByTestId('booking-pdf-result')).toContainText('글자가 없는 PDF');
    await page.getByTestId('booking-pdf-result').getByRole('button', { name: '그만두기' }).click();

    // 떠나기 전 준비 (12-17): 대만은 온라인 입국신고서가 먼저, 공식 주소로, 언제부터 쓸 수 있는지
    const prep = page.getByTestId('country-prep');
    await expect(prep).toContainText('대만 입국과 현지에서');
    await expect(prep.getByTestId('cprep-entry')).toContainText('온라인 입국신고서 (TWAC)');
    await expect(prep.getByTestId('cprep-window')).toContainText('부터 작성할 수 있어요');
    await expect(prep.getByRole('link', { name: /작성하러 가기/ })).toHaveAttribute('href', 'https://twac.immigration.gov.tw/');
    await expect(prep).toContainText('6개월 이상');
    await expect(prep.getByTestId('cprep-ban')).toContainText('전자담배');
    await prep.getByText('급할 때').click();
    await expect(prep.getByTestId('cprep-sos').getByRole('link', { name: /경찰 110/ })).toHaveAttribute('href', 'tel:110');
    await prep.scrollIntoViewIfNeeded();
    await shot(page, '33f-country-prep');

    // 돈·통신 준비 (12-17, 해외 공통): 트래블카드·환전·로밍을 공식 안내로. 요금 숫자는 없고 기준 달을 보여 준다
    const common = page.getByTestId('prep-common');
    await expect(common).toContainText('2026년 12월 기준');
    await common.getByText('트래블카드 (외화 충전 카드)').click();
    await expect(common.getByTestId('prep-common-card')).toContainText('현지 통화를 골라요');
    await expect(common.getByRole('link', { name: /토스뱅크 외화통장/ })).toHaveAttribute('href', /^https:\/\/www\.tossbank\.com\//);
    await common.getByText('로밍·eSIM·유심').click();
    await expect(common.getByRole('link', { name: /SK텔레콤 T로밍 전화/ })).toHaveAttribute('href', 'tel:+82263439000');
    await common.scrollIntoViewIfNeeded();
    await shot(page, '33i-prep-common');
    // 가까운 ATM (12-17): 누르기 전엔 찾지 않고, 지도 앱 링크는 언제나 (에뮬레이터엔 뒷단이 없어 목록은 단위 시험이 지킴)
    const atm = page.getByTestId('prep-atm');
    await expect(atm.getByTestId('prep-atm-find')).toContainText('가까운 ATM 찾기');
    await expect(atm.getByTestId('prep-atm-map')).toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps\/search\//);
    await expect(atm.getByTestId('atm-item')).toHaveCount(0);
    // 자주 묻는 것: 해외여행이면 짐·공항·급할 때
    const pfaq = page.getByTestId('prep-faq');
    await pfaq.getByText('보조배터리 비행기에 가져가도 돼?').click();
    await expect(pfaq).toContainText('들고 타야 해요');
    await expect(pfaq.getByRole('link', { name: '다른 것 물어보기' })).toHaveAttribute('href', '/ask');

    // 내 여행 서류 (12-17): 여권 만료일을 적으면 이 여행에 충분한지 알려 준다. 여권번호는 이 기기에만
    await expect(prep.getByTestId('passport-add')).toBeVisible();
    const tripUrl = page.url();
    await prep.getByTestId('passport-add').click();
    await page.getByTestId('travel-doc-edit').click();
    // 여행 첫날 석 달 뒤에 끝나는 여권 → 대만(입국일 기준 6개월)에는 모자람
    const exp = new Date(`${inDay}T00:00:00`); exp.setMonth(exp.getMonth() + 3);
    const expStr = `${exp.getFullYear()}-${String(exp.getMonth() + 1).padStart(2, '0')}-${String(exp.getDate()).padStart(2, '0')}`;
    await page.getByLabel('여권 만료일').fill(expStr);
    await page.getByLabel('항공사 1').fill('대한항공');
    await page.getByLabel('회원번호 1').fill('1234 5678 9012');
    await page.getByTestId('passno-input').fill('m123a4567');
    await page.getByTestId('travel-doc-save').click();
    await expect(page.getByRole('status')).toContainText('여행 서류를 적었어요');
    await expect(page.getByTestId('passno-copy')).toContainText('M12••••••');
    // 여권번호는 이 기기에만: 브라우저 저장소에는 있고, 서버로 간 내 서류 문서에는 없다
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('bp.passportNo.')).map((k) => localStorage.getItem(k)))).toEqual(['M123A4567']);
    await shot(page, '33g-travel-doc');
    await page.goto(tripUrl);
    await page.getByTestId('trip-tabs').getByRole('tab', { name: '준비' }).click();
    await expect(page.getByTestId('country-prep').getByTestId('passport-line')).toContainText('까지는 남아 있어야 해요');
    await page.getByTestId('trip-tabs').getByRole('tab', { name: '개요' }).click();
    await expect(page.getByTestId('trip-brief').getByTestId('passport-line')).toBeVisible();

    // 떠나기 전 할 일 (12-21): 준비 탭 맨 위에 '언제 무엇을'. 예약·여권·준비물은 저절로, 나머지는 눌러서 체크
    await page.getByTestId('trip-tabs').getByRole('tab', { name: '준비' }).click();
    const todos = page.getByTestId('prep-todos');
    await expect(todos).toBeVisible();
    await expect(todos.getByTestId('prep-dday')).toContainText(/^D-\d+$/);
    const todo = (id: string) => todos.locator(`[data-id="${id}"]`);
    await expect(todo('flight')).toHaveClass(/done/);
    await expect(todo('stay')).toHaveClass(/done/); // 현지 글자 주소까지 넣었음
    await expect(todo('passport')).toHaveClass(/warn/); // 석 달 남은 여권 → 대만에는 모자람
    await expect(todo('entry:0')).toHaveClass(/later/); // 다음 달 여행이라 입국신고서는 아직
    await expect(todo('entry:0')).toContainText('부터 작성할 수 있어요');
    await expect(todo('plug')).toContainText('A(110V)');
    await expect(todo('back')).toContainText('한국에 못 가져와요');
    const before = await todos.getByTestId('prep-progress').innerText();
    await todo('money').getByRole('checkbox').click();
    await expect(page.getByRole('status')).toContainText('끝냈어요');
    await expect(todo('money')).toHaveClass(/done/);
    await expect(todos.getByTestId('prep-progress')).not.toHaveText(before);
    await todos.scrollIntoViewIfNeeded();
    await shot(page, '33j-prep-todos');
    // 다시 누르면 할 일로
    await todo('money').getByRole('checkbox').click();
    await expect(todo('money')).not.toHaveClass(/done/);

    // 가이드북 (12-21): 일정·예약·입국·한마디·급할 때를 한 권으로. 저장한 파일에 여권번호는 없다
    await page.getByTestId('prep-book').click();
    await expect(page).toHaveURL(/\/trips\/[^/?]+\/book$/);
    const gbook = page.getByTestId('trip-book');
    await expect(gbook.locator('[data-kind="cover"]')).toBeVisible();
    await expect(gbook.locator('[data-kind="day"]')).toHaveCount(4); // 3박 4일
    await expect(gbook.locator('[data-kind="glance"]')).toContainText('台北市中山區南京西路1號');
    await expect(gbook.locator('[data-kind="glance"]')).toContainText('QK7P2M');
    await expect(gbook.locator('[data-kind="day"]').first()).toContainText('CI161');
    await expect(gbook.locator('[data-kind="entry"]')).toContainText('twac.immigration.gov.tw');
    await expect(gbook.locator('[data-kind="loose"]')).toContainText('지우펀');
    await expect(gbook.locator('[data-kind="phrases"]')).toContainText('捷運'); // 대만은 번체·대만 말
    await expect(gbook.locator('[data-kind="sos"]').getByRole('link', { name: /110/ })).toHaveAttribute('href', 'tel:110');
    await shot(page, '33k-book-cover');
    await gbook.locator('[data-kind="glance"]').scrollIntoViewIfNeeded();
    await shot(page, '33l-book-glance');
    await gbook.locator('[data-kind="day"]').first().scrollIntoViewIfNeeded();
    await shot(page, '33m-book-day');
    await gbook.locator('[data-kind="phrases"]').scrollIntoViewIfNeeded();
    await shot(page, '33n-book-phrases');
    const [dl] = await Promise.all([page.waitForEvent('download'), gbook.getByTestId('book-save-file').click()]);
    expect(dl.suggestedFilename()).toMatch(/^보라핀 가이드북 - .+\.html$/);
    const html = fs.readFileSync((await dl.path())!, 'utf8');
    expect(html).toContain('台北市中山區南京西路1號');
    expect(html).toContain('<style>');
    expect(html).not.toContain('M123A4567');
    expect(html).not.toContain('data-testid="book-tools"'); // 저장 단추는 파일에 안 들어간다
    await expect(gbook.getByTestId('book-tools')).toContainText('저장했어요');
    // 저장하면 할 일 '가이드북 저장해 두기'가 끝남으로
    await gbook.getByRole('link', { name: '준비로 돌아가기' }).click();
    await expect(page.getByTestId('prep-todos').locator('[data-id="book"]')).toHaveClass(/done/);
  });

  test('어디든 찾아보기: 홈에서 서산을 찾으면 큰 지도에서 서산 창이 열리고, 지도에서 교토를 찾으면 세계로 (사용자 의견 11-21)', async ({ page }) => {
    await signIn(page, OWNER);
    await page.goto('/');
    const box = page.getByTestId('place-search').first();
    await box.getByLabel('지역 찾기').fill('서산');
    await box.getByRole('option', { name: /서산시/ }).first().click();
    await expect(page).toHaveURL(/\/map\?sel=kr%3A|\/map\?sel=kr:/);
    const sheet = page.getByTestId('region-sheet');
    await expect(sheet.getByTestId('sheet-title')).toContainText('서산');
    await expect(sheet.getByTestId('region-info')).toBeVisible();
    await shot(page, '31-search-seosan');
    // 지도 화면에서: 교토 (도시) → 세계 지도의 일본 교토 창
    await sheet.getByRole('button', { name: '닫기' }).first().click();
    const mbox = page.getByTestId('place-search');
    await mbox.getByLabel('지역 찾기').fill('교토');
    await mbox.getByLabel('지역 찾기').press('Enter');
    await expect(page.getByRole('tab', { name: '세계' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('교토');
    // 나라를 고르면 '어느 도시예요?' 칩 → 도시 창으로 (지도는 나라로 칠해도 기록은 도시로)
    await mbox.getByLabel('지역 찾기').fill('일본');
    await mbox.getByLabel('지역 찾기').press('Enter');
    await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('일본');
    await page.getByTestId('sheet-cities').getByTestId('sheet-city-오사카').click();
    await expect(page.getByTestId('region-sheet').getByTestId('sheet-title')).toContainText('오사카');
    await expect(page.getByTestId('sheet-been')).toContainText('다녀왔어요');
    // 초성으로도 찾는다
    await mbox.getByLabel('지역 찾기').fill('ㄱㄹ');
    await expect(mbox.getByRole('option', { name: /강릉/ }).first()).toBeVisible();
  });

  test('지역 창의 볼거리를 누르면 알아보기 창에서 가고 싶어요 (아내 의견: 지도보다 사진·소개·후기)', async ({ page }) => {
    await signIn(page, OWNER);
    // 기록이 많이 쌓인 뒤라 홈은 지도가 아래로 밀려 있다: 큰 지도에서 누른다
    await page.goto('/map');
    await expectMapDrawn(page);
    await tapLngLat(page, 129.06, 35.2);
    const sheet = page.getByTestId('region-sheet');
    await expect(sheet.getByTestId('sheet-title')).toHaveText('부산');
    // 볼거리는 사진 카드: 누르면 지도보다 먼저 '알아보기' 창 (사진·소개·후기·영상, 지도는 맨 아래 접어서) — 아내 의견 11-21
    const item = sheet.getByTestId('explore-card').first();
    const name = (await item.locator('.explore-name').innerText()).trim();
    await item.click();
    const dlg = page.getByTestId('spot-detail');
    await expect(dlg).toContainText(name);
    await expect(dlg.getByTestId('spot-reviews')).toHaveAttribute('href', /search\.naver\.com.*where=blog/);
    // 밖으로 나가는 단추는 어디로 가는지 이름에 (사용자 의견 11-22)
    await expect(dlg.getByTestId('spot-reviews')).toHaveText('네이버 블로그 후기 보기 ↗');
    await expect(dlg.getByTestId('spot-videos')).toHaveAttribute('href', /youtube\.com\/results/);
    // 지도는 처음엔 접혀 있다
    await expect(dlg.getByTestId('spot-show-map')).toBeVisible();
    await dlg.getByTestId('spot-wish').click();
    await expect(page.getByRole('status')).toContainText('가고 싶은 곳에 담았어요');
    await expect(dlg.getByTestId('spot-wish')).toHaveText(/가고 싶은 곳에 있어요/);
    await expect(dlg.getByTestId('spot-wish')).toBeDisabled();
    await shot(page, '30-spot-detail-wish');
    // 먹거리 카드도 같은 창 (음식이면 '맛집 찾기'가 더 있다)
    await dlg.getByRole('button', { name: '닫기' }).click();
    await expect(dlg).toHaveCount(0);
    const food = sheet.getByTestId('explore-food').first();
    if (await food.count()) {
      await food.click();
      await expect(dlg).toContainText('먹거리');
      await expect(dlg.getByRole('link', { name: /맛집 찾기/ })).toBeVisible();
      await shot(page, '30b-food-detail');
      await dlg.getByRole('button', { name: '닫기' }).click();
    }
    await page.goto('/wishes');
    await expect(page.getByTestId('wish-card').filter({ hasText: '부산' })).toContainText(name);
    // 우리 공간: 투어·티켓 찾을 곳 (기본은 누를 때마다 고르기, 한 곳으로 정할 수 있음)
    await page.goto('/space');
    const tp = page.getByTestId('tour-pref');
    await expect(tp.getByRole('button', { name: '누를 때마다 고르기' })).toHaveAttribute('aria-pressed', 'true');
    await tp.getByRole('button', { name: '클룩' }).click();
    await expect(tp.getByRole('button', { name: '클룩' })).toHaveAttribute('aria-pressed', 'true');
  });
});
