import { test as it } from 'node:test';
import assert from 'node:assert/strict';
import { findMatch, keysOf, osmKeys, sameName, summarize, type OsmEl, type Row } from '../../scripts/wv-match';
import { parseListings } from '../../worker/src/findParse';

it('괄호 속 현지 글자와 로마자를 나눠 뽑는다', () => {
  const k = keysOf(['Nagoya Castle (名古屋城 Nagoya-jō)']);
  assert.ok(k.cjk.includes('名古屋城'));
  assert.ok(k.latin.includes('nagoya castle'));
  assert.ok(k.latin.includes('nagoya jo'));
});

it('현지 글자가 같으면 같은 곳', () => {
  assert.equal(sameName(keysOf(['Nagoya Castle (名古屋城)']), osmKeys({ name: '名古屋城' })), true);
});

it('영어 이름이 거의 같으면 같은 곳', () => {
  assert.equal(sameName(keysOf(['Liuhe Night Market']), osmKeys({ name: '六合觀光夜市', 'name:en': 'Liuhe Tourist Night Market' })), true);
});

it('흔한 낱말 하나만 겹치면 다른 곳', () => {
  assert.equal(sameName(keysOf(['Hiroshima Castle']), osmKeys({ name: '広島駅', 'name:en': 'Hiroshima Station' })), false);
});

it('300m 밖이면 이름이 같아도 버린다', () => {
  const el: OsmEl = { id: 'n1', lat: 35.1856, lng: 136.8992, tags: { name: '名古屋城' } };
  assert.ok(findMatch({ name: '名古屋城', kind: 'see', lat: 35.1856, lng: 136.8993 }, [el]));
  assert.equal(findMatch({ name: '名古屋城', kind: 'see', lat: 35.20, lng: 136.8993 }, [el]), null);
});

it('위키데이터 번호가 같으면 이름이 달라도 같은 곳', () => {
  const el: OsmEl = { id: 'w1', lat: 34.3955, lng: 132.4535, tags: { name: '原爆ドーム', wikidata: 'Q188715' } };
  assert.equal(findMatch({ name: 'A-Bomb Dome', kind: 'see', lat: 34.3955, lng: 132.4536, wikidata: 'Q188715' }, [el])?.el.id, 'w1');
});

it('위키보이저 목록에서 위키데이터 번호를 남긴다', () => {
  const items = parseListings('== See ==\n* {{see | name=Nara Park | lat=34.685 | long=135.843 | wikidata=Q1191087 | content=Deer.}}');
  assert.equal(items[0].wikidata, 'Q1191087');
});

it('바로 쓸 수 있는 곳 = OSM 확인 + 한글 이름', () => {
  const rows: Row[] = [
    { city: 'X', kind: 'see', name: 'a', coords: true, matched: true, wikidata: true, koName: '가', hours: false },
    { city: 'X', kind: 'eat', name: 'b', coords: true, matched: true, wikidata: false, hours: true },
    { city: 'X', kind: 'eat', name: 'c', coords: false, matched: false, wikidata: false, hours: false },
  ];
  const s = summarize('X', rows);
  assert.deepEqual({ ...s, city: undefined, wikidata: undefined }, { city: undefined, wikidata: undefined, total: 3, coords: 2, matched: 2, ko: 1, hours: 1, ready: 1, byKind: { see: 1, eat: 2 } });
});

it('붙여 쓴 로마자도 같은 이름 (Toshodaiji = Tōshōdai-ji)', () => {
  assert.equal(sameName(keysOf(['Tōshōdai-ji']), osmKeys({ name: '唐招提寺', 'name:en': 'Toshodaiji' })), true);
});

it('넓은 곳(길·영역)은 1km 안이면 같은 곳', () => {
  const park: OsmEl = { id: 'w2', lat: 35.1560, lng: 136.9800, tags: { name: '東山動植物園', 'name:en': 'Higashiyama Zoo' }, area: true };
  assert.ok(findMatch({ name: 'Higashiyama Zoo', kind: 'see', lat: 35.1620, lng: 136.9780 }, [park]));
  const shop: OsmEl = { ...park, id: 'n3', area: false };
  assert.equal(findMatch({ name: 'Higashiyama Zoo', kind: 'see', lat: 35.1620, lng: 136.9780 }, [shop]), null);
});

it('OSM 꼬리표로 갈래 이름', async () => {
  const { catOf } = await import('../../scripts/wv-match');
  assert.equal(catOf({ tourism: 'museum' }), '박물관');
  assert.equal(catOf({ amenity: 'place_of_worship', religion: 'buddhist' }), '절');
  assert.equal(catOf({ amenity: 'place_of_worship', religion: 'shinto' }), '신사');
  assert.equal(catOf({ historic: 'castle' }), '성');
  assert.equal(catOf({ leisure: 'park' }), '공원');
  assert.equal(catOf({ natural: 'peak' }), '산');
  assert.equal(catOf({ shop: 'bakery' }), undefined);
});

it('지역 문서에서 도시 링크 뽑기 (Cities·Other destinations·Districts)', async () => {
  const { regionLinks } = await import('../../scripts/wv-match');
  const text = `Intro [[Indonesia]].
==Cities==
* [[Denpasar]] — capital
* [[Ubud|Ubud town]] — arts
* {{marker|type=city|name=[[Kuta (Bali)|Kuta]]|lat=-8.7|long=115.1}} — beach
==Other destinations==
* [[Nusa Penida]]
* [[File:x.jpg]] [[Category:Bali]]
==Get in==
* [[Jakarta]]`;
  assert.deepEqual(regionLinks(text), ['Denpasar', 'Ubud', 'Kuta (Bali)', 'Nusa Penida']);
});

it('볼 곳에 담을 갈래: See 전부, Do·Buy는 지도에서 장소로 확인될 때만', async () => {
  const { keepKind } = await import('../../scripts/wv-match');
  assert.equal(keepKind('see', undefined), true);
  assert.equal(keepKind('do', '해변'), true);
  assert.equal(keepKind('do', undefined), false);
  assert.equal(keepKind('buy', '시장'), true);
  assert.equal(keepKind('buy', '박물관'), false);
  assert.equal(keepKind('eat', '시장'), false);
});
