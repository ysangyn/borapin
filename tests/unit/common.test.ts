import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { COMMON, commonLinks, commonProblems, prepFaq, type CommonData } from '../../src/lib/common';

const FAQ = JSON.parse(fs.readFileSync('src/data/faq.json', 'utf8')) as { faq: { id: string }[] };

test('공통 준비: 모든 묶음이 같은 틀(설명·알아 둘 것·공식 링크)이고 가격 숫자가 없다', () => {
  assert.deepEqual(commonProblems(COMMON), []);
  assert.deepEqual(COMMON.sections.map((s) => s.id), ['card', 'cash', 'data']);
});

test('틀이 무너지면 잡아낸다: http 링크, 가격 숫자, 빈 알아 둘 것, 겹친 이름, 전화 모양', () => {
  const bad = JSON.parse(JSON.stringify(COMMON)) as CommonData;
  bad.at = '2026-13';
  bad.sections[0].links[0].url = 'http://example.com';
  bad.sections[0].tips = [];
  bad.sections[1].tips[0] = '수수료가 3달러예요';
  bad.sections[2].id = 'card';
  bad.sections[2].links[0].tel = '02-1234';
  const p = commonProblems(bad).join(' | ');
  assert.match(p, /at은 YYYY-MM/);
  assert.match(p, /https/);
  assert.match(p, /알아 둘 것/);
  assert.match(p, /가격 숫자/);
  assert.match(p, /겹쳐요/);
  assert.match(p, /전화/);
});

test('가격·한도 숫자는 달러·원·%·횟수 어느 모양이든 막는다 (바뀌기 쉬워서)', () => {
  for (const t of ['한 달 700달러까지 무료', '건당 US$3', '29,000원부터', '수수료 2%', '월 5회까지 무료', '하루 1GB']) {
    const bad = JSON.parse(JSON.stringify(COMMON)) as CommonData;
    bad.sections[0].tips[0] = t;
    assert.ok(commonProblems(bad).some((x) => /가격 숫자/.test(x)), t);
  }
});

test('공식 주소 (12-17 대조): 통신 3사 로밍, 트래블카드, 인천공항 환전소', () => {
  const by = (id: string) => COMMON.sections.find((s) => s.id === id)!;
  const url = (id: string, n: RegExp) => by(id).links.find((l) => n.test(l.n))?.url;
  assert.equal(url('data', /SK/), 'https://troaming.tworld.co.kr/');
  assert.equal(by('data').links.find((l) => /SK/.test(l.n))?.tel, '+82-2-6343-9000');
  assert.equal(by('data').links.find((l) => /KT/.test(l.n))?.tel, '+82-2-2190-0901');
  assert.match(url('data', /LG/)!, /^https:\/\/www\.lguplus\.com\/plan\/roaming/);
  assert.equal(url('card', /트래블월렛/), 'https://www.travel-wallet.com/');
  assert.match(url('card', /토스뱅크/)!, /^https:\/\/www\.tossbank\.com\//);
  assert.match(url('cash', /인천공항/)!, /^https:\/\/airport\.kr\//);
  // 링크 검사용 목록에 빠짐없이
  assert.equal(commonLinks(COMMON).length, new Set(COMMON.sections.flatMap((s) => s.links.map((l) => l.url))).size);
});

test('준비 탭 자주 묻는 것: 해외·국내가 다르고, faq.json에 있는 것만', () => {
  const ids = new Set(FAQ.faq.map((f) => f.id));
  const abroad = prepFaq(true);
  const home = prepFaq(false);
  assert.ok(abroad.length >= 6 && home.length >= 3);
  for (const f of [...abroad, ...home]) assert.ok(ids.has(f.id), f.id);
  assert.ok(abroad.some((f) => f.id === 'powerbank') && abroad.some((f) => f.id === 'lost-passport'));
  assert.ok(home.some((f) => f.id === 'dom-id') && !home.some((f) => f.id === 'lost-passport'));
  // 공통 준비 카드가 이미 다루는 것(환전·카드·로밍)은 해외 목록에서 뺀다
  assert.ok(!abroad.some((f) => ['exchange', 'card-abroad', 'roaming'].includes(f.id)));
});
