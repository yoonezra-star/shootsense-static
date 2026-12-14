import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { SOURCE_FOLLOWUP_ARTICLES } from './finalize-regional-source-followup.mjs';
import { TUYHOA_FOLLOWUP_MODIFIED, VIETNAM_RAIL_TIMETABLE_URL, TUYHOA_AIRPORT_ROUTE_URL } from './regional-source-followup.mjs';
const article = SOURCE_FOLLOWUP_ARTICLES.find(a => a.id === 'tuyhoa');
const read = async () => load(await fs.readFile(article.slug + '/index.html', 'utf8'));

test('Tuy Hoa airport identity is explicit without inventing fares or bookable flights', async () => {
  const p = await read(); const body = p('.ss-post-body').text();
  assert.equal(p(`.ss-post-body a[href="${TUYHOA_AIRPORT_ROUTE_URL}"]`).length, 1);
  assert.match(body, /Tuy Hoa · TBB/);
  assert.match(body, /게시 최저가·운항 빈도는 이 글에서 조회한 좌석·운임이 아닙니다/);
  assert.match(body, /공항 픽업과 역 픽업은 같은 상품이 아니며/);
});

test('northbound rail examples preserve departures, day offsets and the no-stop cell', async () => {
  const p = await read(); const body = p('.ss-post-body').text();
  assert.equal(p(`.ss-post-body a[href="${VIETNAM_RAIL_TIMETABLE_URL}"]`).length, 1);
  const table = p('.ss-place-table').eq(1);
  assert.deepEqual(table.find('tbody tr').toArray().map(n => p(n).children().toArray().map(cell => p(cell).text())), [
    ['SE8', '06:00', '16:10 · 같은 날'], ['SE4', '19:20', '04:55+1 · 다음 날'], ['SE10', '13:15', '— · 게시표상 미정차']
  ]);
  assert.match(table.find('caption').text(), /Sài Gòn→Hà Nội 방향/);
  assert.match(table.find('thead').text(), /Tuy Hoà역 게시 출발/);
  assert.match(body, /각 역의 출발시각, \+1은 다음 날, —는 미정차/);
  assert.match(body, /04:55\+1도 도착 확정값이 아닙니다/);
  assert.match(body, /적용 시작일·여행일 운행·좌석은 확인하지 않았습니다/);
});

test('date interpretation and early room access do not imply an actual arrival or hotel booking', async () => {
  const body = (await read())('.ss-post-body').text();
  assert.equal(new Date(Date.UTC(2026, 11, 20) + 86400000).toISOString().slice(0, 10), '2026-12-21');
  assert.match(body, /12월 20일 출발에 \+1을 적용하면 12월 21일/);
  assert.match(body, /해당 날짜 열차를 조회한 결과가 아니며/);
  assert.match(body, /중간역 승차일에 \+1을 한 번 더 더하지 말고/);
  assert.match(body, /짐을 맡길 수 있다는 답은 객실에서 쉴 수 있다는 뜻이 아니므로/);
  assert.match(body, /먼 해안을 출발일로 자동 이동시키지는 않습니다/);
});

test('private worksheet and the single newer post review retain source scope and publication', async () => {
  const p = await read(); const map = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(p('.ss-post-body h2').length, 4); assert.equal(p('.ss-toc').length, 1); assert.equal(p('.ss-place-table').length, 3);
  assert.equal(p('#ss-tuyhoa-source-review a').length, 7);
  assert.equal(map('lastmod').toArray().filter(n => map(n).text() === TUYHOA_FOLLOWUP_MODIFIED).length, 1);
  assert.equal(p('meta[property="article:modified_time"]').attr('content'), TUYHOA_FOLLOWUP_MODIFIED);
  for (const n of JSON.parse(p('script.rank-math-schema').text())['@graph'].filter(n => n.dateModified)) assert.equal(n.datePublished, '2026-03-29T10:04:00+09:00');
  const sheet = await fs.readFile('assets/' + article.sheet, 'utf8');
  for (const marker of ['비공개 개인용', '결제 인증번호', '게시 역 출발과 승차권 도착', '중간역 승차 시 실제 하차 날짜', '짐 보관만 가능 여부', VIETNAM_RAIL_TIMETABLE_URL, TUYHOA_AIRPORT_ROUTE_URL]) assert.ok(sheet.includes(marker), marker);
});
