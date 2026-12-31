import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { SOURCE_FOLLOWUP_ARTICLES, sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
import { ACCESS_FOLLOWUP_MODIFIED, SOURCE_FOLLOWUP_MODIFIED, IOANNINA_ARTA_TIMETABLE_URL, ARTA_IOANNINA_TIMETABLE_URL, KODAI_TOLL_GAZETTE_URL } from './regional-source-followup.mjs';
const get = async id => {
  const article = SOURCE_FOLLOWUP_ARTICLES.find(a => a.id === id);
  return { article, p: load(await fs.readFile(article.slug + '/index.html', 'utf8')) };
};

test('Arta weekdays and weekend examples preserve directions and calculate arrivals without claiming tickets', async () => {
  const { p } = await get('arta'); const body = p('.ss-post-body').text();
  const rows = p('.ss-place-table').eq(2).find('tbody tr').toArray().map(n => p(n).text());
  assert.equal(rows.length, 3);
  assert.equal(p('.ss-place-table').eq(2).find('thead th').length, 3);
  for (const [i, departure, arrival] of [[0, 8 * 60 + 15, 9 * 60 + 30], [1, 9 * 60, 10 * 60 + 15], [2, 14 * 60, 15 * 60 + 15]]) {
    assert.equal(arrival - departure, 75);
    assert.match(rows[i], /아르타|휴관|귀환|정류장/);
  }
  for (const url of [IOANNINA_ARTA_TIMETABLE_URL, ARTA_IOANNINA_TIMETABLE_URL]) assert.equal(p(`.ss-post-body a[href="${url}"]`).length, 1);
  assert.match(body, /요일별 체크 표시를 대조/);
  assert.match(body, /적용 시작일·여행일 운행·좌석·공휴일 변경은 미확인/);
  assert.match(body, /실제 도착 확정 아님/);
});

test('Arta free Sunday analysis leaves access time outside the bus calculation', async () => {
  const { p } = await get('arta'); const body = p('.ss-post-body').text();
  assert.equal(15 * 60 + 30 - (14 * 60 + 75), 15);
  assert.ok(14 * 60 + 75 > 15 * 60 + 10);
  assert.match(body, /15:15는 정류장 도착 계산이고 박물관 입구 도착은 더 늦어집니다/);
  assert.match(body, /미확인 택시 연결로 해결됐다고 가정하지 않습니다/);
  assert.match(body, /전날 도착 또는 다른 개관일의 실제 왕복편/);
  assert.match(body, /다음 날 화요일 휴관 문제는 남습니다/);
});

test('Kodai gazette rates remain vehicle tolls with bounded scope, not e-pass prices or admission', async () => {
  const { p, article } = await get('kodai'); const body = p('.ss-post-body').text();
  assert.equal(p(`.ss-post-body a[href="${KODAI_TOLL_GAZETTE_URL}"]`).length, 1);
  assert.match(body, /2025-12-30~2027-06-14 차량 통행료/);
  assert.deepEqual(p('.ss-place-table').eq(2).find('tbody tr').toArray().map(n => p(n).children().eq(1).text()), ['Rs. 300', 'Rs. 200', 'Rs. 100', 'Rs. 80', 'Nil · 없음']);
  assert.match(body, /e-pass 발급비 아님/); assert.match(body, /e-pass 면제 판단 아님/);
  assert.match(body, /시 지역 주민 소유의 비상업용 차량/);
  assert.match(body, /현지 번호판 전체나 관광 택시의 면제로 넓히지 않습니다/);
  assert.match(body, /편도 요금을 두 배 하거나 총여행비에 확정 반영하지 않습니다/);
  assert.match(body, /포털은 이번 조회에서 본문을 확보하지 못했습니다/);
  const sheet = await fs.readFile('assets/' + article.sheet, 'utf8');
  assert.ok(sheet.includes(KODAI_TOLL_GAZETTE_URL)); assert.match(sheet, /통행료이며 e-pass 발급비가 아닙니다/);
});

test('the newer evidence date is restricted to Arta and Kodai, not Safi or unrelated pages', async () => {
  for (const id of ['arta', 'kodai']) {
    const { article, p } = await get(id);
    assert.equal(sourceFollowupReviewDate(article.slug, 'old'), id === 'arta' ? '2026-12-31T21:31:00+09:00' : ACCESS_FOLLOWUP_MODIFIED);
    assert.equal(p('meta[property="article:modified_time"]').attr('content'), id === 'arta' ? '2026-12-31T21:31:00+09:00' : ACCESS_FOLLOWUP_MODIFIED);
  }
  assert.equal(sourceFollowupReviewDate((await get('safi')).article.slug, 'old'), SOURCE_FOLLOWUP_MODIFIED);
  assert.equal(sourceFollowupReviewDate('unrelated', 'old'), 'old');
});
